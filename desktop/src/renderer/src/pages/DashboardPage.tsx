import { useQuery } from '@tanstack/react-query'
import { RefreshCw } from 'lucide-react'
import { Link, useOutletContext } from 'react-router'
import { parkingService, deviceService, cardService, logService } from '../api/services'
import { useAuth } from '../auth/authStore'
import { Button, LoadingSpinner } from '../components/ui/Controls'
import { Badge, Card, EmptyState, ErrorState, StatCard } from '../components/ui/Display'
import { DataTable } from '../components/ui/DataTable'
import { PageHeader } from '../components/ui/Extras'
import type { BackendData } from '../../../shared/apiContracts'
import { occupancyMetrics } from './dashboardMetrics'
import type { LayoutContext } from '../layout/layoutPreferences'
import { routes } from '../routes/routeConfig'
import '../styles/dashboard.css'

type Occupancy = BackendData['occupancy']
type Scan = BackendData['scanLogs']['items'][number]
type ParkingSession = BackendData['parkingSessions']['items'][number]

function time(value: string | null): string {
  return value ? new Date(value).toLocaleString('vi-VN') : 'Chưa ghi nhận'
}

function OccupancySection({
  data,
  updatedAt,
  retry
}: {
  data?: Occupancy
  updatedAt: number
  retry: () => void
}): React.JSX.Element {
  const metrics = data && occupancyMetrics(data)
  return (
    <section aria-label="Tình trạng bãi đỗ" className="dashboard-section">
      <Card title="Tình trạng bãi đỗ" description="Dữ liệu cảm biến do backend xác nhận">
        {!data ? (
          <ErrorState title="Không tải được tình trạng bãi" onRetry={retry} />
        ) : !metrics ? (
          <ErrorState
            title="Số liệu bãi đỗ không nhất quán"
            description="Vui lòng kiểm tra backend."
            onRetry={retry}
          />
        ) : (
          <>
            <div className="dashboard-stats">
              <StatCard title="Tổng vị trí" value={metrics.total} />
              <StatCard title="Còn trống" value={data.freeCount} tone="success" />
              <StatCard title="Đã đỗ" value={data.occupiedCount} tone="info" />
              <StatCard title="Chưa xác định" value={data.unknownCount} tone="warning" />
              <StatCard title="Phiên đang mở" value={data.openSessionCount} />
            </div>
            <div className="dashboard-occupancy">
              <div
                className="dashboard-rate"
                aria-label={
                  metrics.rate === null
                    ? 'Tỷ lệ sử dụng chưa xác định'
                    : `Tỷ lệ sử dụng ${metrics.rate}%`
                }
              >
                <strong>{metrics.rate === null ? '—' : `${metrics.rate}%`}</strong>
                <span>Tỷ lệ sử dụng</span>
              </div>
              <div className="dashboard-occupancy-detail">
                <div
                  className="dashboard-meter"
                  role="img"
                  aria-label={`Đã đỗ ${data.occupiedCount}, còn trống ${data.freeCount}, chưa xác định ${data.unknownCount}`}
                >
                  <span
                    data-kind="occupied"
                    style={{
                      width: `${metrics.total ? (data.occupiedCount / metrics.total) * 100 : 0}%`
                    }}
                  />
                  <span
                    data-kind="unknown"
                    style={{
                      width: `${metrics.total ? (data.unknownCount / metrics.total) * 100 : 0}%`
                    }}
                  />
                </div>
                <p>
                  {data.stale || data.unknownCount > 0
                    ? 'Cảm biến chưa đủ dữ liệu mới; không thể xác định tỷ lệ sử dụng.'
                    : metrics.total === 0
                      ? 'Bãi chưa có vị trí đỗ.'
                      : 'Tỷ lệ tính theo số vị trí đã đỗ trên tổng vị trí.'}
                </p>
                <p className="dashboard-updated">
                  Cập nhật thành công: {new Date(updatedAt).toLocaleString('vi-VN')} · Cảm biến:{' '}
                  {time(data.updatedAt)}
                </p>
              </div>
            </div>
          </>
        )}
      </Card>
    </section>
  )
}

const scanColumns = [
  { id: 'receivedAt', header: 'Thời gian', cell: (row: Scan) => time(row.receivedAt) },
  { id: 'cardUid', header: 'Thẻ RFID', cell: (row: Scan) => '•••• ' + row.cardUid.slice(-4) },
  { id: 'gate', header: 'Cổng', cell: (row: Scan) => row.gate },
  {
    id: 'decision',
    header: 'Kết quả',
    cell: (row: Scan) => (
      <Badge tone={row.decision === 'ALLOW' ? 'success' : 'danger'}>
        {row.decision === 'ALLOW' ? 'Cho phép' : 'Từ chối'}
      </Badge>
    )
  }
] as const

const sessionColumns = [
  { id: 'entry', header: 'Vào bãi', cell: (row: ParkingSession) => time(row.entryAt) },
  {
    id: 'exit',
    header: 'Ra bãi',
    cell: (row: ParkingSession) => (row.exitAt ? time(row.exitAt) : '—')
  },
  {
    id: 'status',
    header: 'Trạng thái',
    cell: (row: ParkingSession) => <Badge>{sessionLabels[row.status]}</Badge>
  }
] as const
const sessionLabels = { OPEN: 'Đang mở', CLOSED: 'Đã đóng', VOIDED: 'Đã hủy' }

export function DashboardPage(): React.JSX.Element {
  const { backend } = useOutletContext<LayoutContext>()
  const { session } = useAuth()
  const user = session.status === 'authenticated' ? session.user : null
  const scope = backend.config?.baseUrl
  const enabled = Boolean(user && scope)
  const isAdmin = user?.role === 'ADMIN'
  const occupancy = useQuery({
    queryKey: ['api', scope, 'occupancy', user?.id],
    queryFn: ({ signal }) => parkingService.occupancy(signal),
    enabled
  })
  const device = useQuery({
    queryKey: ['api', scope, 'deviceSummary', user?.id],
    queryFn: ({ signal }) => deviceService.summary(signal),
    enabled
  })
  const cards = useQuery({
    queryKey: ['api', scope, 'activeCardCount', user?.id],
    queryFn: ({ signal }) => cardService.activeCount(signal),
    enabled
  })
  const scans = useQuery({
    queryKey: ['api', scope, 'scanLogs', user?.id],
    queryFn: ({ signal }) => logService.scans(signal),
    enabled: enabled && isAdmin
  })
  const sessions = useQuery({
    queryKey: ['api', scope, 'parkingSessions', user?.id],
    queryFn: ({ signal }) => parkingService.sessions(signal),
    enabled: enabled && !isAdmin
  })
  const activity = isAdmin ? scans : sessions
  const refreshing =
    occupancy.isFetching || device.isFetching || cards.isFetching || activity.isFetching
  const refresh = (): void => {
    if (refreshing) return
    void Promise.all([
      occupancy.refetch({ cancelRefetch: false }),
      device.refetch({ cancelRefetch: false }),
      cards.refetch({ cancelRefetch: false }),
      activity.refetch({ cancelRefetch: false })
    ])
  }
  const latest = Math.max(
    occupancy.dataUpdatedAt,
    device.dataUpdatedAt,
    cards.dataUpdatedAt,
    activity.dataUpdatedAt
  )

  return (
    <div className="shell-page dashboard-page">
      <PageHeader
        title="Tổng quan"
        description="Tình trạng bãi xe và thiết bị từ máy chủ."
        actions={
          <Button
            variant="outline"
            icon={<RefreshCw size={16} />}
            loading={refreshing}
            disabled={!enabled}
            onClick={refresh}
          >
            Làm mới
          </Button>
        }
      />
      <p className="dashboard-updated" role="status">
        {latest
          ? `Lấy dữ liệu thành công gần nhất: ${new Date(latest).toLocaleString('vi-VN')}`
          : 'Chưa có dữ liệu cập nhật'}
        {refreshing && latest ? ' · Đang cập nhật…' : ''}
      </p>
      {!enabled ? (
        <Card title="Tình trạng bãi đỗ">
          <EmptyState
            title="Chưa cấu hình máy chủ"
            description="Cấu hình địa chỉ backend trong Cài đặt để xem dữ liệu."
          />
        </Card>
      ) : occupancy.isPending ? (
        <Card title="Tình trạng bãi đỗ">
          <LoadingSpinner label="Đang tải tình trạng bãi đỗ" />
        </Card>
      ) : (
        <OccupancySection
          data={occupancy.isError ? undefined : occupancy.data}
          updatedAt={occupancy.dataUpdatedAt}
          retry={() => void occupancy.refetch()}
        />
      )}
      <section aria-label="Thẻ RFID">
        <Card
          title="Thẻ RFID"
          description={
            user?.role === 'ADMIN' ? 'Thẻ còn hiệu lực trong hệ thống' : 'Thẻ còn hiệu lực của bạn'
          }
          header={<Link to={routes.cards.path}>Xem thẻ</Link>}
        >
          {!enabled ? (
            <EmptyState title="Chưa có dữ liệu" />
          ) : cards.isPending ? (
            <LoadingSpinner label="Đang tải số thẻ" />
          ) : cards.isError ? (
            <ErrorState title="Không tải được số thẻ" onRetry={() => void cards.refetch()} />
          ) : (
            <StatCard title="Thẻ đang hoạt động" value={cards.data ?? '—'} />
          )}
        </Card>
      </section>
      <div className="dashboard-lower">
        <section aria-label="Thiết bị IoT">
          <Card
            title="Thiết bị IoT"
            header={
              user?.role === 'ADMIN' ? (
                <Link to={routes.devices.path}>Xem trang thiết bị</Link>
              ) : undefined
            }
          >
            {!enabled ? (
              <EmptyState title="Chưa có dữ liệu" />
            ) : device.isPending ? (
              <LoadingSpinner label="Đang tải thiết bị" />
            ) : device.isError ? (
              <ErrorState title="Không tải được thiết bị" onRetry={() => void device.refetch()} />
            ) : device.data ? (
              <div className="dashboard-device">
                <strong>{device.data.code}</strong>
                <Badge
                  tone={
                    device.data.status === 'ONLINE'
                      ? 'success'
                      : device.data.status === 'OFFLINE'
                        ? 'danger'
                        : 'neutral'
                  }
                >
                  {device.data.status === 'ONLINE'
                    ? 'Trực tuyến'
                    : device.data.status === 'OFFLINE'
                      ? 'Ngoại tuyến'
                      : 'Chưa ghi nhận'}
                </Badge>
                <p>Liên lạc cuối: {time(device.data.lastSeenAt)}</p>
              </div>
            ) : (
              <EmptyState title="Chưa có thiết bị" />
            )}
          </Card>
        </section>
        <section aria-label="Hoạt động gần đây">
          <Card
            title={isAdmin ? 'Lượt quét thẻ gần đây' : 'Phiên gửi xe gần đây'}
            description={
              isAdmin
                ? 'Quyết định tại cổng từ nhật ký RFID.'
                : 'Các phiên gắn với tài khoản của bạn.'
            }
          >
            {!enabled ? (
              <EmptyState title="Chưa có dữ liệu" />
            ) : isAdmin ? (
              <DataTable
                caption="Lượt quét RFID gần đây"
                columns={scanColumns}
                rows={scans.data?.items.slice(0, 5) ?? []}
                rowKey={(row) => row.id}
                state={
                  scans.isPending
                    ? { kind: 'loading' }
                    : scans.isError
                      ? {
                          kind: 'error',
                          message: 'Không tải được nhật ký quét.',
                          retry: () => void scans.refetch({ cancelRefetch: false })
                        }
                      : { kind: 'ready' }
                }
                empty={<EmptyState title="Chưa có lượt quét" />}
              />
            ) : (
              <DataTable
                caption="Phiên gửi xe gần đây"
                columns={sessionColumns}
                rows={sessions.data?.items.slice(0, 5) ?? []}
                rowKey={(row) => row.id}
                state={
                  sessions.isPending
                    ? { kind: 'loading' }
                    : sessions.isError
                      ? {
                          kind: 'error',
                          message: 'Không tải được phiên gửi xe.',
                          retry: () => void sessions.refetch({ cancelRefetch: false })
                        }
                      : { kind: 'ready' }
                }
                empty={<EmptyState title="Chưa có phiên gửi xe" />}
              />
            )}
          </Card>
        </section>
      </div>
      <Card title="Xu hướng lượt xe" description="Biểu đồ 7 ngày">
        <EmptyState
          title="Chưa có dữ liệu tổng hợp"
          description="Chưa có số liệu xác nhận lượt xe vào và ra theo ngày."
        />
      </Card>
    </div>
  )
}
