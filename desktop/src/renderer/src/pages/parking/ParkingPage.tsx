import { useState } from 'react'
import { Grid2X2, List, RefreshCw } from 'lucide-react'
import { useOutletContext } from 'react-router'
import { ApiRequestError } from '../../api/services'
import { deriveMonitoringState } from '../../api/pollingPolicy'
import { useParkingOccupancy } from '../../api/useParkingOccupancy'
import { useMonitoringStore } from '../../stores/monitoringStore'
import { Button, LoadingSpinner } from '../../components/ui/Controls'
import { Card, EmptyState, ErrorState, StatCard } from '../../components/ui/Display'
import { DataTable } from '../../components/ui/DataTable'
import { PageHeader } from '../../components/ui/Extras'
import { LiveStatusBadge, StaleDataWarning } from '../../components/MonitoringStatus'
import type { LayoutContext } from '../../layout/layoutPreferences'
import { occupancyMetrics, occupancySnapshot } from '../dashboardMetrics'
import { ParkingMap, SlotStatus, type Slot } from './ParkingMap'
import '../../styles/parking.css'

const timestamp = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'medium' })
const percent = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 })

function time(value: string | number | null): string {
  return value === null ? 'Chưa ghi nhận' : timestamp.format(new Date(value))
}

function SlotDetails({ slot }: { slot?: Slot }): React.JSX.Element {
  return (
    <Card title="Chi tiết vị trí">
      {slot ? (
        <dl className="parking-detail">
          <dt>Mã vị trí</dt>
          <dd>{slot.slotId}</dd>
          <dt>Trạng thái hiện tại</dt>
          <dd>
            <SlotStatus state={slot.state} />
          </dd>
          <dt>Lần ghi nhận cuối</dt>
          <dd>{time(slot.reportedAt)}</dd>
          <dt>Trạng thái lần ghi nhận</dt>
          <dd>{slot.reportedAt ? <SlotStatus state={slot.reportedState} /> : '—'}</dd>
        </dl>
      ) : (
        <EmptyState
          title="Chọn một vị trí"
          description="Chọn từ sơ đồ hoặc danh sách để xem chi tiết."
        />
      )}
    </Card>
  )
}

export function ParkingPage(): React.JSX.Element {
  const { backend } = useOutletContext<LayoutContext>()
  const origin = backend.config?.baseUrl
  const query = useParkingOccupancy(origin)
  const autoRefresh = useMonitoringStore((s) => s.autoRefresh)
  const realtimeConnected = useMonitoringStore((s) => s.realtimeConnected)
  const parkingIntervalMs = useMonitoringStore((s) => s.parkingIntervalMs)
  const connectionRestoredAt = useMonitoringStore((s) => s.connectionRestoredAt)
  const [view, setView] = useState<'map' | 'list'>('map')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('')
  const [selection, setSelection] = useState<string | null>(null)
  const errorKind = query.error instanceof ApiRequestError ? query.error.details.kind : undefined
  const retry = (): void => {
    void query.refetch({ cancelRefetch: false })
  }
  const canShowSnapshot =
    !query.isError ||
    errorKind === 'network' ||
    errorKind === 'timeout' ||
    errorKind === 'unavailable' ||
    errorKind === 'server'
  const data =
    query.data && canShowSnapshot
      ? occupancySnapshot(query.data, query.isError || query.snapshotExpired)
      : undefined
  const metrics = data && occupancyMetrics(data)
  const slots = metrics && data ? data.slots : []
  const selected = slots.find((slot) => slot.slotId === selection)
  const matching = slots.filter(
    (slot) =>
      slot.slotId.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()) &&
      (!filter || slot.state === filter)
  )
  const select = (id: string): void => setSelection(id)
  if (selection && metrics && !selected) setSelection(null)
  const monitoringState = deriveMonitoringState({
    enabled: Boolean(origin),
    autoRefresh,
    isPending: query.isPending,
    isFetching: query.isFetching,
    hasData: Boolean(data),
    isError: query.isError,
    error: query.error,
    isStaleData: Boolean(data?.stale),
    recentlyRestored: connectionRestoredAt !== null
  })

  return (
    <div className="shell-page parking-page">
      <PageHeader
        title="Bãi đỗ xe"
        description="Xem trạng thái từng vị trí và lần cảm biến báo gần nhất."
        actions={
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
            <LiveStatusBadge state={monitoringState} intervalMs={parkingIntervalMs} />
            <Button
              variant="outline"
              icon={<RefreshCw size={16} />}
              onClick={retry}
              loading={query.isFetching}
              disabled={!origin}
            >
              Làm mới
            </Button>
          </div>
        }
      />
      {query.dataUpdatedAt > 0 && (
        <p className="parking-meta" role="status">
          Lấy dữ liệu lần cuối: {time(query.dataUpdatedAt)} ·{' '}
          {autoRefresh
            ? realtimeConnected
              ? 'Nhận cập nhật qua WebSocket'
              : `REST polling mỗi ${parkingIntervalMs / 1000}s`
            : 'Tự làm mới đang tạm dừng'}
          {query.isFetching ? ' · Đang cập nhật…' : ''}
        </p>
      )}
      {!origin ? (
        <Card>
          {backend.config ? (
            <EmptyState title="Chưa có địa chỉ máy chủ hợp lệ" />
          ) : (
            <LoadingSpinner label="Đang đọc cấu hình" />
          )}
        </Card>
      ) : query.isPending ? (
        <Card>
          <LoadingSpinner label="Đang tải bãi đỗ" />
        </Card>
      ) : query.isError && !data ? (
        <Card>
          <ErrorState
            title={
              errorKind === 'forbidden' ? 'Bạn không có quyền xem bãi đỗ' : 'Không tải được bãi đỗ'
            }
            description={
              errorKind === 'invalid-response' ? 'Dữ liệu máy chủ không hợp lệ.' : undefined
            }
            onRetry={errorKind === 'forbidden' ? undefined : retry}
          />
        </Card>
      ) : !metrics || !data ? (
        <Card>
          <ErrorState title="Số liệu bãi đỗ không nhất quán" onRetry={retry} />
        </Card>
      ) : (
        <>
          <StaleDataWarning
            isError={query.isError}
            isStale={Boolean(data.stale)}
            recentlyRestored={connectionRestoredAt !== null}
            hasSnapshot={Boolean(data)}
          />
          <section className="parking-stats" aria-label="Thống kê bãi đỗ">
            <StatCard title="Tổng vị trí" value={metrics.total} />
            <StatCard title="Còn trống" value={data.freeCount} tone="success" />
            <StatCard title="Đang sử dụng" value={data.occupiedCount} tone="danger" />
            <StatCard title="Chưa xác định" value={data.unknownCount} tone="neutral" />
            <StatCard
              title="Tỷ lệ sử dụng"
              value={metrics.rate === null ? '—' : `${percent.format(metrics.rate)}%`}
            />
          </section>
          {!query.isError && !data.stale && !data.unknownCount && data.suggestedSlot &&
            data.slots.some((s) => s.slotId === data.suggestedSlot && s.state === 'FREE') && (
              <p role="status">Gợi ý đỗ xe tại <strong>{data.suggestedSlot}</strong> · Chưa giữ chỗ</p>
            )}
          {slots.length === 0 ? (
            <Card>
              <EmptyState title="Bãi chưa có vị trí đỗ" />
            </Card>
          ) : (
            <div className="parking-workspace">
              <Card
                title={view === 'map' ? 'Sơ đồ vị trí' : 'Danh sách vị trí'}
                description={view === 'map' ? 'Sơ đồ logic theo mã vị trí.' : undefined}
                header={
                  <div className="parking-view" role="group" aria-label="Chế độ xem">
                    <Button
                      size="sm"
                      variant={view === 'map' ? 'secondary' : 'ghost'}
                      icon={<Grid2X2 size={16} />}
                      aria-pressed={view === 'map'}
                      onClick={() => setView('map')}
                    >
                      Sơ đồ
                    </Button>
                    <Button
                      size="sm"
                      variant={view === 'list' ? 'secondary' : 'ghost'}
                      icon={<List size={16} />}
                      aria-pressed={view === 'list'}
                      onClick={() => setView('list')}
                    >
                      Danh sách
                    </Button>
                  </div>
                }
              >
                <div className="parking-filters">
                  <label>
                    Tìm mã vị trí
                    <input
                      type="search"
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      placeholder="Nhập mã vị trí"
                    />
                  </label>
                  <label>
                    Trạng thái
                    <select value={filter} onChange={(event) => setFilter(event.target.value)}>
                      <option value="">Tất cả</option>
                      <option value="FREE">Còn trống</option>
                      <option value="OCCUPIED">Đang sử dụng</option>
                      <option value="UNKNOWN">Chưa xác định</option>
                    </select>
                  </label>
                  {(search || filter) && (
                    <Button
                      variant="ghost"
                      onClick={() => {
                        setSearch('')
                        setFilter('')
                      }}
                    >
                      Xóa bộ lọc
                    </Button>
                  )}
                </div>
                {matching.length === 0 && <EmptyState title="Không có vị trí phù hợp" />}
                {view === 'map' ? (
                  <ParkingMap
                    slots={slots}
                    visibleIds={new Set(matching.map((slot) => slot.slotId))}
                    selectedId={selected?.slotId ?? null}
                    onSelect={select}
                  />
                ) : (
                  matching.length > 0 && (
                    <DataTable
                      caption="Danh sách vị trí đỗ"
                      rows={matching}
                      rowKey={(slot) => slot.slotId}
                      columns={[
                        {
                          id: 'code',
                          header: 'Mã vị trí',
                          cell: (slot) => (
                            <Button
                              size="sm"
                              variant="ghost"
                              aria-pressed={selected?.slotId === slot.slotId}
                              onClick={() => select(slot.slotId)}
                            >
                              {slot.slotId}
                            </Button>
                          )
                        },
                        {
                          id: 'status',
                          header: 'Trạng thái',
                          cell: (slot) => <SlotStatus state={slot.state} />
                        },
                        {
                          id: 'updated',
                          header: 'Lần ghi nhận cuối',
                          cell: (slot) => time(slot.reportedAt)
                        }
                      ]}
                    />
                  )
                )}
              </Card>
              <SlotDetails slot={selected} />
            </div>
          )}
        </>
      )}
    </div>
  )
}
