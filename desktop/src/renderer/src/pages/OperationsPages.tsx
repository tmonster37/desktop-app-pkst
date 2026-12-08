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
import { Cpu, Download, LayoutGrid, List } from 'lucide-react'
import { useAuth } from '../auth/authStore'
import { computeAdaptiveInterval, deriveMonitoringState } from '../api/pollingPolicy'
import { deviceService, managementRead } from '../api/services'
import { useParkingOccupancy } from '../api/useParkingOccupancy'
import { useMonitoringStore } from '../stores/monitoringStore'
import { useNativeStore } from '../stores/nativeStore'
import { exportRowsToCsv } from '../utils/exportCsv'
import { LastUpdatedText, LiveStatusBadge } from '../components/MonitoringStatus'
import type { BackendData } from '../../../shared/apiContracts'
import type { ManagementQuery, ManagementResource } from '../../../shared/apiTypes'
import { Button, Input, Select } from '../components/ui/Controls'
import { Badge, Card, EmptyState, ErrorState, StatCard } from '../components/ui/Display'
import { DataTable, type TableState } from '../components/ui/DataTable'
import { Modal } from '../components/ui/Modal'
import { PageHeader, Pagination, Toast } from '../components/ui/Extras'
import { useOutletContext } from 'react-router'
import type { LayoutContext } from '../layout/layoutPreferences'
import { occupancyMetrics, occupancySnapshot } from './dashboardMetrics'
import '../styles/operations.css'

type Page<T> = { items: T[]; page: number; totalPages: number; totalElements: number }
type Device = BackendData['devices'][number]
type Order = BackendData['transactions']['items'][number]
type Receipt = BackendData['paymentReceipts']['items'][number]
type Audit = BackendData['systemLogs']['items'][number]
type Scan = BackendData['scanLogs']['items'][number]
const time = (value: string | null): string =>
  value
    ? new Intl.DateTimeFormat('vi-VN', {
        dateStyle: 'short',
        timeStyle: 'short',
        timeZone: 'Asia/Ho_Chi_Minh'
      }).format(new Date(value))
    : 'Chưa ghi nhận'
const money = (value: number, currency: string): string =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency, maximumFractionDigits: 0 }).format(
    value
  )
const failed = 'Không tải được dữ liệu. Kiểm tra kết nối hoặc quyền truy cập.'
function state<T>(query: UseQueryResult<T, Error>): TableState {
  return query.isPending
    ? { kind: 'loading' }
    : query.isError
      ? { kind: 'error', message: failed, retry: () => void query.refetch() }
      : { kind: 'ready' }
}
function usePage<T>(
  resource: ManagementResource,
  query: ManagementQuery,
  enabled = true
): UseQueryResult<Page<T>, Error> {
  return useQuery({
    queryKey: ['management', resource, query],
    queryFn: ({ signal }) => managementRead<Page<T>>(resource, query, signal),
    enabled,
    retry: false
  })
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
    ...(from ? { from: new Date(from + 'T00:00:00+07:00').toISOString() } : {}),
    ...(to ? { to: new Date(Date.parse(to + 'T00:00:00+07:00') + 86_400_000).toISOString() } : {})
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
function Details({
  title,
  open,
  onClose,
  children
}: {
  title: string
  open: boolean
  onClose: () => void
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <Modal title={title} open={open} onClose={onClose}>
      <dl className="operations-detail">{children}</dl>
    </Modal>
  )
}
function Item({ name, value }: { name: string; value: React.ReactNode }): React.JSX.Element {
  return (
    <>
      <dt>{name}</dt>
      <dd>{value}</dd>
    </>
  )
}

export function DevicesPage(): React.JSX.Element {
  const layout = useOutletContext<LayoutContext>()
  const { session } = useAuth()
  const user = session.status === 'authenticated' ? session.user : null
  const origin = layout.backend.config?.baseUrl
  const enabled = Boolean(origin && user?.role === 'ADMIN')
  const autoRefresh = useMonitoringStore((s) => s.autoRefresh)
  const deviceIntervalMs = useMonitoringStore((s) => s.deviceIntervalMs)
  const connectionRestoredAt = useMonitoringStore((s) => s.connectionRestoredAt)
  const markUpdated = useMonitoringStore((s) => s.markUpdated)
  const backgroundMonitoring = useNativeStore((s) => s.prefs.backgroundMonitoring)
  const windowHidden = useNativeStore((s) => s.windowHidden)
  const [toast, setToast] = useState('')
  const [search, setSearch] = useState(''),
    [filter, setFilter] = useState(''),
    [view, setView] = useState<'grid' | 'table'>('table'),
    [selected, setSelected] = useState<Device | null>(null)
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
    if (result.status === 'saved') setToast('Đã xuất danh sách thiết bị IoT.')
    else if (result.status === 'error') setToast(result.message)
  }
  return (
    <div className="shell-page">
      <PageHeader
        title="Thiết bị IoT"
        description="Trạng thái kết nối ESP32 do Backend tính từ heartbeat; trạng thái từng cảm biến chỗ đỗ được theo dõi độc lập tại Bãi đỗ xe."
        actions={
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
            <LiveStatusBadge state={monitoringState} intervalMs={deviceIntervalMs} />
            <Button
              variant="outline"
              data-export-csv="true"
              icon={<Download size={15} />}
              disabled={!visible.length}
              onClick={() => void exportDevices()}
            >
              Xuất CSV
            </Button>
            <Button
              variant="outline"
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
      <LastUpdatedText fetchedAt={query.dataUpdatedAt} className="operations-note" />
      <div className="operations-stats">
        <StatCard
          title="Thiết bị"
          value={query.isSuccess ? devices.length : '—'}
          loading={query.isPending}
        />
        <StatCard
          title="Trực tuyến"
          value={query.isSuccess ? devices.filter((d) => d.status === 'ONLINE').length : '—'}
          tone="success"
          loading={query.isPending}
        />
        <StatCard
          title="Ngoại tuyến"
          value={query.isSuccess ? devices.filter((d) => d.status === 'OFFLINE').length : '—'}
          tone="danger"
          loading={query.isPending}
        />
        <StatCard
          title="Chưa ghi nhận"
          value={query.isSuccess ? devices.filter((d) => d.status === 'NEVER_SEEN').length : '—'}
          loading={query.isPending}
        />
      </div>
      <Card
        title="Danh sách thiết bị"
        description={`Backend: ${layout.backend.status.label} · ${autoRefresh ? `Tự làm mới mỗi ${deviceIntervalMs / 1000}s` : 'Tự làm mới đang tạm dừng'}. Trạng thái thiết bị là nguồn dữ liệu riêng.`}
      >
        <div className="operations-toolbar">
          <Input
            label="Tìm mã thiết bị"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Select
            label="Trạng thái"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            options={[
              { value: '', label: 'Tất cả' },
              { value: 'ONLINE', label: 'Trực tuyến' },
              { value: 'OFFLINE', label: 'Ngoại tuyến' },
              { value: 'NEVER_SEEN', label: 'Chưa ghi nhận' }
            ]}
          />
          <div className="operations-view" role="group" aria-label="Chế độ hiển thị thiết bị">
            <Button
              variant="outline"
              size="sm"
              icon={<LayoutGrid size={15} />}
              aria-pressed={view === 'grid'}
              onClick={() => setView('grid')}
            >
              Lưới
            </Button>
            <Button
              variant="outline"
              size="sm"
              icon={<List size={15} />}
              aria-pressed={view === 'table'}
              onClick={() => setView('table')}
            >
              Bảng
            </Button>
          </div>
        </div>
        {view === 'grid' ? (
          query.isPending ? (
            <p className="operations-note">Đang tải danh sách thiết bị…</p>
          ) : query.isError ? (
            <ErrorState title="Không tải được thiết bị" description={failed} onRetry={() => void query.refetch()} />
          ) : visible.length === 0 ? (
            <EmptyState title="Không có thiết bị phù hợp" />
          ) : (
            <div className="operations-device-grid">
              {visible.map((r) => (
                <article key={r.code} className="operations-device-card">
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
                      {r.status}
                    </Badge>
                  </div>
                  <dl className="operations-device-meta">
                    <dt>Báo cáo cuối</dt>
                    <dd>{time(r.lastSeenAt)}</dd>
                    <dt>Firmware</dt>
                    <dd>{r.firmwareVersion ?? 'Chưa ghi nhận'}</dd>
                  </dl>
                  <Button variant="outline" size="sm" onClick={() => setSelected(r)}>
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
            columns={[
              { id: 'code', header: 'Mã thiết bị', cell: (r) => r.code },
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
                    {r.status}
                  </Badge>
                )
              },
              { id: 'seen', header: 'Báo cáo cuối', cell: (r) => time(r.lastSeenAt) },
              {
                id: 'details',
                header: '',
                cell: (r) => (
                  <Button variant="ghost" size="sm" onClick={() => setSelected(r)}>
                    Chi tiết
                  </Button>
                )
              }
            ]}
            empty={<EmptyState title="Không có thiết bị phù hợp" />}
          />
        )}
      </Card>
      <Details title="Chi tiết thiết bị" open={!!selected} onClose={() => setSelected(null)}>
        {selected && (
          <>
            <Item name="Mã" value={selected.code} />
            <Item name="Kết nối" value={selected.status} />
            <Item name="Lần báo cuối" value={time(selected.lastSeenAt)} />
            <Item name="Firmware" value={selected.firmwareVersion ?? 'Chưa ghi nhận'} />
            <Item name="Boot ID" value={selected.currentBootId ?? 'Chưa ghi nhận'} />
            <Item
              name="Uptime"
              value={
                selected.uptimeMs === null
                  ? 'Chưa ghi nhận'
                  : `${selected.uptimeMs.toLocaleString('vi-VN')} ms`
              }
            />
          </>
        )}
      </Details>
    </div>
  )
}

export function ReportsPage(): React.JSX.Element {
  const layout = useOutletContext<LayoutContext>()
  const [from, setFrom] = useState(''),
    [to, setTo] = useState(''),
    [toast, setToast] = useState('')
  const { session } = useAuth()
  const admin = session.status === 'authenticated' && session.user.role === 'ADMIN'
  const filters = range(from, to)
  const sessions = usePage<BackendData['parkingSessions']['items'][number]>('sessions', {
    page: 0,
    size: 1,
    ...filters
  })
  const entryScans = usePage<Scan>(
    'scans',
    { page: 0, size: 1, gate: 'IN', decision: 'ALLOW', ...filters },
    admin
  )
  const exitScans = usePage<Scan>(
    'scans',
    { page: 0, size: 1, gate: 'OUT', decision: 'ALLOW', ...filters },
    admin
  )
  const denied = usePage<Scan>('scans', { page: 0, size: 1, decision: 'DENY', ...filters }, admin)
  const occupancy = useParkingOccupancy(layout.backend.config?.baseUrl)
  const snapshot = occupancy.data && occupancySnapshot(occupancy.data, occupancy.isStale)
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
  const canExport = sessions.isSuccess || (snapshot !== undefined && metrics !== undefined)
  const handleExport = async (): Promise<void> => {
    const rows: Array<Array<string | number>> = [
      ['Từ ngày', from || 'Không giới hạn'],
      ['Đến ngày', to || 'Không giới hạn'],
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
    <div className="shell-page">
      <PageHeader
        title="Báo cáo"
        description="Số đếm lịch sử do Backend lọc trên toàn bộ dữ liệu; tình trạng chỗ đỗ là snapshot hiện tại."
        actions={
          <div style={{ display: 'flex', gap: '8px' }}>
            <Button
              variant="outline"
              data-export-csv="true"
              icon={<Download size={15} />}
              disabled={!canExport}
              onClick={() => void handleExport()}
            >
              Xuất CSV
            </Button>
            <Button variant="outline" onClick={refresh}>
              Làm mới
            </Button>
          </div>
        }
      />
      <Toast message={toast} onDismiss={() => setToast('')} />
      <Card
        title="Khoảng thời gian"
        description="Theo ngày Việt Nam. Số phiên được nhóm theo thời điểm vào, lượt quét theo thời điểm nhận."
      >
        <div className="operations-toolbar">
          <DateRange from={from} to={to} onFrom={setFrom} onTo={setTo} />
        </div>
      </Card>
      <div className="operations-stats">
        <StatCard
          title="Phiên vào trong kỳ"
          value={sessions.isSuccess ? sessions.data.totalElements : '—'}
          loading={sessions.isPending}
          description="Bao gồm phiên OPEN, CLOSED và VOIDED."
        />
        {admin && (
          <>
            <StatCard
              title="Quét IN được cho phép"
              value={entryScans.isSuccess ? entryScans.data.totalElements : '—'}
              loading={entryScans.isPending}
            />
            <StatCard
              title="Quét OUT được cho phép"
              value={exitScans.isSuccess ? exitScans.data.totalElements : '—'}
              loading={exitScans.isPending}
            />
            <StatCard
              title="Quét bị từ chối"
              value={denied.isSuccess ? denied.data.totalElements : '—'}
              tone="warning"
              loading={denied.isPending}
            />
          </>
        )}
      </div>
      {(sessions.isError ||
        (admin && (entryScans.isError || exitScans.isError || denied.isError))) && (
        <ErrorState title="Một phần báo cáo chưa tải được" description={failed} onRetry={refresh} />
      )}
      {sessions.isSuccess && (
        <Card
          title="Biểu đồ hoạt động trong kỳ"
          description="Tổng hợp theo số lượng đã xác thực bởi Backend trong khoảng thời gian đã chọn."
        >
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
                <Bar dataKey="value" fill="var(--primary)" radius={[6, 6, 0, 0]} maxBarSize={56} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}
      <Card
        title="Chỗ đỗ hiện tại"
        description="Không áp dụng bộ lọc ngày cho snapshot. UNKNOWN không phải chỗ trống."
      >
        {occupancy.isPending ? (
          <p>Đang tải dữ liệu…</p>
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
      </Card>
      <Card>
        <p>
          Chưa có API doanh thu hoặc thống kê xe ra theo thời điểm ra. Quyết định ALLOW chỉ là kết
          quả quét, không chứng minh xe đã qua cổng.
        </p>
      </Card>
    </div>
  )
}

export function TransactionsPage(): React.JSX.Element {
  const { session } = useAuth()
  const admin = session.status === 'authenticated' && session.user.role === 'ADMIN'
  const [tab, setTab] = useState<'orders' | 'receipts'>('orders'),
    [page, setPage] = useState(0),
    [status, setStatus] = useState(''),
    [from, setFrom] = useState(''),
    [to, setTo] = useState(''),
    [selectedOrder, setSelectedOrder] = useState<Order | null>(null),
    [selectedReceipt, setSelectedReceipt] = useState<Receipt | null>(null)
  const resource = tab === 'receipts' && admin ? 'receipts' : 'orders'
  const filters = {
    page,
    size: 20,
    ...range(from, to),
    ...(status ? (resource === 'orders' ? { status } : { processingStatus: status }) : {})
  }
  const orders = usePage<Order>('orders', filters, resource === 'orders')
  const receipts = usePage<Receipt>('receipts', filters, resource === 'receipts')
  const active = resource === 'orders' ? orders : receipts
  const [toast, setToast] = useState('')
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
    if (result?.status === 'saved') setToast('Đã xuất dữ liệu giao dịch CSV.')
    else if (result?.status === 'error') setToast(result.message)
  }
  const hasTransactionRows =
    resource === 'orders' ? Boolean(orders.data?.items.length) : Boolean(receipts.data?.items.length)
  return (
    <div className="shell-page">
      <PageHeader
        title="Giao dịch"
        description="Đơn gia hạn và biên nhận; đơn PENDING chưa được thanh toán."
        actions={
          <div style={{ display: 'flex', gap: '8px' }}>
            <Button
              variant="outline"
              data-export-csv="true"
              icon={<Download size={15} />}
              disabled={!hasTransactionRows}
              onClick={() => void exportTransactions()}
            >
              Xuất CSV
            </Button>
            <Button variant="outline" onClick={() => void active.refetch()}>
              Làm mới
            </Button>
          </div>
        }
      />
      <Toast message={toast} onDismiss={() => setToast('')} />
      <Card>
        <div className="operations-toolbar">
          <div className="operations-tabs">
            <Button
              variant={resource === 'orders' ? 'primary' : 'outline'}
              onClick={() => {
                setTab('orders')
                setStatus('')
                setPage(0)
              }}
            >
              Đơn gia hạn
            </Button>
            {admin && (
              <Button
                variant={resource === 'receipts' ? 'primary' : 'outline'}
                onClick={() => {
                  setTab('receipts')
                  setStatus('')
                  setPage(0)
                }}
              >
                Biên nhận
              </Button>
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
                    ...(
                      ['CREATING', 'PENDING', 'PAID', 'EXPIRED', 'FAILED', 'REVIEW'] as const
                    ).map((value) => ({ value, label: value }))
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
        </div>
        {resource === 'orders' ? (
          <DataTable
            caption="Đơn gia hạn"
            state={state(orders)}
            rows={orders.data?.items ?? []}
            rowKey={(r) => r.id}
            columns={[
              { id: 'created', header: 'Tạo lúc', cell: (r) => time(r.createdAt) },
              { id: 'package', header: 'Gói', cell: (r) => r.packageCode },
              { id: 'amount', header: 'Số tiền', cell: (r) => money(r.amountVnd, r.currency) },
              { id: 'mode', header: 'Chế độ', cell: (r) => r.paymentMode },
              {
                id: 'status',
                header: 'Trạng thái',
                cell: (r) => (
                  <Badge
                    tone={
                      r.status === 'PAID'
                        ? 'success'
                        : r.status === 'PENDING'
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
                  <Button variant="ghost" size="sm" onClick={() => setSelectedOrder(r)}>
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
            columns={[
              { id: 'received', header: 'Nhận lúc', cell: (r) => time(r.receivedAt) },
              { id: 'provider', header: 'Nhà cung cấp', cell: (r) => r.provider },
              {
                id: 'amount',
                header: 'Số tiền',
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
                  <Button variant="ghost" size="sm" onClick={() => setSelectedReceipt(r)}>
                    Chi tiết
                  </Button>
                )
              }
            ]}
          />
        )}
        <Pager page={page} total={active.data?.totalPages ?? 0} onChange={setPage} />
      </Card>
      <Details
        title="Chi tiết đơn gia hạn"
        open={!!selectedOrder}
        onClose={() => setSelectedOrder(null)}
      >
        {selectedOrder && (
          <>
            <Item name="Mã đơn" value={selectedOrder.id} />
            <Item name="Mã thẻ" value={selectedOrder.cardId} />
            <Item name="Số tiền" value={money(selectedOrder.amountVnd, selectedOrder.currency)} />
            <Item name="Trạng thái" value={selectedOrder.status} />
            <Item name="Tạo lúc" value={time(selectedOrder.createdAt)} />
            <Item name="Thanh toán lúc" value={time(selectedOrder.paidAt)} />
            <Item name="Gia hạn áp dụng" value={time(selectedOrder.renewalAppliedAt)} />
          </>
        )}
      </Details>
      <Details
        title="Chi tiết biên nhận"
        open={!!selectedReceipt}
        onClose={() => setSelectedReceipt(null)}
      >
        {selectedReceipt && (
          <>
            <Item name="Mã biên nhận" value={selectedReceipt.id} />
            <Item name="Mã đơn" value={selectedReceipt.orderId ?? 'Chưa khớp'} />
            <Item name="Nhà cung cấp" value={selectedReceipt.provider} />
            <Item name="Trạng thái xử lý" value={selectedReceipt.processingStatus} />
            <Item name="Nhận lúc" value={time(selectedReceipt.receivedAt)} />
          </>
        )}
      </Details>
    </div>
  )
}

export function LogsPage(): React.JSX.Element {
  const [tab, setTab] = useState<'audit' | 'scans'>('audit'),
    [page, setPage] = useState(0),
    [entityType, setEntityType] = useState(''),
    [decision, setDecision] = useState(''),
    [from, setFrom] = useState(''),
    [to, setTo] = useState(''),
    [selectedAudit, setSelectedAudit] = useState<Audit | null>(null),
    [selectedScan, setSelectedScan] = useState<Scan | null>(null)
  const filters = {
    page,
    size: 20,
    ...range(from, to),
    ...(tab === 'audit' ? (entityType ? { entityType } : {}) : decision ? { decision } : {})
  }
  const audit = usePage<Audit>('audit', filters, tab === 'audit')
  const scans = usePage<Scan>('scans', filters, tab === 'scans')
  const active = tab === 'audit' ? audit : scans
  const [toast, setToast] = useState('')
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
    if (result?.status === 'saved') setToast('Đã xuất nhật ký CSV.')
    else if (result?.status === 'error') setToast(result.message)
  }
  const hasLogRows =
    tab === 'audit' ? Boolean(audit.data?.items.length) : Boolean(scans.data?.items.length)
  return (
    <div className="shell-page">
      <PageHeader
        title="Nhật ký hệ thống"
        description="Chỉ hiển thị audit và lượt quét do Backend cung cấp; không đọc tệp log máy chủ."
        actions={
          <div style={{ display: 'flex', gap: '8px' }}>
            <Button
              variant="outline"
              data-export-csv="true"
              icon={<Download size={15} />}
              disabled={!hasLogRows}
              onClick={() => void exportLogs()}
            >
              Xuất CSV
            </Button>
            <Button variant="outline" onClick={() => void active.refetch()}>
              Làm mới
            </Button>
          </div>
        }
      />
      <Toast message={toast} onDismiss={() => setToast('')} />
      <Card>
        <div className="operations-toolbar">
          <div className="operations-tabs">
            <Button
              variant={tab === 'audit' ? 'primary' : 'outline'}
              onClick={() => {
                setTab('audit')
                setPage(0)
              }}
            >
              Audit
            </Button>
            <Button
              variant={tab === 'scans' ? 'primary' : 'outline'}
              onClick={() => {
                setTab('scans')
                setPage(0)
              }}
            >
              Lượt quét
            </Button>
          </div>
          {tab === 'audit' ? (
            <Input
              label="Loại đối tượng chính xác"
              value={entityType}
              maxLength={100}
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
        </div>
        {tab === 'audit' ? (
          <DataTable
            caption="Nhật ký audit"
            state={state(audit)}
            rows={audit.data?.items ?? []}
            rowKey={(r) => r.id}
            columns={[
              { id: 'time', header: 'Thời gian', cell: (r) => time(r.createdAt) },
              { id: 'action', header: 'Hành động', cell: (r) => r.action },
              { id: 'entity', header: 'Đối tượng', cell: (r) => r.entityType },
              { id: 'actor', header: 'Người thực hiện', cell: (r) => r.actorType },
              {
                id: 'details',
                header: '',
                cell: (r) => (
                  <Button variant="ghost" size="sm" onClick={() => setSelectedAudit(r)}>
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
            columns={[
              { id: 'time', header: 'Thời gian', cell: (r) => time(r.receivedAt) },
              { id: 'uid', header: 'UID', cell: (r) => r.cardUid },
              { id: 'gate', header: 'Hướng', cell: (r) => r.gate },
              {
                id: 'decision',
                header: 'Quyết định',
                cell: (r) => (
                  <Badge tone={r.decision === 'ALLOW' ? 'success' : 'danger'}>{r.decision}</Badge>
                )
              },
              {
                id: 'details',
                header: '',
                cell: (r) => (
                  <Button variant="ghost" size="sm" onClick={() => setSelectedScan(r)}>
                    Chi tiết
                  </Button>
                )
              }
            ]}
          />
        )}
        <Pager page={page} total={active.data?.totalPages ?? 0} onChange={setPage} />
      </Card>
      <Details title="Chi tiết audit" open={!!selectedAudit} onClose={() => setSelectedAudit(null)}>
        {selectedAudit && (
          <>
            <Item name="Hành động" value={selectedAudit.action} />
            <Item name="Loại đối tượng" value={selectedAudit.entityType} />
            <Item name="ID đối tượng" value={selectedAudit.entityId ?? '—'} />
            <Item name="Lý do" value={selectedAudit.reason ?? '—'} />
            <Item name="Thời gian" value={time(selectedAudit.createdAt)} />
          </>
        )}
      </Details>
      <Details
        title="Chi tiết lượt quét"
        open={!!selectedScan}
        onClose={() => setSelectedScan(null)}
      >
        {selectedScan && (
          <>
            <Item name="UID" value={selectedScan.cardUid} />
            <Item name="Hướng" value={selectedScan.gate} />
            <Item name="Quyết định" value={selectedScan.decision} />
            <Item name="Lý do" value={selectedScan.reason} />
            <Item name="Thời gian" value={time(selectedScan.receivedAt)} />
          </>
        )}
      </Details>
    </div>
  )
}
