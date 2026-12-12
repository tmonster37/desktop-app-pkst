import { useEffect, useRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  ArrowLeftRight,
  BarChart3,
  CarFront,
  Cpu,
  CreditCard,
  RefreshCw,
  Settings
} from 'lucide-react'
import { Link, useOutletContext } from 'react-router'
import { parkingService, deviceService, cardService, logService } from '../api/services'
import { computeAdaptiveInterval, deriveMonitoringState, isAuthOrPermissionError } from '../api/pollingPolicy'
import { useAuth } from '../auth/authStore'
import { Button, LoadingSpinner } from '../components/ui/Controls'
import { Badge, Card, EmptyState, ErrorState, StatCard } from '../components/ui/Display'
import { DataTable } from '../components/ui/DataTable'
import { PageHeader } from '../components/ui/Extras'
import { LiveStatusBadge, StaleDataWarning } from '../components/MonitoringStatus'
import type { BackendData } from '../../../shared/apiContracts'
import { occupancyMetrics, occupancySnapshot } from './dashboardMetrics'
import { useParkingOccupancy } from '../api/useParkingOccupancy'
import { useMonitoringStore } from '../stores/monitoringStore'
import { useNativeStore } from '../stores/nativeStore'
import type { LayoutContext } from '../layout/layoutPreferences'
import { canAccessRoute, routes } from '../routes/routeConfig'
import { OccupancyChart } from './OccupancyChart'
import { SlotStatus } from './parking/ParkingMap'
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
            <div className="dashboard-occupancy">
              <OccupancyChart data={data} total={metrics.total} rate={metrics.rate} />
              <div className="dashboard-occupancy-detail">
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
  const autoRefresh = useMonitoringStore((state) => state.autoRefresh)
  const parkingIntervalMs = useMonitoringStore((state) => state.parkingIntervalMs)
  const deviceIntervalMs = useMonitoringStore((state) => state.deviceIntervalMs)
  const activityIntervalMs = useMonitoringStore((state) => state.activityIntervalMs)
  const connectionRestoredAt = useMonitoringStore((state) => state.connectionRestoredAt)
  const markUpdated = useMonitoringStore((state) => state.markUpdated)
  const backgroundMonitoring = useNativeStore((state) => state.prefs.backgroundMonitoring)
  const windowHidden = useNativeStore((state) => state.windowHidden)
  const occupancy = useParkingOccupancy(scope)
  const device = useQuery({
    queryKey: ['api', scope, 'deviceSummary', user?.id],
    queryFn: ({ signal }) => deviceService.summary(signal),
    enabled,
    refetchInterval: (current) =>
      computeAdaptiveInterval({
        enabled,
        autoRefresh,
        baseIntervalMs: deviceIntervalMs,
        error: current.state.error,
        failureCount: current.state.errorUpdateCount,
        backgroundMonitoring,
        windowHidden
      }),
    refetchIntervalInBackground: backgroundMonitoring
  })
  const cards = useQuery({
    queryKey: ['api', scope, 'activeCardCount', user?.id],
    queryFn: ({ signal }) => cardService.activeCount(signal),
    enabled
  })
  const scans = useQuery({
    queryKey: ['api', scope, 'scanLogs', user?.id],
    queryFn: ({ signal }) => logService.scans(signal),
    enabled: enabled && isAdmin,
    refetchInterval: (current) =>
      computeAdaptiveInterval({
        enabled: enabled && isAdmin,
        autoRefresh,
        baseIntervalMs: activityIntervalMs,
        error: current.state.error,
        failureCount: current.state.errorUpdateCount,
        backgroundMonitoring,
        windowHidden
      }),
    refetchIntervalInBackground: backgroundMonitoring
  })
  const sessions = useQuery({
    queryKey: ['api', scope, 'parkingSessions', user?.id],
    queryFn: ({ signal }) => parkingService.sessions(signal),
    enabled: enabled && !isAdmin,
    refetchInterval: (current) =>
      computeAdaptiveInterval({
        enabled: enabled && !isAdmin,
        autoRefresh,
        baseIntervalMs: activityIntervalMs,
        error: current.state.error,
        failureCount: current.state.errorUpdateCount,
        backgroundMonitoring,
        windowHidden
      }),
    refetchIntervalInBackground: backgroundMonitoring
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
  useEffect(() => {
    if (latest > 0) markUpdated(latest)
  }, [latest, markUpdated])

  const sendNotification = useNativeStore((s) => s.sendNotification)
  const prevDeviceStatus = useRef<string | null>(null)
  useEffect(() => {
    if (!user || !device.data) return
    const status = device.data.status
    if (prevDeviceStatus.current !== null && prevDeviceStatus.current !== status) {
      if (status === 'OFFLINE') {
        void sendNotification({
          category: 'device',
          title: `Thiết bị ${device.data.code} ngoại tuyến`,
          body: 'ESP32 không gửi heartbeat đúng hạn. Kiểm tra nguồn hoặc kết nối mạng.',
          route: isAdmin ? '/devices' : '/dashboard',
          dedupeKey: `device:offline:${device.data.code}`,
          cooldownMs: 60_000
        })
      } else if (prevDeviceStatus.current === 'OFFLINE' && status === 'ONLINE') {
        void sendNotification({
          category: 'device',
          title: `Thiết bị ${device.data.code} trực tuyến trở lại`,
          body: 'Kết nối heartbeat của thiết bị đã được khôi phục.',
          route: isAdmin ? '/devices' : '/dashboard',
          dedupeKey: `device:online:${device.data.code}`,
          cooldownMs: 30_000
        })
      }
    }
    prevDeviceStatus.current = status
  }, [user, isAdmin, device.data, sendNotification])

  const prevLatestScanId = useRef<string | null>(null)
  useEffect(() => {
    if (!user || !isAdmin || !scans.data?.items.length) return
    const newest = scans.data.items[0]
    if (
      prevLatestScanId.current !== null &&
      prevLatestScanId.current !== newest.id &&
      newest.decision === 'DENY'
    ) {
      void sendNotification({
        category: 'rfid',
        title: `Từ chối thẻ RFID tại cổng ${newest.gate}`,
        body: `Lý do: ${newest.reason}. Nhấn để kiểm tra nhật ký quét.`,
        route: '/sessions',
        dedupeKey: `rfid:deny:${newest.id}`,
        cooldownMs: 15_000
      })
    }
    prevLatestScanId.current = newest.id
  }, [user, isAdmin, scans.data, sendNotification])

  const canKeepOccupancy = !occupancy.isError || !isAuthOrPermissionError(occupancy.error)
  const snapshot =
    !occupancy.data || !canKeepOccupancy
      ? undefined
      : occupancySnapshot(occupancy.data, occupancy.isError || occupancy.snapshotExpired)
  const metrics = snapshot && occupancyMetrics(snapshot)
  const loadingOccupancy = enabled && occupancy.isPending
  const occupancyState = deriveMonitoringState({
    enabled,
    autoRefresh,
    isPending: occupancy.isPending,
    isFetching: refreshing,
    hasData: Boolean(snapshot),
    isError: occupancy.isError,
    error: occupancy.error,
    isStaleData: Boolean(snapshot?.stale),
    recentlyRestored: connectionRestoredAt !== null
  })

  return (
    <div className="shell-page dashboard-page">
      <PageHeader
        title="Tổng quan"
        description="Tình trạng bãi xe và thiết bị từ máy chủ."
        actions={
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
            <LiveStatusBadge state={occupancyState} intervalMs={parkingIntervalMs} />
            <Button
              variant="outline"
              icon={<RefreshCw size={16} />}
              loading={refreshing}
              disabled={!enabled}
              onClick={refresh}
            >
              Làm mới
            </Button>
          </div>
        }
      />
      <p className="dashboard-updated" role="status">
        {latest
          ? `Lấy dữ liệu thành công gần nhất: ${new Date(latest).toLocaleString('vi-VN')}`
          : 'Chưa có dữ liệu cập nhật'}
        {refreshing && latest ? ' · Đang cập nhật…' : ''}
      </p>
      <StaleDataWarning
        isError={occupancy.isError}
        isStale={Boolean(snapshot?.stale)}
        recentlyRestored={connectionRestoredAt !== null}
        hasSnapshot={Boolean(snapshot)}
      />
      <section className="dashboard-stats" aria-label="Chỉ số bãi đỗ">
        <StatCard title="Tổng vị trí" value={metrics?.total ?? '—'} loading={loadingOccupancy} />
        <StatCard
          title="Còn trống"
          value={metrics ? snapshot?.freeCount : '—'}
          tone="success"
          loading={loadingOccupancy}
        />
        <StatCard
          title="Đang sử dụng"
          value={metrics ? snapshot?.occupiedCount : '—'}
          tone="danger"
          loading={loadingOccupancy}
        />
        <StatCard
          title="Chưa xác định"
          value={metrics ? snapshot?.unknownCount : '—'}
          loading={loadingOccupancy}
        />
      </section>
      <div className="dashboard-primary">
        {!enabled ? (
          <Card title="Tình trạng bãi đỗ">
            <EmptyState
              title="Chưa cấu hình máy chủ"
              description="Cấu hình địa chỉ backend trong Cài đặt để xem dữ liệu."
            />
          </Card>
        ) : loadingOccupancy ? (
          <Card title="Tình trạng bãi đỗ">
            <LoadingSpinner label="Đang tải tình trạng bãi đỗ" />
          </Card>
        ) : (
          <OccupancySection
            data={snapshot}
            updatedAt={occupancy.dataUpdatedAt}
            retry={() => void occupancy.refetch({ cancelRefetch: false })}
          />
        )}
        <Card
          title="Giám sát bãi đỗ"
          header={
            user && canAccessRoute(routes.parking.path, user.role) ? (
              <Link to={routes.parking.path}>Xem sơ đồ</Link>
            ) : undefined
          }
        >
          {metrics && snapshot && snapshot.slots.length > 0 ? (
            <ul className="dashboard-slot-list" aria-label="Xem nhanh các vị trí đỗ">
              {snapshot.slots.slice(0, 6).map((slot) => (
                <li key={slot.slotId}>
                  <strong>{slot.slotId}</strong>
                  <SlotStatus state={slot.state} />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              title={loadingOccupancy ? 'Đang tải vị trí' : 'Chưa có vị trí để hiển thị'}
            />
          )}
          {metrics && snapshot && (
            <p className="dashboard-session-summary">
              Phiên đang mở <strong>{snapshot.openSessionCount}</strong>
            </p>
          )}
        </Card>
      </div>
      <section aria-label="Thẻ RFID">
        <Card
          title="Thẻ RFID"
          description={
            user?.role === 'ADMIN' ? 'Thẻ còn hiệu lực trong hệ thống' : 'Thẻ còn hiệu lực của bạn'
          }
          header={
            user && canAccessRoute(routes.cards.path, user.role) ? (
              <Link to={routes.cards.path}>Quản lý thẻ</Link>
            ) : undefined
          }
        >
          {!enabled ? (
            <EmptyState title="Chưa có dữ liệu" />
          ) : cards.isPending ? (
            <LoadingSpinner label="Đang tải số thẻ" />
          ) : cards.isError ? (
            <ErrorState title="Không tải được số thẻ" onRetry={() => void cards.refetch()} />
          ) : (
            <p className="dashboard-card-count">
              <strong>{cards.data ?? '—'}</strong> Thẻ đang hoạt động
            </p>
          )}
        </Card>
      </section>
      <div className="dashboard-lower">
        <section aria-label="Thiết bị IoT">
          <Card
            title="Thiết bị IoT"
            header={
              user && canAccessRoute(routes.devices.path, user.role) ? (
                <Link to={routes.devices.path}>Chi tiết thiết bị</Link>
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
            header={
              user && canAccessRoute(routes.sessions.path, user.role) ? (
                <Link to={routes.sessions.path}>Xem tất cả</Link>
              ) : undefined
            }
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
      {user && (
        <section className="shell-shortcuts" aria-label="Thao tác nhanh">
          <h2>Thao tác nhanh</h2>
          <div className="shell-shortcut-grid">
            {[
              { route: routes.parking, icon: CarFront },
              { route: routes.sessions, icon: ArrowLeftRight },
              { route: routes.cards, icon: CreditCard },
              { route: routes.devices, icon: Cpu },
              { route: routes.reports, icon: BarChart3 },
              { route: routes.settings, icon: Settings }
            ]
              .filter(({ route }) => canAccessRoute(route.path, user.role))
              .map(({ route, icon: Icon }) => (
                <Link key={route.path} to={route.path} className="shell-shortcut">
                  <span className="shell-feature-icon" aria-hidden="true">
                    <Icon size={20} />
                  </span>
                  <strong>{route.title}</strong>
                  <span>{route.description}</span>
                </Link>
              ))}
          </div>
        </section>
      )}
    </div>
  )
}
