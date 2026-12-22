import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  BarChart3,
  CalendarCheck,
  CarFront,
  CheckCircle2,
  Cpu,
  CreditCard,
  RefreshCw,
  Settings,
  ShieldAlert
} from 'lucide-react'
import { Link, useOutletContext } from 'react-router'
import { parkingService, deviceService, cardService, logService } from '../api/services'
import { computeAdaptiveInterval, isAuthOrPermissionError } from '../api/pollingPolicy'
import { useAuth } from '../auth/authStore'
import { Button, LoadingSpinner } from '../components/ui/Controls'
import { Badge, Card, EmptyState, ErrorState } from '../components/ui/Display'
import { DataTable } from '../components/ui/DataTable'
import { PageHeader } from '../components/ui/Extras'
import { StaleDataWarning } from '../components/MonitoringStatus'
import type { BackendData } from '../../../shared/apiContracts'
import { occupancyMetrics, occupancySnapshot } from './dashboardMetrics'
import { useParkingOccupancy } from '../api/useParkingOccupancy'
import { useMonitoringStore } from '../stores/monitoringStore'
import { useNativeStore } from '../stores/nativeStore'
import type { LayoutContext } from '../layout/layoutPreferences'
import { canAccessRoute, routes } from '../routes/routeConfig'
import { OccupancyChart } from './OccupancyChart'
import { ParkingMap, SlotStatus } from './parking/ParkingMap'
import '../styles/parking.css'
import '../styles/dashboard.css'

type Scan = BackendData['scanLogs']['items'][number]
type ParkingSession = BackendData['parkingSessions']['items'][number]

function time(value: string | null): string {
  return value
    ? new Date(value).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'medium' })
    : 'Chưa ghi nhận'
}

const sessionLabels = { OPEN: 'Đang mở', CLOSED: 'Đã đóng', VOIDED: 'Đã hủy' }

const scanColumns = [
  { id: 'receivedAt', header: 'Thời gian', cell: (row: Scan) => time(row.receivedAt) },
  { id: 'cardUid', header: 'Thẻ RFID', cell: (row: Scan) => `•••• ${row.cardUid.slice(-4)}` },
  { id: 'gate', header: 'Cổng', cell: (row: Scan) => row.gate },
  {
    id: 'decision',
    header: 'Kết quả',
    cell: (row: Scan) => (
      <Badge tone={row.decision === 'ALLOW' ? 'success' : 'danger'}>
        {row.decision === 'ALLOW' ? 'Cho phép' : 'Từ chối'}
      </Badge>
    )
  },
  { id: 'reason', header: 'Lý do', cell: (row: Scan) => row.reason }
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
    cell: (row: ParkingSession) => (
      <Badge tone={row.status === 'OPEN' ? 'success' : 'neutral'}>{sessionLabels[row.status]}</Badge>
    )
  }
] as const

export function DashboardPage(): React.JSX.Element {
  const { backend } = useOutletContext<LayoutContext>()
  const { session } = useAuth()
  const user = session.status === 'authenticated' ? session.user : null
  const scope = backend.config?.baseUrl
  const enabled = Boolean(user && scope)
  const isAdmin = user?.role === 'ADMIN'
  const autoRefresh = useMonitoringStore((state) => state.autoRefresh)
  const deviceIntervalMs = useMonitoringStore((state) => state.deviceIntervalMs)
  const activityIntervalMs = useMonitoringStore((state) => state.activityIntervalMs)
  const connectionRestoredAt = useMonitoringStore((state) => state.connectionRestoredAt)
  const markUpdated = useMonitoringStore((state) => state.markUpdated)
  const backgroundMonitoring = useNativeStore((state) => state.prefs.backgroundMonitoring)
  const windowHidden = useNativeStore((state) => state.windowHidden)
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null)
  const [showChart, setShowChart] = useState(true)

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
        route: '/parking-sessions',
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
  const visibleSlots = snapshot?.slots ?? []
  const visibleSlotIds = new Set(visibleSlots.map((slot) => slot.slotId))
  const selectedSlot = selectedSlotId
    ? visibleSlots.find((slot) => slot.slotId === selectedSlotId)
    : undefined
  const showSuggestion =
    !occupancy.isError &&
    snapshot &&
    !snapshot.stale &&
    !snapshot.unknownCount &&
    snapshot.suggestedSlot &&
    snapshot.slots.some((s) => s.slotId === snapshot.suggestedSlot && s.state === 'FREE')

  const deniedScans = isAdmin
    ? (scans.data?.items ?? []).filter((item) => item.decision === 'DENY')
    : []
  const deviceAlert =
    device.data && (device.data.status === 'OFFLINE' || device.data.status === 'NEVER_SEEN')
      ? device.data
      : null
  const unknownCount = snapshot?.unknownCount ?? 0

  return (
    <div className="shell-page dashboard-page ws-page-compact">
      <PageHeader
        title="Tổng quan"
        description={
          isAdmin
            ? 'Bắt đầu ca trực: xem sơ đồ bãi đỗ và mục cần kiểm tra trước.'
            : 'Theo dõi chỗ trống hiện tại và quản lý đặt chỗ của bạn.'
        }
        actions={
          <div className="ws-header-actions">
            {user && !isAdmin && canAccessRoute(routes.bookings.path, user.role) && (
              <Link to={routes.bookings.path} className="ds-button" data-variant="primary" data-size="sm">
                <CalendarCheck size={15} aria-hidden="true" />
                Đặt chỗ mới
              </Link>
            )}
            <Button
              variant="outline"
              size="sm"
              icon={<RefreshCw size={15} />}
              loading={refreshing}
              disabled={!enabled}
              onClick={refresh}
            >
              Làm mới
            </Button>
          </div>
        }
      />

      <StaleDataWarning
        isError={occupancy.isError}
        isStale={Boolean(snapshot?.stale)}
        recentlyRestored={connectionRestoredAt !== null}
        hasSnapshot={Boolean(snapshot)}
      />

      <div className="dashboard-primary">
        {/* LEFT (~60%): Live Parking Map + Compact Summary Strip */}
        <Card
          title="Sơ đồ bãi đỗ"
          description={
            metrics && snapshot
              ? `Cảm biến cập nhật: ${time(snapshot.updatedAt)}`
              : 'Chọn một ô để xem trạng thái và mở trang Bãi đỗ xe.'
          }
          header={
            user && canAccessRoute(routes.parking.path, user.role) ? (
              <Link to={routes.parking.path} className="dashboard-link">
                Mở Bãi đỗ xe <ArrowRight size={14} aria-hidden="true" />
              </Link>
            ) : undefined
          }
        >
          {metrics && snapshot && (
            <div className="ws-summary-strip dashboard-legend-strip" aria-label="Tóm tắt vị trí đỗ">
              <span>
                Tổng <strong>{metrics.total}</strong>
              </span>
              <span>
                Trống <strong>{snapshot.freeCount}</strong>
              </span>
              <span>
                Đang đỗ <strong>{snapshot.occupiedCount}</strong>
              </span>
              <span>
                Chưa xác định <strong>{snapshot.unknownCount}</strong>
              </span>
              <span>
                Phiên mở <strong>{snapshot.openSessionCount}</strong>
              </span>
            </div>
          )}

          {!enabled ? (
            <EmptyState
              title="Chưa cấu hình máy chủ"
              description="Cấu hình địa chỉ backend trong Cài đặt để xem dữ liệu."
            />
          ) : loadingOccupancy ? (
            <LoadingSpinner label="Đang tải tình trạng bãi đỗ" />
          ) : !snapshot || !metrics ? (
            <ErrorState
              title="Không tải được tình trạng bãi đỗ"
              description="Kiểm tra kết nối backend rồi thử lại."
              onRetry={() => void occupancy.refetch({ cancelRefetch: false })}
            />
          ) : (
            <>
              {showSuggestion && (
                <p className="dashboard-suggestion" role="status">
                  Gợi ý vị trí trống: <strong>{snapshot.suggestedSlot}</strong> · Chưa giữ chỗ
                </p>
              )}
              {visibleSlots.length > 0 ? (
                <ParkingMap
                  slots={visibleSlots}
                  visibleIds={visibleSlotIds}
                  selectedId={selectedSlot?.slotId ?? null}
                  onSelect={(id) => setSelectedSlotId((prev) => (prev === id ? null : id))}
                />
              ) : (
                <EmptyState title="Bãi chưa có vị trí đỗ" />
              )}
              {selectedSlot && (
                <div className="dashboard-slot-bar">
                  <dl className="dashboard-slot-detail">
                    <dt>Ô đang chọn</dt>
                    <dd>
                      <strong>{selectedSlot.slotId}</strong>
                    </dd>
                    <dt>Trạng thái</dt>
                    <dd>
                      <SlotStatus state={selectedSlot.state} />
                    </dd>
                    <dt>Cảm biến báo</dt>
                    <dd>{time(selectedSlot.reportedAt)}</dd>
                  </dl>
                  {user && canAccessRoute(routes.parking.path, user.role) && (
                    <Link
                      to={`${routes.parking.path}?slot=${encodeURIComponent(selectedSlot.slotId)}`}
                      className="ds-button"
                      data-variant="outline"
                      data-size="sm"
                    >
                      Xem tại Bãi đỗ xe
                    </Link>
                  )}
                </div>
              )}
            </>
          )}
        </Card>

        {/* RIGHT (~40%): Triage ("Cần kiểm tra") + Compact Distribution & Device */}
        <div className="dashboard-side-panel">
          <Card
            title={isAdmin ? 'Cần kiểm tra' : 'Tình trạng tài khoản'}
            description={
              isAdmin
                ? 'Chỉ từ dữ liệu thật trong phạm vi hiện tại (không có trạng thái xử lý giả).'
                : 'Thông tin nhanh phục vụ đặt chỗ và gửi xe.'
            }
          >
            {!enabled ? (
              <EmptyState title="Chưa có dữ liệu" />
            ) : isAdmin ? (
              <ul className="ws-triage-list">
                {unknownCount > 0 && (
                  <li>
                    <Link
                      to={`${routes.parking.path}?status=UNKNOWN`}
                      className="ws-triage-item"
                    >
                      <span className="ws-triage-copy">
                        <strong>
                          <AlertTriangle size={14} aria-hidden="true" /> {unknownCount} vị trí chưa xác định
                        </strong>
                        <span>
                          Snapshot: {snapshot ? time(snapshot.updatedAt) : '—'} · Mở danh sách lọc UNKNOWN
                        </span>
                      </span>
                      <ArrowRight size={15} aria-hidden="true" />
                    </Link>
                  </li>
                )}
                {deviceAlert && (
                  <li>
                    <Link
                      to={`${routes.devices.path}?status=${encodeURIComponent(deviceAlert.status)}`}
                      className="ws-triage-item"
                    >
                      <span className="ws-triage-copy">
                        <strong>
                          <Cpu size={14} aria-hidden="true" /> Thiết bị {deviceAlert.code}{' '}
                          {deviceAlert.status === 'OFFLINE' ? 'ngoại tuyến' : 'chưa từng gửi dữ liệu'}
                        </strong>
                        <span>
                          Liên lạc cuối: {time(deviceAlert.lastSeenAt)} · Lọc thiết bị tương ứng
                        </span>
                      </span>
                      <ArrowRight size={15} aria-hidden="true" />
                    </Link>
                  </li>
                )}
                {deniedScans.length > 0 && (
                  <li>
                    <Link
                      to={`${routes.sessions.path}?tab=scans&decision=DENY`}
                      className="ws-triage-item"
                    >
                      <span className="ws-triage-copy">
                        <strong>
                          <ShieldAlert size={14} aria-hidden="true" /> {deniedScans.length} lượt quét bị từ chối gần đây
                        </strong>
                        <span>
                          Trong trang quét mới nhất · Lý do gần nhất: {deniedScans[0].reason}
                        </span>
                      </span>
                      <ArrowRight size={15} aria-hidden="true" />
                    </Link>
                  </li>
                )}
                {unknownCount === 0 && !deviceAlert && deniedScans.length === 0 && (
                  <li className="dashboard-all-clear">
                    <CheckCircle2 size={16} aria-hidden="true" />
                    <span>
                      Không có cảnh báo từ snapshot, thiết bị chính và trang nhật ký quét gần nhất.
                    </span>
                  </li>
                )}
              </ul>
            ) : (
              <div className="dashboard-user-focus">
                <div className="ws-summary-strip">
                  <span>
                    Thẻ hoạt động: <strong>{cards.data ?? '—'}</strong>
                  </span>
                  <span>
                    Phiên mở: <strong>{snapshot?.openSessionCount ?? '—'}</strong>
                  </span>
                </div>
                <div className="ws-header-actions">
                  <Link
                    to={routes.bookings.path}
                    className="ds-button"
                    data-variant="outline"
                    data-size="sm"
                  >
                    Đặt chỗ đỗ xe
                  </Link>
                  <Link
                    to={routes.cards.path}
                    className="ds-button"
                    data-variant="ghost"
                    data-size="sm"
                  >
                    Thẻ RFID của tôi
                  </Link>
                </div>
              </div>
            )}

            <div className="ws-section-divider dashboard-inline-meta">
              <div className="dashboard-side-meta">
                <span>Thiết bị chính</span>
                {device.isPending ? (
                  <span>Đang tải…</span>
                ) : device.isError ? (
                  <Badge tone="warning">Lỗi tải</Badge>
                ) : device.data ? (
                  <span className="ws-badge-row">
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
                  </span>
                ) : (
                  <span>—</span>
                )}
              </div>
              <div className="dashboard-side-meta">
                <span>Thẻ RFID hoạt động</span>
                <strong>{cards.isPending ? '…' : cards.isError ? '—' : (cards.data ?? '—')}</strong>
              </div>
            </div>
          </Card>

          <Card
            title="Phân bố bãi đỗ"
            header={
              <Button
                variant="ghost"
                size="sm"
                aria-pressed={showChart}
                onClick={() => setShowChart((prev) => !prev)}
              >
                {showChart ? 'Thu gọn' : 'Hiện biểu đồ'}
              </Button>
            }
          >
            {showChart ? (
              !enabled ? (
                <EmptyState title="Chưa cấu hình máy chủ" />
              ) : loadingOccupancy ? (
                <LoadingSpinner label="Đang tải biểu đồ" />
              ) : snapshot && metrics ? (
                <div className="dashboard-occupancy-compact">
                  <OccupancyChart data={snapshot} total={metrics.total} rate={metrics.rate} />
                </div>
              ) : (
                <ErrorState
                  title="Không tải được phân bố"
                  onRetry={() => void occupancy.refetch({ cancelRefetch: false })}
                />
              )
            ) : (
              <p className="dashboard-updated">
                Đã ẩn biểu đồ phân bố (số liệu hiển thị trên dải tóm tắt sơ đồ).
              </p>
            )}
          </Card>
        </div>
      </div>

      {/* LOWER: Recent Activity + Role-Aware Quick Links */}
      <div className="dashboard-lower-grid">
        <Card
          title={isAdmin ? 'Lượt quét thẻ gần đây' : 'Phiên gửi xe gần đây'}
          description={
            isAdmin
              ? 'Phạm vi: 5 bản ghi mới nhất từ nhật ký RFID.'
              : 'Phạm vi: 5 phiên gần nhất của tài khoản.'
          }
          header={
            user && canAccessRoute(routes.sessions.path, user.role) ? (
              <Link to={routes.sessions.path} className="dashboard-link">
                Xem tất cả <ArrowRight size={14} aria-hidden="true" />
              </Link>
            ) : undefined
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

        {user && (
          <Card title="Thao tác nhanh" description="Đi thẳng đến tác vụ thường dùng theo vai trò.">
            <div className="dashboard-quick-links">
              {[
                { route: routes.parking, label: 'Tìm vị trí đỗ', icon: CarFront },
                { route: routes.bookings, label: 'Đặt chỗ đỗ xe', icon: CalendarCheck },
                { route: routes.sessions, label: 'Tra phiên / quét', icon: ArrowLeftRight },
                { route: routes.cards, label: isAdmin ? 'Gán & quản lý thẻ' : 'Thẻ RFID của tôi', icon: CreditCard },
                { route: routes.devices, label: 'Kiểm tra thiết bị', icon: Cpu },
                { route: routes.reports, label: 'Báo cáo theo kỳ', icon: BarChart3 },
                { route: routes.settings, label: 'Cài đặt ứng dụng', icon: Settings }
              ]
                .filter(({ route }) => canAccessRoute(route.path, user.role))
                .map(({ route, label, icon: Icon }) => (
                  <Link key={route.path} to={route.path} className="dashboard-quick-link">
                    <Icon size={16} aria-hidden="true" />
                    <span>{label}</span>
                  </Link>
                ))}
            </div>
          </Card>
        )}
      </div>
    </div>
  )
}
