import { useState } from 'react'
import { CalendarCheck, Grid2X2, List, RefreshCw } from 'lucide-react'
import { Link, useOutletContext, useSearchParams } from 'react-router'
import { ApiRequestError } from '../../api/services'
import { deriveMonitoringState } from '../../api/pollingPolicy'
import { useParkingOccupancy } from '../../api/useParkingOccupancy'
import { useAuth } from '../../auth/authStore'
import { useMonitoringStore } from '../../stores/monitoringStore'
import { Button, LoadingSpinner } from '../../components/ui/Controls'
import { Card, EmptyState, ErrorState } from '../../components/ui/Display'
import { DataTable } from '../../components/ui/DataTable'
import { PageHeader } from '../../components/ui/Extras'
import { LiveStatusBadge, StaleDataWarning } from '../../components/MonitoringStatus'
import type { LayoutContext } from '../../layout/layoutPreferences'
import { canAccessRoute, routes } from '../../routes/routeConfig'
import { occupancyMetrics, occupancySnapshot } from '../dashboardMetrics'
import { ParkingMap, SlotStatus, type Slot } from './ParkingMap'
import '../../styles/parking.css'

const timestamp = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'medium' })
const percent = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 })

function time(value: string | number | null): string {
  return value === null ? 'Chưa ghi nhận' : timestamp.format(new Date(value))
}

function SlotDetails({
  slot,
  canBook
}: {
  slot?: Slot
  canBook: boolean
}): React.JSX.Element {
  return (
    <Card title="Chi tiết vị trí">
      {slot ? (
        <div className="parking-detail-body">
          <dl className="ws-kv">
            <dt>Mã vị trí</dt>
            <dd>
              <strong>{slot.slotId}</strong>
            </dd>
            <dt>Trạng thái</dt>
            <dd>
              <SlotStatus state={slot.state} />
            </dd>
            <dt>Cảm biến báo</dt>
            <dd>{time(slot.reportedAt)}</dd>
            <dt>Trạng thái gốc</dt>
            <dd>{slot.reportedAt ? <SlotStatus state={slot.reportedState} /> : '—'}</dd>
          </dl>
          {canBook && (
            <div className="ws-section-divider">
              <p className="parking-meta">
                Trạng thái trống hiện tại không đảm bảo còn chỗ trong khung giờ tương lai.
              </p>
              <Link
                to={routes.bookings.path}
                className="ds-button"
                data-variant="outline"
                data-size="sm"
              >
                <CalendarCheck size={15} aria-hidden="true" />
                Kiểm tra đặt chỗ khung giờ tới
              </Link>
            </div>
          )}
        </div>
      ) : (
        <EmptyState
          title="Chọn một vị trí"
          description="Nhấp vào ô trên sơ đồ hoặc dòng trong danh sách để xem thông tin."
        />
      )}
    </Card>
  )
}

export function ParkingPage(): React.JSX.Element {
  const { backend } = useOutletContext<LayoutContext>()
  const { session } = useAuth()
  const role = session.status === 'authenticated' ? session.user.role : null
  const canBook = Boolean(role && canAccessRoute(routes.bookings.path, role))
  const origin = backend.config?.baseUrl
  const [searchParams, setSearchParams] = useSearchParams()
  const query = useParkingOccupancy(origin)
  const autoRefresh = useMonitoringStore((s) => s.autoRefresh)
  const realtimeConnected = useMonitoringStore((s) => s.realtimeConnected)
  const parkingIntervalMs = useMonitoringStore((s) => s.parkingIntervalMs)
  const connectionRestoredAt = useMonitoringStore((s) => s.connectionRestoredAt)

  const paramStatus = searchParams.get('status') ?? ''
  const filter = ['FREE', 'OCCUPIED', 'UNKNOWN'].includes(paramStatus) ? paramStatus : ''
  const paramSlot = searchParams.get('slot')
  const [view, setView] = useState<'map' | 'list'>('map')
  const [search, setSearch] = useState(paramSlot ?? '')
  const [selection, setSelection] = useState<string | null>(paramSlot)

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
  const searchTrimmed = search.trim().toLocaleLowerCase()
  const matching = slots.filter(
    (slot) =>
      slot.slotId.toLocaleLowerCase().includes(searchTrimmed) &&
      (!filter || slot.state === filter)
  )
  const highlightedId = searchTrimmed && matching.length === 1 ? matching[0].slotId : selected?.slotId ?? null

  const applyFilter = (next: string): void => {
    const nextParams = new URLSearchParams(searchParams)
    if (next) nextParams.set('status', next)
    else nextParams.delete('status')
    setSearchParams(nextParams, { replace: true })
  }

  const clearFilters = (): void => {
    setSearch('')
    setSearchParams({}, { replace: true })
  }

  const select = (id: string): void => setSelection(id)
  if (selection && metrics && (!selected || !matching.some((slot) => slot.slotId === selection))) {
    setSelection(null)
  }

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
    <div className="shell-page parking-page ws-page-compact">
      <PageHeader
        title="Bãi đỗ xe"
        description="Tìm nhanh mã vị trí, lọc theo trạng thái cảm biến và xem lần cập nhật gần nhất."
        actions={
          <div className="ws-header-actions">
            <LiveStatusBadge state={monitoringState} intervalMs={parkingIntervalMs} />
            <Button
              variant="outline"
              size="sm"
              icon={<RefreshCw size={15} />}
              onClick={retry}
              loading={query.isFetching}
              disabled={!origin}
            >
              Làm mới
            </Button>
          </div>
        }
      />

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

          {/* Compact Filter Pill Bar (replaces 5 bulky StatCards) */}
          <div className="ws-toolbar-meta">
            <div className="ws-pill-bar" role="group" aria-label="Lọc theo trạng thái vị trí đỗ">
              <button
                type="button"
                className="ws-pill"
                aria-pressed={filter === ''}
                onClick={() => applyFilter('')}
              >
                <span>Tất cả</span>
                <span className="ws-pill-count">{metrics.total}</span>
              </button>
              <button
                type="button"
                className="ws-pill"
                data-tone="success"
                aria-pressed={filter === 'FREE'}
                onClick={() => applyFilter(filter === 'FREE' ? '' : 'FREE')}
              >
                <span className="ws-pill-dot" aria-hidden="true" />
                <span>Còn trống</span>
                <span className="ws-pill-count">{data.freeCount}</span>
              </button>
              <button
                type="button"
                className="ws-pill"
                data-tone="danger"
                aria-pressed={filter === 'OCCUPIED'}
                onClick={() => applyFilter(filter === 'OCCUPIED' ? '' : 'OCCUPIED')}
              >
                <span className="ws-pill-dot" aria-hidden="true" />
                <span>Đang sử dụng</span>
                <span className="ws-pill-count">{data.occupiedCount}</span>
              </button>
              <button
                type="button"
                className="ws-pill"
                data-tone="neutral"
                aria-pressed={filter === 'UNKNOWN'}
                onClick={() => applyFilter(filter === 'UNKNOWN' ? '' : 'UNKNOWN')}
              >
                <span className="ws-pill-dot" aria-hidden="true" />
                <span>Chưa xác định</span>
                <span className="ws-pill-count">{data.unknownCount}</span>
              </button>
            </div>
            <span className="parking-meta" role="status">
              Tỷ lệ: <strong>{metrics.rate === null ? '—' : `${percent.format(metrics.rate)}%`}</strong> ·{' '}
              {autoRefresh
                ? realtimeConnected
                  ? 'WebSocket'
                  : `Polling ${parkingIntervalMs / 1000}s`
                : 'Tạm dừng'}{' '}
              · {time(query.dataUpdatedAt)}
            </span>
          </div>

          {!query.isError &&
            !data.stale &&
            !data.unknownCount &&
            data.suggestedSlot &&
            data.slots.some((s) => s.slotId === data.suggestedSlot && s.state === 'FREE') && (
              <p className="dashboard-suggestion" role="status">
                Gợi ý đỗ xe tại <strong>{data.suggestedSlot}</strong> · Chưa giữ chỗ
              </p>
            )}

          {slots.length === 0 ? (
            <Card>
              <EmptyState title="Bãi chưa có vị trí đỗ" />
            </Card>
          ) : (
            <div className="parking-workspace">
              <Card
                title={view === 'map' ? 'Sơ đồ vị trí' : 'Danh sách vị trí'}
                description={`Hiển thị ${matching.length}/${slots.length} vị trí${view === 'map' ? ' · Ô ngoài bộ lọc được làm mờ giữ nguyên bố cục.' : ''}`}
                header={
                  <div className="parking-view" role="group" aria-label="Chế độ xem">
                    <Button
                      size="sm"
                      variant={view === 'map' ? 'secondary' : 'ghost'}
                      icon={<Grid2X2 size={15} />}
                      aria-pressed={view === 'map'}
                      onClick={() => setView('map')}
                    >
                      Sơ đồ
                    </Button>
                    <Button
                      size="sm"
                      variant={view === 'list' ? 'secondary' : 'ghost'}
                      icon={<List size={15} />}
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
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' && matching.length === 1) {
                          setSelection(matching[0].slotId)
                        }
                      }}
                      placeholder="Ví dụ: S1, S2…"
                    />
                  </label>
                  <label>
                    Trạng thái
                    <select value={filter} onChange={(event) => applyFilter(event.target.value)}>
                      <option value="">Tất cả</option>
                      <option value="FREE">Còn trống</option>
                      <option value="OCCUPIED">Đang sử dụng</option>
                      <option value="UNKNOWN">Chưa xác định</option>
                    </select>
                  </label>
                  {(search || filter) && (
                    <Button variant="ghost" size="sm" onClick={clearFilters}>
                      Xóa bộ lọc
                    </Button>
                  )}
                </div>

                {matching.length === 0 && (
                  <EmptyState
                    title="Không có vị trí phù hợp"
                    description="Thử xóa bộ lọc hoặc đổi mã tìm kiếm."
                    action={
                      <Button variant="outline" size="sm" onClick={clearFilters}>
                        Xóa bộ lọc
                      </Button>
                    }
                  />
                )}

                {view === 'map' ? (
                  <ParkingMap
                    slots={slots}
                    visibleIds={new Set(matching.map((slot) => slot.slotId))}
                    selectedId={selected?.slotId ?? null}
                    highlightedId={highlightedId}
                    onSelect={select}
                  />
                ) : (
                  matching.length > 0 && (
                    <DataTable
                      caption="Danh sách vị trí đỗ"
                      rows={matching}
                      rowKey={(slot) => slot.slotId}
                      selectedKey={selected?.slotId ?? null}
                      onRowSelect={(slot) => select(slot.slotId)}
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
              <SlotDetails slot={selected} canBook={canBook} />
            </div>
          )}
        </>
      )}
    </div>
  )
}
