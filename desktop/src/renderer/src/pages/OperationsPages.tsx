import { CashConsole, TariffConsole } from './CloseoutPanels'
import { useEffect, useState } from 'react'
import { useQuery, type UseQueryResult } from '@tanstack/react-query'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as ChartTooltip,
  XAxis,
  YAxis
} from 'recharts'
import { Copy, Cpu, Download, LayoutGrid, List, RefreshCw, RotateCcw } from 'lucide-react'
import { useOutletContext, useSearchParams } from 'react-router'
import { useAuth } from '../auth/authStore'
import {
  computeAdaptiveInterval,
  deriveMonitoringState,
  isAuthOrPermissionError
} from '../api/pollingPolicy'
import { deviceService } from '../api/services'
import { useManagementPage } from '../api/useManagementPage'
import { useParkingOccupancy } from '../api/useParkingOccupancy'
import { useMonitoringStore } from '../stores/monitoringStore'
import { useNativeStore } from '../stores/nativeStore'
import { exportRowsToCsv } from '../utils/exportCsv'
import { LastUpdatedText, LiveStatusBadge } from '../components/MonitoringStatus'
import { OrderPaymentPanel } from '../components/OrderPaymentPanel'
import type { BackendData } from '../../../shared/apiContracts'
import type { ManagementQuery } from '../../../shared/apiTypes'
import { Button, Input, Select } from '../components/ui/Controls'
import { Badge, Card, EmptyState, ErrorState } from '../components/ui/Display'
import { DataTable, type TableState } from '../components/ui/DataTable'
import { DetailPane } from '../components/ui/DetailPane'
import { PageHeader, Pagination, Toast } from '../components/ui/Extras'
import type { LayoutContext } from '../layout/layoutPreferences'
import { occupancyMetrics, occupancySnapshot } from './dashboardMetrics'
import '../styles/operations.css'

type Device = BackendData['devices'][number]
type Order = BackendData['transactions']['items'][number]
type Receipt = BackendData['paymentReceipts']['items'][number]
type Audit = BackendData['systemLogs']['items'][number]
type Scan = BackendData['scanLogs']['items'][number]

const time = (value: string | number | null): string =>
  value === null
    ? 'Chưa ghi nhận'
    : new Intl.DateTimeFormat('vi-VN', {
        dateStyle: 'short',
        timeStyle: 'short',
        timeZone: 'Asia/Ho_Chi_Minh'
      }).format(new Date(value))

const money = (value: number, currency: string): string =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency, maximumFractionDigits: 0 }).format(
    value
  )

const vnDate = (date: Date): string =>
  new Intl.DateTimeFormat('sv-SE', {
    dateStyle: 'short',
    timeZone: 'Asia/Ho_Chi_Minh'
  }).format(date)

const failed = 'Không tải được dữ liệu. Kiểm tra kết nối hoặc quyền truy cập.'

const deviceLabels: Record<Device['status'], string> = {
  ONLINE: 'Trực tuyến',
  OFFLINE: 'Ngoại tuyến',
  NEVER_SEEN: 'Chưa ghi nhận'
}

function state<T>(query: UseQueryResult<T, Error>): TableState {
  return query.isPending
    ? { kind: 'loading' }
    : query.isError
      ? { kind: 'error', message: failed, retry: () => void query.refetch() }
      : { kind: 'ready' }
}

function DateRange({
  from,
  to,
  onFrom,
  onTo
}: {
  from: string
  to: string
  onFrom: (v: string) => void
  onTo: (v: string) => void
}): React.JSX.Element {
  return (
    <>
      <Input
        label="Từ ngày"
        type="date"
        value={from}
        max={to || undefined}
        onChange={(e) => onFrom(e.target.value)}
      />
      <Input
        label="Đến ngày"
        type="date"
        value={to}
        min={from || undefined}
        onChange={(e) => onTo(e.target.value)}
      />
    </>
  )
}

function range(from: string, to: string): ManagementQuery {
  return {
    ...(from ? { from: new Date(`${from}T00:00:00+07:00`).toISOString() } : {}),
    ...(to ? { to: new Date(Date.parse(`${to}T00:00:00+07:00`) + 86_400_000).toISOString() } : {})
  }
}

function Pager({
  page,
  total,
  onChange
}: {
  page: number
  total: number
  onChange: (v: number) => void
}): React.JSX.Element | null {
  return <Pagination page={page + 1} pageCount={total} onChange={(value) => onChange(value - 1)} />
}

function KvItem({ name, value }: { name: string; value: React.ReactNode }): React.JSX.Element {
  return (
    <>
      <dt>{name}</dt>
      <dd>{value}</dd>
    </>
  )
}

function CopyRef({
  value,
  onCopied
}: {
  value: string
  onCopied: (msg: string) => void
}): React.JSX.Element {
  return (
    <span className="ws-copy-inline">
      <code>{value}</code>
      <Button
        size="sm"
        variant="ghost"
        aria-label={`Sao chép mã ${value}`}
        icon={<Copy size={13} />}
        onClick={() => {
          void navigator.clipboard
            .writeText(value)
            .then(() => onCopied(`Đã sao chép mã: ${value}`))
            .catch(() => onCopied('Không sao chép được mã.'))
        }}
      >
        Sao chép
      </Button>
    </span>
  )
}

export function DevicesPage(): React.JSX.Element {
  const layout = useOutletContext<LayoutContext>()
  const { session } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const user = session.status === 'authenticated' ? session.user : null
  const origin = layout.backend.config?.baseUrl
  const enabled = Boolean(origin && user?.role === 'ADMIN')
  const autoRefresh = useMonitoringStore((s) => s.autoRefresh)
  const deviceIntervalMs = useMonitoringStore((s) => s.deviceIntervalMs)
  const connectionRestoredAt = useMonitoringStore((s) => s.connectionRestoredAt)
  const markUpdated = useMonitoringStore((s) => s.markUpdated)
  const backgroundMonitoring = useNativeStore((s) => s.prefs.backgroundMonitoring)
  const windowHidden = useNativeStore((s) => s.windowHidden)

  const paramStatus = searchParams.get('status') ?? ''
  const filter = ['ONLINE', 'OFFLINE', 'NEVER_SEEN'].includes(paramStatus) ? paramStatus : ''
  const selectedCode = searchParams.get('device')
  const [toast, setToast] = useState('')
  const [search, setSearch] = useState('')
  const [view, setView] = useState<'grid' | 'table'>('table')

  const query = useQuery({
    queryKey: ['api', origin, 'devices', user?.id],
    queryFn: ({ signal }) => deviceService.list(signal),
    enabled,
    retry: false,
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

  useEffect(() => {
    if (query.isSuccess && query.dataUpdatedAt > 0) markUpdated(query.dataUpdatedAt)
  }, [query.isSuccess, query.dataUpdatedAt, markUpdated])

  const devices = query.data ?? []
  const onlineCount = devices.filter((d) => d.status === 'ONLINE').length
  const offlineCount = devices.filter((d) => d.status === 'OFFLINE').length
  const neverSeenCount = devices.filter((d) => d.status === 'NEVER_SEEN').length
  const hasFilters = Boolean(search || filter)

  const monitoringState = deriveMonitoringState({
    enabled,
    autoRefresh,
    isPending: query.isPending,
    isFetching: query.isFetching,
    hasData: query.isSuccess,
    isError: query.isError,
    error: query.error,
    isStaleData: false,
    recentlyRestored: connectionRestoredAt !== null
  })

  const visible = devices.filter(
    (item) =>
      item.code.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()) &&
      (!filter || item.status === filter)
  )
  const selected = selectedCode ? devices.find((d) => d.code === selectedCode) ?? null : null

  const applyFilter = (next: string): void => {
    const params = new URLSearchParams(searchParams)
    if (next) params.set('status', next)
    else params.delete('status')
    setSearchParams(params, { replace: true })
  }

  const selectDevice = (code: string | null): void => {
    const params = new URLSearchParams(searchParams)
    if (code) params.set('device', code)
    else params.delete('device')
    setSearchParams(params, { replace: true })
  }

  const clearFilters = (): void => {
    setSearch('')
    setSearchParams({}, { replace: true })
  }

  const exportDevices = async (): Promise<void> => {
    if (!visible.length) return
    const result = await exportRowsToCsv(
      'thiet-bi-iot.csv',
      ['Mã thiết bị', 'Trạng thái', 'Báo cáo cuối', 'Firmware', 'Boot ID', 'Uptime (ms)'],
      visible.map((d) => [
        d.code,
        d.status,
        d.lastSeenAt,
        d.firmwareVersion,
        d.currentBootId,
        d.uptimeMs
      ])
    )
    if (result.status === 'saved') setToast('Đã xuất danh sách thiết bị IoT đang hiển thị.')
    else if (result.status === 'error') setToast(result.message)
  }

  return (
    <div className="shell-page ws-page-compact">
      <PageHeader
        title="Thiết bị IoT"
        description="Phát hiện ESP32 mất kết nối heartbeat. Cảm biến từng ô đỗ xem riêng tại Bãi đỗ xe."
        actions={
          <div className="ws-header-actions">
            <LiveStatusBadge state={monitoringState} intervalMs={deviceIntervalMs} />
            <Button
              variant="outline"
              size="sm"
              data-export-csv="true"
              icon={<Download size={15} />}
              disabled={!visible.length}
              onClick={() => void exportDevices()}
            >
              Xuất CSV
            </Button>
            <Button
              variant="outline"
              size="sm"
              icon={<RefreshCw size={15} />}
              loading={query.isFetching}
              disabled={!enabled}
              onClick={() => void query.refetch({ cancelRefetch: false })}
            >
              Làm mới
            </Button>
          </div>
        }
      />
      <Toast message={toast} onDismiss={() => setToast('')} />

      {/* Compact clickable status filter pill bar (replaces 4 bulky StatCards) */}
      <div className="ws-toolbar-meta">
        <div className="ws-pill-bar" role="group" aria-label="Lọc theo trạng thái kết nối thiết bị">
          <button
            type="button"
            className="ws-pill"
            aria-pressed={filter === ''}
            onClick={() => applyFilter('')}
          >
            <span>Tất cả</span>
            <span className="ws-pill-count">{query.isSuccess ? devices.length : '—'}</span>
          </button>
          <button
            type="button"
            className="ws-pill"
            data-tone="success"
            aria-pressed={filter === 'ONLINE'}
            onClick={() => applyFilter(filter === 'ONLINE' ? '' : 'ONLINE')}
          >
            <span className="ws-pill-dot" aria-hidden="true" />
            <span>Trực tuyến</span>
            <span className="ws-pill-count">{query.isSuccess ? onlineCount : '—'}</span>
          </button>
          <button
            type="button"
            className="ws-pill"
            data-tone="danger"
            aria-pressed={filter === 'OFFLINE'}
            onClick={() => applyFilter(filter === 'OFFLINE' ? '' : 'OFFLINE')}
          >
            <span className="ws-pill-dot" aria-hidden="true" />
            <span>Ngoại tuyến</span>
            <span className="ws-pill-count">{query.isSuccess ? offlineCount : '—'}</span>
          </button>
          <button
            type="button"
            className="ws-pill"
            data-tone="neutral"
            aria-pressed={filter === 'NEVER_SEEN'}
            onClick={() => applyFilter(filter === 'NEVER_SEEN' ? '' : 'NEVER_SEEN')}
          >
            <span className="ws-pill-dot" aria-hidden="true" />
            <span>Chưa ghi nhận</span>
            <span className="ws-pill-count">{query.isSuccess ? neverSeenCount : '—'}</span>
          </button>
        </div>
        <span className="operations-note">
          Backend: <strong>{layout.backend.status.label}</strong> ·{' '}
          <LastUpdatedText fetchedAt={query.dataUpdatedAt} className="operations-note" />
        </span>
      </div>

      <div className={`ws-split${selected ? ' has-detail' : ''}`}>
        <div className="ws-main">
          <div className="ws-panel">
            <div className="ws-toolbar">
              <Input
                label="Tìm mã thiết bị"
                value={search}
                placeholder="Ví dụ: ESP32-01…"
                onChange={(e) => setSearch(e.target.value)}
              />
              <div className="operations-view" role="group" aria-label="Chế độ hiển thị thiết bị">
                <Button
                  variant={view === 'grid' ? 'secondary' : 'outline'}
                  size="sm"
                  icon={<LayoutGrid size={15} />}
                  aria-pressed={view === 'grid'}
                  onClick={() => setView('grid')}
                >
                  Lưới
                </Button>
                <Button
                  variant={view === 'table' ? 'secondary' : 'outline'}
                  size="sm"
                  icon={<List size={15} />}
                  aria-pressed={view === 'table'}
                  onClick={() => setView('table')}
                >
                  Bảng
                </Button>
              </div>
              {hasFilters && (
                <Button variant="ghost" size="sm" icon={<RotateCcw size={14} />} onClick={clearFilters}>
                  Xóa bộ lọc
                </Button>
              )}
            </div>

            {view === 'grid' ? (
              query.isPending ? (
                <p className="operations-note">Đang tải danh sách thiết bị…</p>
              ) : query.isError ? (
                <ErrorState
                  title="Không tải được thiết bị"
                  description="Ứng dụng chưa liên lạc được với API thiết bị trên Backend."
                  onRetry={() => void query.refetch()}
                />
              ) : visible.length === 0 ? (
                <EmptyState
                  title="Không có thiết bị phù hợp"
                  action={
                    hasFilters ? (
                      <Button variant="outline" size="sm" onClick={clearFilters}>
                        Xóa bộ lọc
                      </Button>
                    ) : undefined
                  }
                />
              ) : (
                <div className="operations-device-grid">
                  {visible.map((r) => (
                    <article
                      key={r.code}
                      className={`operations-device-card${selected?.code === r.code ? ' is-selected' : ''}`}
                    >
                      <div className="operations-device-head">
                        <span className="operations-device-title">
                          <Cpu size={16} aria-hidden="true" />
                          <strong>{r.code}</strong>
                        </span>
                        <Badge
                          tone={
                            r.status === 'ONLINE'
                              ? 'success'
                              : r.status === 'OFFLINE'
                                ? 'danger'
                                : 'neutral'
                          }
                        >
                          {deviceLabels[r.status]}
                        </Badge>
                      </div>
                      <dl className="operations-device-meta">
                        <dt>Báo cáo cuối</dt>
                        <dd>{time(r.lastSeenAt)}</dd>
                        <dt>Firmware</dt>
                        <dd>{r.firmwareVersion ?? '—'}</dd>
                      </dl>
                      <Button variant="outline" size="sm" onClick={() => selectDevice(r.code)}>
                        Chi tiết
                      </Button>
                    </article>
                  ))}
                </div>
              )
            ) : (
              <DataTable
                caption="Thiết bị IoT"
                state={state(query)}
                rows={visible}
                rowKey={(r) => r.code}
                selectedKey={selected?.code ?? null}
                onRowSelect={(r) => selectDevice(r.code)}
                empty={
                  <EmptyState
                    title="Không có thiết bị phù hợp"
                    action={
                      hasFilters ? (
                        <Button variant="outline" size="sm" onClick={clearFilters}>
                          Xóa bộ lọc
                        </Button>
                      ) : undefined
                    }
                  />
                }
                columns={[
                  { id: 'code', header: 'Mã thiết bị', cell: (r) => <strong>{r.code}</strong> },
                  {
                    id: 'status',
                    header: 'Kết nối',
                    cell: (r) => (
                      <Badge
                        tone={
                          r.status === 'ONLINE'
                            ? 'success'
                            : r.status === 'OFFLINE'
                              ? 'danger'
                              : 'neutral'
                        }
                      >
                        {deviceLabels[r.status]}
                      </Badge>
                    )
                  },
                  { id: 'seen', header: 'Liên lạc cuối', cell: (r) => time(r.lastSeenAt) },
                  { id: 'fw', header: 'Firmware', cell: (r) => r.firmwareVersion ?? '—' },
                  {
                    id: 'details',
                    header: '',
                    cell: (r) => (
                      <Button variant="ghost" size="sm" onClick={() => selectDevice(r.code)}>
                        Chi tiết
                      </Button>
                    )
                  }
                ]}
              />
            )}
          </div>
        </div>

        <DetailPane
          open={Boolean(selected)}
          title={selected ? selected.code : 'Chi tiết thiết bị'}
          subtitle={selected ? `Trạng thái: ${deviceLabels[selected.status]}` : undefined}
          onClose={() => selectDevice(null)}
          footer={
            <Button
              variant="outline"
              size="sm"
              loading={query.isFetching}
              disabled={!enabled}
              icon={<RefreshCw size={14} />}
              onClick={() => void query.refetch({ cancelRefetch: false })}
            >
              Tải lại danh sách thiết bị
            </Button>
          }
        >
          {selected && (
            <>
              <div
                className="ds-banner"
                data-tone={
                  selected.status === 'ONLINE'
                    ? 'success'
                    : selected.status === 'OFFLINE'
                      ? 'danger'
                      : 'neutral'
                }
              >
                <span>
                  {selected.status === 'ONLINE'
                    ? 'Thiết bị đang gửi heartbeat bình thường.'
                    : selected.status === 'OFFLINE'
                      ? 'Thiết bị đã mất heartbeat (OFFLINE). Backend vẫn phản hồi bình thường.'
                      : 'Thiết bị chưa từng gửi dữ liệu lên Backend (NEVER_SEEN).'}
                </span>
              </div>
              <dl className="ws-kv">
                <KvItem name="Mã thiết bị" value={<strong>{selected.code}</strong>} />
                <KvItem name="Trạng thái" value={deviceLabels[selected.status]} />
                <KvItem name="Liên lạc cuối" value={time(selected.lastSeenAt)} />
                <KvItem name="Firmware" value={selected.firmwareVersion ?? '—'} />
                <KvItem
                  name="Boot ID"
                  value={selected.currentBootId ? <code className="ws-mono">{selected.currentBootId}</code> : '—'}
                />
                <KvItem
                  name="Uptime"
                  value={
                    selected.uptimeMs === null
                      ? '—'
                      : `${selected.uptimeMs.toLocaleString('vi-VN')} ms`
                  }
                />
                <KvItem name="Ứng dụng nhận lúc" value={time(query.dataUpdatedAt)} />
              </dl>
              <p className="ds-hint">
                API hiện tại chỉ hỗ trợ đọc trạng thái và heartbeat thiết bị (chưa có lệnh khởi
                động lại, điều khiển barrier hay cấu hình MQTT từ Desktop).
              </p>
            </>
          )}
        </DetailPane>
      </div>
    </div>
  )
}

export function ReportsPage(): React.JSX.Element {
  const layout = useOutletContext<LayoutContext>()
  const { session } = useAuth()
  const admin = session.status === 'authenticated' && session.user.role === 'ADMIN'
  const [section, setSection] = useState<'ops' | 'cash'>('ops')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [toast, setToast] = useState('')

  const filters = range(from, to)
  const sessions = useManagementPage<BackendData['parkingSessions']['items'][number]>('sessions', {
    page: 0,
    size: 1,
    ...filters
  })
  const entryScans = useManagementPage<Scan>(
    'scans',
    { page: 0, size: 1, gate: 'IN', decision: 'ALLOW', ...filters },
    admin
  )
  const exitScans = useManagementPage<Scan>(
    'scans',
    { page: 0, size: 1, gate: 'OUT', decision: 'ALLOW', ...filters },
    admin
  )
  const denied = useManagementPage<Scan>(
    'scans',
    { page: 0, size: 1, decision: 'DENY', ...filters },
    admin
  )
  const occupancy = useParkingOccupancy(layout.backend.config?.baseUrl)
  const snapshot =
    occupancy.data && !isAuthOrPermissionError(occupancy.error)
      ? occupancySnapshot(occupancy.data, occupancy.isError || occupancy.snapshotExpired)
      : undefined
  const metrics = snapshot && occupancyMetrics(snapshot)

  const refresh = (): void => {
    void sessions.refetch()
    if (admin) {
      void entryScans.refetch()
      void exitScans.refetch()
      void denied.refetch()
    }
    void occupancy.refetch()
  }

  const applyPreset = (preset: 'today' | '7d' | 'month' | 'all'): void => {
    if (preset === 'all') {
      setFrom('')
      setTo('')
      return
    }
    const now = new Date()
    const end = vnDate(now)
    if (preset === 'today') {
      setFrom(end)
      setTo(end)
    } else if (preset === '7d') {
      setFrom(vnDate(new Date(now.getTime() - 6 * 86_400_000)))
      setTo(end)
    } else {
      setFrom(`${end.slice(0, 7)}-01`)
      setTo(end)
    }
  }

  const periodLabel =
    !from && !to ? 'Toàn bộ lịch sử' : `${from || 'Từ đầu'} → ${to || 'Hiện tại'} (GMT+7)`

  const bar = snapshot && metrics && metrics.total > 0 ? snapshot : null
  const activityBars = [
    { name: 'Phiên vào', value: sessions.data?.totalElements ?? 0 },
    ...(admin
      ? [
          { name: 'Quét IN', value: entryScans.data?.totalElements ?? 0 },
          { name: 'Quét OUT', value: exitScans.data?.totalElements ?? 0 },
          { name: 'Từ chối', value: denied.data?.totalElements ?? 0 }
        ]
      : [])
  ]

  const sourceRows = [
    {
      id: 'sessions',
      label: 'Phiên vào trong kỳ',
      scope: 'OPEN, CLOSED, VOIDED (theo entryAt)',
      value: sessions.isSuccess ? sessions.data.totalElements : '—',
      status: sessions.isError ? 'Lỗi tải' : sessions.isPending ? 'Đang tải' : 'OK'
    },
    ...(admin
      ? [
          {
            id: 'in',
            label: 'Quét IN được cho phép',
            scope: 'Quyết định ALLOW tại cổng IN (theo receivedAt)',
            value: entryScans.isSuccess ? entryScans.data.totalElements : '—',
            status: entryScans.isError ? 'Lỗi tải' : entryScans.isPending ? 'Đang tải' : 'OK'
          },
          {
            id: 'out',
            label: 'Quét OUT được cho phép',
            scope: 'Quyết định ALLOW tại cổng OUT (theo receivedAt)',
            value: exitScans.isSuccess ? exitScans.data.totalElements : '—',
            status: exitScans.isError ? 'Lỗi tải' : exitScans.isPending ? 'Đang tải' : 'OK'
          },
          {
            id: 'deny',
            label: 'Quét bị từ chối',
            scope: 'Quyết định DENY mọi cổng (theo receivedAt)',
            value: denied.isSuccess ? denied.data.totalElements : '—',
            status: denied.isError ? 'Lỗi tải' : denied.isPending ? 'Đang tải' : 'OK'
          }
        ]
      : [])
  ]

  const canExport = sessions.isSuccess || (snapshot !== undefined && metrics !== undefined)
  const handleExport = async (): Promise<void> => {
    const rows: Array<Array<string | number>> = [
      ['Kỳ báo cáo', periodLabel],
      ['Phiên vào trong kỳ', sessions.isSuccess ? sessions.data.totalElements : 'Chưa tải'],
      ...(admin
        ? [
            ['Quét IN cho phép', entryScans.isSuccess ? entryScans.data.totalElements : 'Chưa tải'],
            ['Quét OUT cho phép', exitScans.isSuccess ? exitScans.data.totalElements : 'Chưa tải'],
            ['Quét bị từ chối', denied.isSuccess ? denied.data.totalElements : 'Chưa tải']
          ]
        : []),
      ...(snapshot && metrics
        ? [
            ['Chỗ trống hiện tại', snapshot.freeCount],
            ['Chỗ đã đỗ hiện tại', snapshot.occupiedCount],
            ['Chưa xác định hiện tại', snapshot.unknownCount],
            ['Tổng vị trí', metrics.total]
          ]
        : [])
    ]
    const result = await exportRowsToCsv(
      `bao-cao-bai-do-${from || 'all'}-${to || 'now'}.csv`,
      ['Chỉ số', 'Giá trị'],
      rows
    )
    if (result.status === 'saved') setToast('Đã xuất báo cáo CSV.')
    else if (result.status === 'error') setToast(result.message)
  }

  return (
    <div className="shell-page ws-page-compact">
      <PageHeader
        title="Báo cáo"
        description="Phân tách báo cáo vận hành theo kỳ với thao tác ghi nhận tiền mặt."
        actions={
          <div className="ws-header-actions">
            {admin && (
              <div className="ws-tabs" role="tablist" aria-label="Phân khu báo cáo">
                <button
                  type="button"
                  role="tab"
                  className="ws-tab"
                  aria-selected={section === 'ops'}
                  onClick={() => setSection('ops')}
                >
                  Báo cáo vận hành
                </button>
                <button
                  type="button"
                  role="tab"
                  className="ws-tab"
                  aria-selected={section === 'cash'}
                  onClick={() => setSection('cash')}
                >
                  Thu phí & Biểu giá (Admin)
                </button>
              </div>
            )}
            {section === 'ops' && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  data-export-csv="true"
                  icon={<Download size={15} />}
                  disabled={!canExport}
                  onClick={() => void handleExport()}
                >
                  Xuất CSV
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  icon={<RefreshCw size={15} />}
                  onClick={refresh}
                >
                  Làm mới
                </Button>
              </>
            )}
          </div>
        }
      />
      <Toast message={toast} onDismiss={() => setToast('')} />

      {section === 'cash' && admin ? (
        <div style={{ display: 'grid', gap: 16 }}>
          <CashConsole />
          <TariffConsole />
        </div>
      ) : (
        <>
          <div className="ws-panel">
            <div className="ws-toolbar">
              <DateRange from={from} to={to} onFrom={setFrom} onTo={setTo} />
              <div className="ws-pill-bar" role="group" aria-label="Chọn nhanh khoảng ngày">
                <button type="button" className="ws-pill" onClick={() => applyPreset('today')}>
                  Hôm nay
                </button>
                <button type="button" className="ws-pill" onClick={() => applyPreset('7d')}>
                  7 ngày gần nhất
                </button>
                <button type="button" className="ws-pill" onClick={() => applyPreset('month')}>
                  Tháng này
                </button>
                <button
                  type="button"
                  className="ws-pill"
                  aria-pressed={!from && !to}
                  onClick={() => applyPreset('all')}
                >
                  Tất cả
                </button>
              </div>
            </div>
            <div className="ws-toolbar-meta">
              <span>
                Kỳ đang áp dụng: <strong>{periodLabel}</strong>
              </span>
              <span>Nguồn đếm do Backend tổng hợp trên toàn bộ dữ liệu trong kỳ.</span>
            </div>
          </div>

          {(sessions.isError ||
            (admin && (entryScans.isError || exitScans.isError || denied.isError))) && (
            <ErrorState
              title="Một phần báo cáo chưa tải được"
              description="Các chỉ số tải thành công vẫn được giữ nguyên."
              onRetry={refresh}
            />
          )}

          <div className="ws-report-grid">
            <Card
              title="Biểu đồ hoạt động trong kỳ"
              description="Kết hợp trực tiếp với bảng số liệu nguồn bên cạnh."
            >
              {sessions.isPending ? (
                <p className="operations-note">Đang tải biểu đồ…</p>
              ) : (
                <div style={{ width: '100%', height: 220, minWidth: 0, overflow: 'hidden' }}>
                  <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                    <BarChart data={activityBars} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                      <XAxis dataKey="name" stroke="var(--muted)" fontSize={12} />
                      <YAxis allowDecimals={false} stroke="var(--muted)" fontSize={12} />
                      <ChartTooltip
                        formatter={(value) => [`${value}`, 'Số lượng']}
                        contentStyle={{
                          background: 'var(--surface)',
                          border: '1px solid var(--border)',
                          borderRadius: 'var(--radius-2)',
                          color: 'var(--text)',
                          fontSize: '12px'
                        }}
                      />
                      <Bar
                        dataKey="value"
                        fill="var(--primary)"
                        radius={[6, 6, 0, 0]}
                        maxBarSize={52}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>

            <Card title="Số liệu nguồn trong kỳ" description={periodLabel}>
              <DataTable
                caption="Số liệu nguồn báo cáo"
                rows={sourceRows}
                rowKey={(r) => r.id}
                columns={[
                  {
                    id: 'metric',
                    header: 'Chỉ số',
                    cell: (r) => (
                      <div>
                        <strong>{r.label}</strong>
                        <div className="operations-subtext">{r.scope}</div>
                      </div>
                    )
                  },
                  {
                    id: 'value',
                    header: 'Số lượng',
                    align: 'end',
                    cell: (r) => <strong>{r.value}</strong>
                  },
                  {
                    id: 'status',
                    header: 'Nguồn',
                    cell: (r) => (
                      <Badge tone={r.status === 'OK' ? 'success' : r.status === 'Lỗi tải' ? 'danger' : 'neutral'}>
                        {r.status}
                      </Badge>
                    )
                  }
                ]}
              />
            </Card>
          </div>

          <Card
            title="Chỗ đỗ hiện tại (snapshot)"
            description="Không áp dụng bộ lọc ngày. UNKNOWN không phải chỗ trống."
          >
            {occupancy.isPending ? (
              <p className="operations-note">Đang tải dữ liệu…</p>
            ) : occupancy.isError || !snapshot || !metrics ? (
              <ErrorState
                title="Không xác minh được trạng thái bãi"
                description={failed}
                onRetry={refresh}
              />
            ) : bar ? (
              <div
                className="operations-bars"
                role="img"
                aria-label={`Hiện tại: ${bar.occupiedCount} đã đỗ, ${bar.freeCount} còn trống, ${bar.unknownCount} chưa xác định`}
              >
                {(
                  [
                    ['Đã đỗ', bar.occupiedCount, 'occupied'],
                    ['Còn trống', bar.freeCount, 'free'],
                    ['Chưa xác định', bar.unknownCount, 'unknown']
                  ] as const
                ).map(([label, value, kind]) => (
                  <div key={kind} className="operations-bar-row">
                    <span>{label}</span>
                    <div className="operations-bar-track">
                      <span data-kind={kind} style={{ width: `${(value / bar.capacity) * 100}%` }} />
                    </div>
                    <strong>{value}</strong>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState title="Bãi chưa có vị trí để báo cáo" />
            )}
            <p className="operations-note" style={{ marginTop: 10 }}>
              Chưa có API doanh thu tổng hợp hoặc thống kê xe ra theo thời điểm ra thực tế. Quyết
              định ALLOW chỉ là kết quả quét thẻ.
            </p>
          </Card>
        </>
      )}
    </div>
  )
}

export function TransactionsPage(): React.JSX.Element {
  const { session } = useAuth()
  const admin = session.status === 'authenticated' && session.user.role === 'ADMIN'
  const [tab, setTab] = useState<'orders' | 'receipts'>('orders')
  const [page, setPage] = useState(0)
  const [status, setStatus] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null)
  const [selectedReceipt, setSelectedReceipt] = useState<Receipt | null>(null)
  const [toast, setToast] = useState('')

  const resource = tab === 'receipts' && admin ? 'receipts' : 'orders'
  const hasFilters = Boolean(status || from || to)
  const filters = {
    page,
    size: 20,
    ...range(from, to),
    ...(status ? (resource === 'orders' ? { status } : { processingStatus: status }) : {})
  }
  const orders = useManagementPage<Order>('orders', filters, resource === 'orders')
  const receipts = useManagementPage<Receipt>('receipts', filters, resource === 'receipts')
  const active = resource === 'orders' ? orders : receipts

  const clearFilters = (): void => {
    setStatus('')
    setFrom('')
    setTo('')
    setPage(0)
  }

  const openLinkedOrder = (orderId: string): void => {
    const match = orders.data?.items.find((o) => o.id === orderId)
    setTab('orders')
    setStatus('')
    setPage(0)
    setSelectedReceipt(null)
    if (match) {
      setSelectedOrder(match)
    } else {
      setSelectedOrder(null)
      setToast(`Đã chuyển sang Đơn gia hạn. Mã đơn liên kết: ${orderId}`)
    }
  }

  const exportTransactions = async (): Promise<void> => {
    let result: Awaited<ReturnType<typeof exportRowsToCsv>> | null = null
    if (resource === 'orders' && orders.data?.items.length) {
      result = await exportRowsToCsv(
        `don-gia-han-trang-${page + 1}.csv`,
        ['Mã đơn', 'Mã thẻ', 'Số tiền', 'Tiền tệ', 'Trạng thái', 'Tạo lúc', 'Thanh toán lúc'],
        orders.data.items.map((r) => [
          r.id,
          r.cardId,
          r.amountVnd,
          r.currency,
          r.status,
          r.createdAt,
          r.paidAt
        ])
      )
    } else if (resource === 'receipts' && receipts.data?.items.length) {
      result = await exportRowsToCsv(
        `bien-nhan-trang-${page + 1}.csv`,
        ['Mã biên nhận', 'Mã đơn', 'Nhà cung cấp', 'Trạng thái xử lý', 'Nhận lúc'],
        receipts.data.items.map((r) => [
          r.id,
          r.orderId,
          r.provider,
          r.processingStatus,
          r.receivedAt
        ])
      )
    }
    if (result?.status === 'saved') setToast('Đã xuất dữ liệu giao dịch CSV (trang hiện tại).')
    else if (result?.status === 'error') setToast(result.message)
  }

  const hasTransactionRows =
    resource === 'orders' ? Boolean(orders.data?.items.length) : Boolean(receipts.data?.items.length)
  const detailOpen = Boolean(selectedOrder || selectedReceipt)

  return (
    <div className="shell-page ws-page-compact">
      <PageHeader
        title="Giao dịch"
        description="Tra cứu đơn gia hạn và biên nhận (trang hiện tại). Đơn PENDING chưa thanh toán."
        actions={
          <div className="ws-header-actions">
            <Button
              variant="outline"
              size="sm"
              data-export-csv="true"
              icon={<Download size={15} />}
              disabled={!hasTransactionRows}
              onClick={() => void exportTransactions()}
            >
              Xuất CSV
            </Button>
            <Button
              variant="outline"
              size="sm"
              icon={<RefreshCw size={15} />}
              loading={active.isFetching}
              onClick={() => void active.refetch()}
            >
              Làm mới
            </Button>
          </div>
        }
      />
      <Toast message={toast} onDismiss={() => setToast('')} />

      <div className={`ws-split${detailOpen ? ' has-detail' : ''}`}>
        <div className="ws-main">
          <div className="ws-panel">
            <div className="ws-toolbar">
              <div className="ws-tabs" role="group" aria-label="Loại giao dịch">
                <button
                  type="button"
                  className="ws-tab"
                  aria-pressed={resource === 'orders'}
                  onClick={() => {
                    setTab('orders')
                    setStatus('')
                    setPage(0)
                    setSelectedReceipt(null)
                  }}
                >
                  Đơn gia hạn
                </button>
                {admin && (
                  <button
                    type="button"
                    className="ws-tab"
                    aria-pressed={resource === 'receipts'}
                    onClick={() => {
                      setTab('receipts')
                      setStatus('')
                      setPage(0)
                      setSelectedOrder(null)
                    }}
                  >
                    Biên nhận
                  </button>
                )}
              </div>
              <Select
                label="Trạng thái"
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value)
                  setPage(0)
                }}
                options={
                  resource === 'orders'
                    ? [
                        { value: '', label: 'Tất cả' },
                        ...(['CREATING', 'PENDING', 'PAID', 'EXPIRED', 'FAILED', 'REVIEW'] as const).map(
                          (value) => ({ value, label: value })
                        )
                      ]
                    : [
                        { value: '', label: 'Tất cả' },
                        ...(
                          [
                            'RECEIVED',
                            'APPLIED',
                            'DUPLICATE',
                            'REVIEW',
                            'UNMATCHED',
                            'EXCESS_PAYMENT_REVIEW'
                          ] as const
                        ).map((value) => ({ value, label: value }))
                      ]
                }
              />
              <DateRange
                from={from}
                to={to}
                onFrom={(v) => {
                  setFrom(v)
                  setPage(0)
                }}
                onTo={(v) => {
                  setTo(v)
                  setPage(0)
                }}
              />
              {hasFilters && (
                <Button variant="ghost" size="sm" icon={<RotateCcw size={14} />} onClick={clearFilters}>
                  Xóa bộ lọc
                </Button>
              )}
            </div>

            {resource === 'orders' ? (
              <DataTable
                caption="Đơn gia hạn"
                state={state(orders)}
                rows={orders.data?.items ?? []}
                rowKey={(r) => r.id}
                selectedKey={selectedOrder?.id ?? null}
                onRowSelect={(r) => {
                  setSelectedReceipt(null)
                  setSelectedOrder(r)
                }}
                empty={
                  <EmptyState
                    title={hasFilters ? 'Không tìm thấy đơn phù hợp' : 'Chưa có đơn gia hạn'}
                    action={
                      hasFilters ? (
                        <Button variant="outline" size="sm" onClick={clearFilters}>
                          Xóa bộ lọc
                        </Button>
                      ) : undefined
                    }
                  />
                }
                columns={[
                  { id: 'id', header: 'Mã đơn', cell: (r) => <span className="ws-mono">{r.id.slice(0, 8)}</span> },
                  { id: 'created', header: 'Tạo lúc', cell: (r) => time(r.createdAt) },
                  { id: 'package', header: 'Gói', cell: (r) => r.packageCode },
                  {
                    id: 'amount',
                    header: 'Số tiền',
                    align: 'end',
                    cell: (r) => <strong>{money(r.amountVnd, r.currency)}</strong>
                  },
                  {
                    id: 'status',
                    header: 'Trạng thái',
                    cell: (r) => (
                      <Badge
                        tone={
                          r.status === 'PAID'
                            ? 'success'
                            : r.status === 'PENDING' || r.status === 'REVIEW'
                              ? 'warning'
                              : 'neutral'
                        }
                      >
                        {r.status}
                      </Badge>
                    )
                  },
                  {
                    id: 'details',
                    header: '',
                    cell: (r) => (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setSelectedReceipt(null)
                          setSelectedOrder(r)
                        }}
                      >
                        Chi tiết
                      </Button>
                    )
                  }
                ]}
              />
            ) : (
              <DataTable
                caption="Biên nhận thanh toán"
                state={state(receipts)}
                rows={receipts.data?.items ?? []}
                rowKey={(r) => r.id}
                selectedKey={selectedReceipt?.id ?? null}
                onRowSelect={(r) => {
                  setSelectedOrder(null)
                  setSelectedReceipt(r)
                }}
                empty={
                  <EmptyState
                    title={hasFilters ? 'Không tìm thấy biên nhận phù hợp' : 'Chưa có biên nhận'}
                    action={
                      hasFilters ? (
                        <Button variant="outline" size="sm" onClick={clearFilters}>
                          Xóa bộ lọc
                        </Button>
                      ) : undefined
                    }
                  />
                }
                columns={[
                  { id: 'id', header: 'Mã BN', cell: (r) => <span className="ws-mono">{r.id.slice(0, 8)}</span> },
                  { id: 'received', header: 'Nhận lúc', cell: (r) => time(r.receivedAt) },
                  { id: 'provider', header: 'Nguồn', cell: (r) => r.provider },
                  {
                    id: 'amount',
                    header: 'Số tiền',
                    align: 'end',
                    cell: (r) => (r.amountVnd === null ? '—' : money(r.amountVnd, r.currency ?? 'VND'))
                  },
                  {
                    id: 'status',
                    header: 'Xử lý',
                    cell: (r) => (
                      <Badge tone={r.processingStatus === 'APPLIED' ? 'success' : 'warning'}>
                        {r.processingStatus}
                      </Badge>
                    )
                  },
                  {
                    id: 'details',
                    header: '',
                    cell: (r) => (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setSelectedOrder(null)
                          setSelectedReceipt(r)
                        }}
                      >
                        Chi tiết
                      </Button>
                    )
                  }
                ]}
              />
            )}

            <Pager page={page} total={active.data?.totalPages ?? 0} onChange={setPage} />
          </div>
        </div>

        <DetailPane
          open={Boolean(selectedOrder)}
          title={selectedOrder ? `Đơn ${selectedOrder.id.slice(0, 8)}` : 'Chi tiết đơn'}
          subtitle={selectedOrder ? `${selectedOrder.packageCode} · ${selectedOrder.paymentMode}` : undefined}
          onClose={() => setSelectedOrder(null)}
        >
          {selectedOrder && (
            <OrderPaymentPanel
              order={selectedOrder}
              admin={admin}
              onUpdated={setSelectedOrder}
              onNotify={setToast}
            />
          )}
        </DetailPane>

        <DetailPane
          open={Boolean(selectedReceipt)}
          title={selectedReceipt ? `Biên nhận ${selectedReceipt.id.slice(0, 8)}` : 'Chi tiết biên nhận'}
          subtitle={selectedReceipt ? time(selectedReceipt.receivedAt) : undefined}
          onClose={() => setSelectedReceipt(null)}
          footer={
            selectedReceipt?.orderId ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => openLinkedOrder(selectedReceipt.orderId!)}
              >
                Mở đơn gia hạn liên kết
              </Button>
            ) : undefined
          }
        >
          {selectedReceipt && (
            <dl className="ws-kv">
              <KvItem name="Mã biên nhận" value={<CopyRef value={selectedReceipt.id} onCopied={setToast} />} />
              <KvItem
                name="Mã đơn liên kết"
                value={
                  selectedReceipt.orderId ? (
                    <CopyRef value={selectedReceipt.orderId} onCopied={setToast} />
                  ) : (
                    'Chưa khớp'
                  )
                }
              />
              <KvItem name="Nhà cung cấp" value={selectedReceipt.provider} />
              <KvItem
                name="Số tiền"
                value={
                  selectedReceipt.amountVnd === null
                    ? '—'
                    : money(selectedReceipt.amountVnd, selectedReceipt.currency ?? 'VND')
                }
              />
              <KvItem name="Trạng thái xử lý" value={selectedReceipt.processingStatus} />
              <KvItem name="Nhận lúc" value={time(selectedReceipt.receivedAt)} />
            </dl>
          )}
        </DetailPane>
      </div>
    </div>
  )
}

export function LogsPage(): React.JSX.Element {
  const [tab, setTab] = useState<'audit' | 'scans'>('audit')
  const [page, setPage] = useState(0)
  const [entityType, setEntityType] = useState('')
  const [decision, setDecision] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [selectedAudit, setSelectedAudit] = useState<Audit | null>(null)
  const [selectedScan, setSelectedScan] = useState<Scan | null>(null)
  const [toast, setToast] = useState('')

  const hasFilters = Boolean(from || to || (tab === 'audit' ? entityType : decision))
  const filters = {
    page,
    size: 20,
    ...range(from, to),
    ...(tab === 'audit' ? (entityType ? { entityType } : {}) : decision ? { decision } : {})
  }
  const audit = useManagementPage<Audit>('audit', filters, tab === 'audit')
  const scans = useManagementPage<Scan>('scans', filters, tab === 'scans')
  const active = tab === 'audit' ? audit : scans

  const clearFilters = (): void => {
    setEntityType('')
    setDecision('')
    setFrom('')
    setTo('')
    setPage(0)
  }

  const exportLogs = async (): Promise<void> => {
    let result: Awaited<ReturnType<typeof exportRowsToCsv>> | null = null
    if (tab === 'audit' && audit.data?.items.length) {
      result = await exportRowsToCsv(
        `audit-logs-trang-${page + 1}.csv`,
        ['ID', 'Thời gian', 'Đối tượng', 'Mã đối tượng', 'Hành động', 'Loại tác nhân', 'Mã tác nhân'],
        audit.data.items.map((r) => [
          r.id,
          r.createdAt,
          r.entityType,
          r.entityId,
          r.action,
          r.actorType,
          r.actorId
        ])
      )
    } else if (tab === 'scans' && scans.data?.items.length) {
      result = await exportRowsToCsv(
        `scan-logs-trang-${page + 1}.csv`,
        ['ID', 'Thời gian', 'Thẻ RFID', 'Cổng', 'Kết quả', 'Lý do'],
        scans.data.items.map((r) => [r.id, r.receivedAt, r.cardUid, r.gate, r.decision, r.reason])
      )
    }
    if (result?.status === 'saved') setToast('Đã xuất nhật ký CSV (trang hiện tại).')
    else if (result?.status === 'error') setToast(result.message)
  }

  const hasLogRows =
    tab === 'audit' ? Boolean(audit.data?.items.length) : Boolean(scans.data?.items.length)
  const detailOpen = Boolean(selectedAudit || selectedScan)

  return (
    <div className="shell-page ws-page-compact">
      <PageHeader
        title="Nhật ký hệ thống"
        description="Truy vết chỉ đọc cho Audit và Lượt quét do Backend cung cấp."
        actions={
          <div className="ws-header-actions">
            <Button
              variant="outline"
              size="sm"
              data-export-csv="true"
              icon={<Download size={15} />}
              disabled={!hasLogRows}
              onClick={() => void exportLogs()}
            >
              Xuất CSV
            </Button>
            <Button
              variant="outline"
              size="sm"
              icon={<RefreshCw size={15} />}
              loading={active.isFetching}
              onClick={() => void active.refetch()}
            >
              Làm mới
            </Button>
          </div>
        }
      />
      <Toast message={toast} onDismiss={() => setToast('')} />

      <div className={`ws-split${detailOpen ? ' has-detail' : ''}`}>
        <div className="ws-main">
          <div className="ws-panel">
            <div className="ws-toolbar">
              <div className="ws-tabs" role="group" aria-label="Loại nhật ký">
                <button
                  type="button"
                  className="ws-tab"
                  aria-pressed={tab === 'audit'}
                  onClick={() => {
                    setTab('audit')
                    setPage(0)
                    setSelectedScan(null)
                  }}
                >
                  Audit
                </button>
                <button
                  type="button"
                  className="ws-tab"
                  aria-pressed={tab === 'scans'}
                  onClick={() => {
                    setTab('scans')
                    setPage(0)
                    setSelectedAudit(null)
                  }}
                >
                  Lượt quét
                </button>
              </div>
              {tab === 'audit' ? (
                <Input
                  label="Loại đối tượng"
                  value={entityType}
                  maxLength={100}
                  placeholder="Ví dụ: CARD, USER…"
                  onChange={(e) => {
                    setEntityType(e.target.value)
                    setPage(0)
                  }}
                />
              ) : (
                <Select
                  label="Quyết định"
                  value={decision}
                  onChange={(e) => {
                    setDecision(e.target.value)
                    setPage(0)
                  }}
                  options={[
                    { value: '', label: 'Tất cả' },
                    { value: 'ALLOW', label: 'Cho phép' },
                    { value: 'DENY', label: 'Từ chối' }
                  ]}
                />
              )}
              <DateRange
                from={from}
                to={to}
                onFrom={(v) => {
                  setFrom(v)
                  setPage(0)
                }}
                onTo={(v) => {
                  setTo(v)
                  setPage(0)
                }}
              />
              {hasFilters && (
                <Button variant="ghost" size="sm" icon={<RotateCcw size={14} />} onClick={clearFilters}>
                  Xóa bộ lọc
                </Button>
              )}
            </div>

            {tab === 'audit' ? (
              <DataTable
                caption="Nhật ký audit"
                state={state(audit)}
                rows={audit.data?.items ?? []}
                rowKey={(r) => r.id}
                selectedKey={selectedAudit?.id ?? null}
                onRowSelect={(r) => {
                  setSelectedScan(null)
                  setSelectedAudit(r)
                }}
                empty={
                  <EmptyState
                    title={hasFilters ? 'Không tìm thấy kết quả' : 'Chưa có sự kiện'}
                    action={
                      hasFilters ? (
                        <Button variant="outline" size="sm" onClick={clearFilters}>
                          Xóa bộ lọc
                        </Button>
                      ) : undefined
                    }
                  />
                }
                columns={[
                  { id: 'time', header: 'Thời gian', cell: (r) => time(r.createdAt) },
                  { id: 'action', header: 'Hành động', cell: (r) => <strong>{r.action}</strong> },
                  { id: 'entity', header: 'Đối tượng', cell: (r) => r.entityType },
                  { id: 'actor', header: 'Tác nhân', cell: (r) => r.actorType },
                  {
                    id: 'details',
                    header: '',
                    cell: (r) => (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setSelectedScan(null)
                          setSelectedAudit(r)
                        }}
                      >
                        Chi tiết
                      </Button>
                    )
                  }
                ]}
              />
            ) : (
              <DataTable
                caption="Lượt quét RFID"
                state={state(scans)}
                rows={scans.data?.items ?? []}
                rowKey={(r) => r.id}
                selectedKey={selectedScan?.id ?? null}
                onRowSelect={(r) => {
                  setSelectedAudit(null)
                  setSelectedScan(r)
                }}
                empty={
                  <EmptyState
                    title={hasFilters ? 'Không tìm thấy kết quả' : 'Chưa có sự kiện'}
                    action={
                      hasFilters ? (
                        <Button variant="outline" size="sm" onClick={clearFilters}>
                          Xóa bộ lọc
                        </Button>
                      ) : undefined
                    }
                  />
                }
                columns={[
                  { id: 'time', header: 'Thời gian', cell: (r) => time(r.receivedAt) },
                  { id: 'uid', header: 'UID', cell: (r) => <span className="ws-mono">{r.cardUid}</span> },
                  { id: 'gate', header: 'Hướng', cell: (r) => r.gate },
                  {
                    id: 'decision',
                    header: 'Kết quả',
                    cell: (r) => (
                      <Badge tone={r.decision === 'ALLOW' ? 'success' : 'danger'}>{r.decision}</Badge>
                    )
                  },
                  { id: 'reason', header: 'Lý do', cell: (r) => r.reason },
                  {
                    id: 'details',
                    header: '',
                    cell: (r) => (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setSelectedAudit(null)
                          setSelectedScan(r)
                        }}
                      >
                        Chi tiết
                      </Button>
                    )
                  }
                ]}
              />
            )}

            <Pager page={page} total={active.data?.totalPages ?? 0} onChange={setPage} />
          </div>
        </div>

        <DetailPane
          open={Boolean(selectedAudit)}
          title={selectedAudit ? selectedAudit.action : 'Chi tiết audit'}
          subtitle={selectedAudit ? time(selectedAudit.createdAt) : undefined}
          onClose={() => setSelectedAudit(null)}
        >
          {selectedAudit && (
            <>
              {selectedAudit.reason && (
                <div className="ds-banner" data-tone="info">
                  <span>
                    <strong>Lý do:</strong> {selectedAudit.reason}
                  </span>
                </div>
              )}
              <dl className="ws-kv">
                <KvItem name="Hành động" value={selectedAudit.action} />
                <KvItem name="Loại đối tượng" value={selectedAudit.entityType} />
                <KvItem
                  name="Mã đối tượng"
                  value={
                    selectedAudit.entityId ? (
                      <CopyRef value={selectedAudit.entityId} onCopied={setToast} />
                    ) : (
                      '—'
                    )
                  }
                />
                <KvItem name="Tác nhân" value={selectedAudit.actorType} />
                <KvItem name="Thời điểm" value={time(selectedAudit.createdAt)} />
              </dl>
              <p className="ds-hint">
                Nhật ký chỉ đọc; nội dung nhạy cảm (token, mật khẩu, JSON trước/sau) đã được lược
                bỏ ở ranh giới IPC.
              </p>
            </>
          )}
        </DetailPane>

        <DetailPane
          open={Boolean(selectedScan)}
          title={selectedScan ? `Quét ${selectedScan.cardUid}` : 'Chi tiết lượt quét'}
          subtitle={selectedScan ? time(selectedScan.receivedAt) : undefined}
          onClose={() => setSelectedScan(null)}
        >
          {selectedScan && (
            <>
              <div
                className="ds-banner"
                data-tone={selectedScan.decision === 'DENY' ? 'danger' : 'success'}
              >
                <span>
                  <strong>{selectedScan.decision === 'DENY' ? 'Từ chối' : 'Cho phép'}</strong> · Lý do:{' '}
                  <strong>{selectedScan.reason}</strong>
                </span>
              </div>
              <dl className="ws-kv">
                <KvItem name="UID" value={<span className="ws-mono">{selectedScan.cardUid}</span>} />
                <KvItem name="Hướng" value={selectedScan.gate} />
                <KvItem name="Thiết bị" value={selectedScan.deviceCode} />
                <KvItem name="Mã sự kiện" value={<CopyRef value={selectedScan.eventId} onCopied={setToast} />} />
                <KvItem
                  name="Mã phiên"
                  value={
                    selectedScan.sessionId ? (
                      <CopyRef value={selectedScan.sessionId} onCopied={setToast} />
                    ) : (
                      '—'
                    )
                  }
                />
                <KvItem name="Thời điểm nhận" value={time(selectedScan.receivedAt)} />
              </dl>
            </>
          )}
        </DetailPane>
      </div>
    </div>
  )
}
