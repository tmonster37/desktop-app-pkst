import { useState } from 'react'
import { useQuery, useQueryClient, type UseQueryResult } from '@tanstack/react-query'
import { Download } from 'lucide-react'
import { useAuth } from '../auth/authStore'
import { ApiRequestError, managementRead, managementWrite, transactionService } from '../api/services'
import { OrderPaymentPanel, type RenewalOrder } from '../components/OrderPaymentPanel'
import { computeAdaptiveInterval } from '../api/pollingPolicy'
import { useMonitoringStore } from '../stores/monitoringStore'
import { useNativeStore } from '../stores/nativeStore'
import { exportRowsToCsv } from '../utils/exportCsv'
import type { ManagementQuery, ManagementResource } from '../../../shared/apiTypes'
import type { BackendData } from '../../../shared/apiContracts'
import { Button, Input, Select } from '../components/ui/Controls'
import { Badge, Card } from '../components/ui/Display'
import { DataTable } from '../components/ui/DataTable'
import { Modal } from '../components/ui/Modal'
import { PageHeader, Pagination, Toast } from '../components/ui/Extras'
import '../styles/management.css'

type Page<T> = { items: T[]; page: number; totalPages: number; totalElements: number }
type Session = BackendData['parkingSessions']['items'][number]
type Scan = BackendData['scanLogs']['items'][number]
type ParkingCard = BackendData['cards']['items'][number]
type User = BackendData['users']['items'][number]
const date = (value: string | null): string =>
  value
    ? new Intl.DateTimeFormat('vi-VN', {
        dateStyle: 'short',
        timeStyle: 'short',
        timeZone: 'Asia/Ho_Chi_Minh'
      }).format(new Date(value))
    : '—'
const friendlyError = 'Không tải được dữ liệu. Kiểm tra kết nối hoặc quyền truy cập.'
type ActivityPolling = Omit<
  Parameters<typeof computeAdaptiveInterval>[0],
  'enabled' | 'error' | 'failureCount'
>
function useManagement<T>(
  resource: ManagementResource,
  query: ManagementQuery,
  enabled = true,
  polling?: ActivityPolling
): UseQueryResult<Page<T>, Error> {
  return useQuery({
    queryKey: ['management', resource, query],
    queryFn: ({ signal }) => managementRead<Page<T>>(resource, query, signal),
    retry: false,
    enabled,
    refetchInterval: polling
      ? ({ state }) =>
          computeAdaptiveInterval({
            ...polling,
            enabled,
            error: state.error,
            failureCount: state.errorUpdateCount
          })
      : false,
    refetchIntervalInBackground: polling?.backgroundMonitoring
  })
}
function useFeedback(): {
  message: string
  setMessage: (message: string) => void
  toast: React.JSX.Element
} {
  const [message, setMessage] = useState('')
  return {
    message,
    setMessage,
    toast: <Toast message={message} onDismiss={() => setMessage('')} />
  }
}
function PageControls({
  page,
  total,
  setPage
}: {
  page: number
  total: number
  setPage: (page: number) => void
}): React.JSX.Element | null {
  return <Pagination page={page + 1} pageCount={total} onChange={(next) => setPage(next - 1)} />
}
function Detail({
  title,
  open,
  close,
  children
}: {
  title: string
  open: boolean
  close: () => void
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <Modal title={title} open={open} onClose={close}>
      <dl className="management-detail">{children}</dl>
    </Modal>
  )
}
function Item({ label, value }: { label: string; value: React.ReactNode }): React.JSX.Element {
  return (
    <>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </>
  )
}
export function EntryExitPage(): React.JSX.Element {
  const [tab, setTab] = useState<'sessions' | 'scans'>('sessions')
  const [page, setPage] = useState(0)
  const [status, setStatus] = useState('')
  const [cardId, setCardId] = useState('')
  const [gate, setGate] = useState('')
  const [decision, setDecision] = useState('')
  const [uid, setUid] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [selectedSession, setSelectedSession] = useState<Session | null>(null)
  const [selectedScan, setSelectedScan] = useState<Scan | null>(null)
  const [correctionAction, setCorrectionAction] = useState<'CLOSE' | 'VOID_ENTRY' | 'REOPEN'>('CLOSE')
  const [correctionReason, setCorrectionReason] = useState('')
  const [sessionBusy, setSessionBusy] = useState(false)
  const client = useQueryClient()
  const { session } = useAuth()
  const admin = session.status === 'authenticated' && session.user.role === 'ADMIN'
  const resource = tab === 'sessions' || !admin ? 'sessions' : 'scans'
  const invalidCardId =
    !!cardId && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(cardId)
  const query: ManagementQuery = {
    page,
    size: 20,
    ...(from ? { from: new Date(from + 'T00:00:00+07:00').toISOString() } : {}),
    ...(to ? { to: new Date(Date.parse(to + 'T00:00:00+07:00') + 86_400_000).toISOString() } : {}),
    ...(resource === 'sessions'
      ? { ...(status ? { status } : {}), ...(cardId ? { cardId } : {}) }
      : { ...(gate ? { gate } : {}), ...(uid ? { uid } : {}), ...(decision ? { decision } : {}) })
  }
  const polling: ActivityPolling = {
    autoRefresh: useMonitoringStore((state) => state.autoRefresh),
    baseIntervalMs: useMonitoringStore((state) => state.activityIntervalMs),
    backgroundMonitoring: useNativeStore((state) => state.prefs.backgroundMonitoring),
    windowHidden: useNativeStore((state) => state.windowHidden)
  }
  const sessions = useManagement<Session>(
    'sessions',
    query,
    resource === 'sessions' && !invalidCardId,
    polling
  )
  const scans = useManagement<Scan>('scans', query, resource === 'scans', polling)
  const active = resource === 'sessions' ? sessions : scans
  const feedback = useFeedback()
  const handleExportResult = (result: Awaited<ReturnType<typeof exportRowsToCsv>>): void => {
    if (result.status === 'saved') feedback.setMessage('Đã xuất tập tin CSV.')
    else if (result.status === 'error') feedback.setMessage(result.message)
  }
  const exportEntryExit = async (): Promise<void> => {
    if (resource === 'sessions' && sessions.data?.items.length) {
      handleExportResult(
        await exportRowsToCsv(
          `phien-gui-xe-trang-${page + 1}.csv`,
          ['ID phiên', 'ID thẻ', 'Trạng thái', 'Vào lúc', 'Ra lúc'],
          sessions.data.items.map((r) => [r.id, r.cardId, r.status, r.entryAt, r.exitAt])
        )
      )
    } else if (resource === 'scans' && scans.data?.items.length) {
      handleExportResult(
        await exportRowsToCsv(
          `luot-quet-rfid-trang-${page + 1}.csv`,
          ['ID lượt quét', 'Thẻ RFID', 'Cổng', 'Kết quả', 'Lý do', 'Thời gian'],
          scans.data.items.map((r) => [r.id, r.cardUid, r.gate, r.decision, r.reason, r.receivedAt])
        )
      )
    }
  }
  function openSessionModal(row: Session): void {
    setSelectedSession(row)
    setCorrectionAction(row.status === 'CLOSED' ? 'REOPEN' : 'CLOSE')
    setCorrectionReason('')
  }
  async function submitCorrection(): Promise<void> {
    if (!selectedSession || sessionBusy || correctionReason.trim().length < 10) return
    setSessionBusy(true)
    try {
      const updated = await managementWrite<Session>('correctSession', {
        id: selectedSession.id,
        action: correctionAction,
        reason: correctionReason.trim()
      })
      setSelectedSession(updated)
      setCorrectionReason('')
      await Promise.all([
        client.invalidateQueries({ queryKey: ['management', 'sessions'] }),
        client.invalidateQueries({ queryKey: ['management', 'cards'] }),
        client.invalidateQueries({ queryKey: ['api'] })
      ])
      feedback.setMessage(`Đã hiệu chỉnh phiên gửi xe (${updated.status}).`)
    } catch (error) {
      const msg =
        error instanceof ApiRequestError && error.details.code === 'SESSION_CAPACITY_CONFLICT'
          ? 'Không thể mở lại vì chủ thẻ/thẻ đang có phiên mở khác hoặc bãi đã đầy.'
          : 'Không hiệu chỉnh được phiên. Kiểm tra trạng thái phiên, lý do (≥ 10 ký tự) hoặc quyền.'
      feedback.setMessage(msg)
    } finally {
      setSessionBusy(false)
    }
  }
  const hasExportRows =
    resource === 'sessions'
      ? Boolean(sessions.data?.items.length)
      : Boolean(scans.data?.items.length)
  const state =
    invalidCardId && resource === 'sessions'
      ? { kind: 'error' as const, message: 'ID thẻ phải là UUID hợp lệ.' }
      : active.isPending
        ? { kind: 'loading' as const }
        : active.isError
          ? { kind: 'error' as const, message: friendlyError, retry: () => void active.refetch() }
          : { kind: 'ready' as const }
  return (
    <div className="shell-page">
      <PageHeader
        title="Xe vào / ra"
        description="Phiên gửi xe và nhật ký quét là hai nguồn dữ liệu riêng."
        actions={
          <div style={{ display: 'flex', gap: '8px' }}>
            <Button
              variant="outline"
              data-export-csv="true"
              icon={<Download size={15} />}
              disabled={!hasExportRows}
              onClick={() => void exportEntryExit()}
            >
              Xuất CSV
            </Button>
            <Button variant="outline" onClick={() => void active.refetch()}>
              Làm mới
            </Button>
          </div>
        }
      />
      {feedback.toast}
      <Card>
        <div className="management-toolbar">
          <div className="management-tabs" role="group" aria-label="Loại dữ liệu">
            <Button
              variant={resource === 'sessions' ? 'primary' : 'outline'}
              onClick={() => {
                setTab('sessions')
                setPage(0)
              }}
            >
              Phiên gửi xe
            </Button>
            {admin && (
              <Button
                variant={resource === 'scans' ? 'primary' : 'outline'}
                onClick={() => {
                  setTab('scans')
                  setPage(0)
                }}
              >
                Lượt quét RFID
              </Button>
            )}
          </div>
          {resource === 'sessions' ? (
            <>
              <Input
                label="ID thẻ (UUID)"
                value={cardId}
                error={invalidCardId ? 'ID thẻ phải là UUID hợp lệ.' : undefined}
                onChange={(e) => {
                  setCardId(e.target.value)
                  setPage(0)
                }}
              />
              <Select
                label="Trạng thái phiên"
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value)
                  setPage(0)
                }}
                options={[
                  { value: '', label: 'Tất cả' },
                  { value: 'OPEN', label: 'Đang mở' },
                  { value: 'CLOSED', label: 'Đã đóng' },
                  { value: 'VOIDED', label: 'Đã hủy' }
                ]}
              />
            </>
          ) : (
            <>
              <Input
                label="UID chính xác"
                value={uid}
                onChange={(e) => {
                  setUid(e.target.value)
                  setPage(0)
                }}
              />
              <Select
                label="Hướng quét"
                value={gate}
                onChange={(e) => {
                  setGate(e.target.value)
                  setPage(0)
                }}
                options={[
                  { value: '', label: 'Tất cả' },
                  { value: 'IN', label: 'Vào' },
                  { value: 'OUT', label: 'Ra' }
                ]}
              />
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
            </>
          )}
          <Input
            label="Từ ngày"
            type="date"
            value={from}
            max={to || undefined}
            onChange={(e) => {
              setFrom(e.target.value)
              setPage(0)
            }}
          />
          <Input
            label="Đến ngày"
            type="date"
            value={to}
            min={from || undefined}
            onChange={(e) => {
              setTo(e.target.value)
              setPage(0)
            }}
          />
        </div>
        {resource === 'sessions' ? (
          <DataTable
            caption="Phiên gửi xe"
            state={state}
            rows={sessions.data?.items ?? []}
            rowKey={(r) => r.id}
            columns={[
              { id: 'entry', header: 'Vào lúc', cell: (r) => date(r.entryAt) },
              { id: 'uid', header: 'UID', cell: (r) => r.cardUid },
              { id: 'owner', header: 'Chủ thẻ', cell: (r) => r.ownerName },
              {
                id: 'status',
                header: 'Trạng thái',
                cell: (r) => (
                  <Badge tone={r.status === 'OPEN' ? 'success' : 'neutral'}>{r.status}</Badge>
                )
              },
              { id: 'exit', header: 'Ra lúc', cell: (r) => date(r.exitAt) },
              {
                id: 'details',
                header: '',
                cell: (r) => (
                  <Button size="sm" variant="ghost" onClick={() => openSessionModal(r)}>
                    Chi tiết
                  </Button>
                )
              }
            ]}
          />
        ) : (
          <DataTable
            caption="Lượt quét RFID"
            state={state}
            rows={scans.data?.items ?? []}
            rowKey={(r) => r.id}
            columns={[
              { id: 'time', header: 'Thời gian', cell: (r) => date(r.receivedAt) },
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
                  <Button size="sm" variant="ghost" onClick={() => setSelectedScan(r)}>
                    Chi tiết
                  </Button>
                )
              }
            ]}
          />
        )}
        <PageControls page={page} total={active.data?.totalPages ?? 0} setPage={setPage} />
      </Card>
      <Modal
        title="Chi tiết phiên"
        open={!!selectedSession}
        onClose={() => setSelectedSession(null)}
      >
        {selectedSession && (
          <div className="management-form">
            <dl className="management-detail">
              <Item label="ID phiên" value={selectedSession.id} />
              <Item label="UID" value={selectedSession.cardUid} />
              <Item label="Chủ thẻ" value={selectedSession.ownerName} />
              <Item label="Vào" value={date(selectedSession.entryAt)} />
              <Item label="Ra" value={date(selectedSession.exitAt)} />
              <Item label="Trạng thái" value={selectedSession.status} />
              <Item label="Cách đóng" value={selectedSession.closureType ?? '—'} />
            </dl>
            {admin && (selectedSession.status === 'OPEN' || selectedSession.status === 'CLOSED') && (
              <div className="management-section">
                <strong>Hiệu chỉnh phiên đỗ xe (Admin)</strong>
                <Select
                  label="Thao tác hiệu chỉnh"
                  value={correctionAction}
                  onChange={(e) =>
                    setCorrectionAction(e.target.value as 'CLOSE' | 'VOID_ENTRY' | 'REOPEN')
                  }
                  options={
                    selectedSession.status === 'OPEN'
                      ? [
                          { value: 'CLOSE', label: 'Đóng phiên cưỡng bức (CLOSE)' },
                          { value: 'VOID_ENTRY', label: 'Hủy lượt vào (VOID_ENTRY)' }
                        ]
                      : [{ value: 'REOPEN', label: 'Mở lại phiên (REOPEN)' }]
                  }
                />
                <Input
                  label="Lý do hiệu chỉnh (≥ 10 ký tự)"
                  value={correctionReason}
                  maxLength={500}
                  onChange={(e) => setCorrectionReason(e.target.value)}
                />
                <div>
                  <Button
                    size="sm"
                    variant={correctionAction === 'VOID_ENTRY' ? 'danger' : 'primary'}
                    loading={sessionBusy}
                    disabled={correctionReason.trim().length < 10}
                    onClick={() => void submitCorrection()}
                  >
                    Xác nhận hiệu chỉnh
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
      <Detail title="Chi tiết lượt quét" open={!!selectedScan} close={() => setSelectedScan(null)}>
        {selectedScan && (
          <>
            <Item label="UID" value={selectedScan.cardUid} />
            <Item label="Hướng" value={selectedScan.gate} />
            <Item label="Quyết định" value={selectedScan.decision} />
            <Item label="Lý do" value={selectedScan.reason} />
            <Item label="Thời gian" value={date(selectedScan.receivedAt)} />
          </>
        )}
      </Detail>
    </div>
  )
}
export function RfidPage(): React.JSX.Element {
  const [page, setPage] = useState(0),
    [search, setSearch] = useState(''),
    [filter, setFilter] = useState('')
  const [selected, setSelected] = useState<ParkingCard | null>(null),
    [create, setCreate] = useState(false),
    [uid, setUid] = useState(''),
    [ownerId, setOwnerId] = useState(''),
    [reason, setReason] = useState(''),
    [renewCard, setRenewCard] = useState<ParkingCard | null>(null),
    [selectedPackageId, setSelectedPackageId] = useState(''),
    [activeOrder, setActiveOrder] = useState<RenewalOrder | null>(null),
    [renewBusy, setRenewBusy] = useState(false)
  const [busy, setBusy] = useState(false)
  const feedback = useFeedback(),
    client = useQueryClient()
  const { session } = useAuth()
  const admin = session.status === 'authenticated' && session.user.role === 'ADMIN'
  const cards = useManagement<ParkingCard>('cards', {
    page,
    size: 20,
    ...(search ? { search } : {}),
    ...(filter ? { effectiveStatus: filter } : {})
  })
  const packages = useQuery({
    queryKey: ['api', 'renewalPackages'],
    queryFn: ({ signal }) => transactionService.packages(signal),
    retry: false
  })
  function openRenewModal(card: ParkingCard): void {
    setRenewCard(card)
    setActiveOrder(null)
    setSelectedPackageId((current) => current || packages.data?.[0]?.id || '')
  }
  async function createOrder(): Promise<void> {
    const pkgId = selectedPackageId || packages.data?.[0]?.id
    if (!renewCard || !pkgId || renewBusy) return
    setRenewBusy(true)
    try {
      const created = await managementWrite<RenewalOrder>('createRenewalOrder', {
        cardId: renewCard.id,
        packageId: pkgId,
        idempotencyKey: crypto.randomUUID()
      })
      setActiveOrder(created)
      await Promise.all([
        client.invalidateQueries({ queryKey: ['management', 'orders'] }),
        client.invalidateQueries({ queryKey: ['management', 'cards'] }),
        client.invalidateQueries({ queryKey: ['api'] })
      ])
      feedback.setMessage(`Đã tạo đơn gia hạn (${created.status}).`)
    } catch (error) {
      const code = error instanceof ApiRequestError ? error.details.code : undefined
      const msg =
        code === 'ORDER_IN_PROGRESS'
          ? 'Thẻ đang có đơn chờ xử lý. Mở mục Giao dịch để tiếp tục hoặc tra soát.'
          : code === 'CARD_BLOCKED'
            ? 'Thẻ đang bị khóa, không thể gia hạn.'
            : 'Không tạo được đơn gia hạn.'
      feedback.setMessage(msg)
    } finally {
      setRenewBusy(false)
    }
  }
  const validUid = /^(?:[0-9a-f]{8}|[0-9a-f]{14}|[0-9a-f]{20})$/i.test(uid.replace(/[\s:-]/g, ''))
  const validOwner = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(ownerId)
  async function submit(action: 'createCard' | 'cardStatus'): Promise<void> {
    if (busy) return
    setBusy(true)
    try {
      if (action === 'createCard')
        await managementWrite('createCard', { uid: uid.trim(), ownerId: ownerId.trim() })
      else if (selected)
        await managementWrite('cardStatus', {
          id: selected.id,
          status: selected.status === 'BLOCKED' ? 'ENABLED' : 'BLOCKED',
          reason: reason.trim()
        })
      await client.invalidateQueries({ queryKey: ['management', 'cards'] })
      await client.invalidateQueries({ queryKey: ['api'] })
      setCreate(false)
      setSelected(null)
      setUid('')
      setOwnerId('')
      setReason('')
      feedback.setMessage('Đã lưu thay đổi từ máy chủ.')
    } catch {
      feedback.setMessage('Không lưu được. Kiểm tra dữ liệu, quyền hoặc kết nối.')
    } finally {
      setBusy(false)
    }
  }
  const exportCards = async (): Promise<void> => {
    if (!cards.data?.items.length) return
    const result = await exportRowsToCsv(
      `the-rfid-trang-${page + 1}.csv`,
      ['ID thẻ', 'UID', 'Chủ thẻ', 'Trạng thái gốc', 'Trạng thái hiệu lực', 'Hạn', 'Tạo lúc'],
      cards.data.items.map((r) => [
        r.id,
        r.uid,
        r.ownerName,
        r.status,
        r.effectiveStatus,
        r.expiresAt,
        r.createdAt
      ])
    )
    if (result.status === 'saved') feedback.setMessage('Đã xuất danh sách thẻ RFID.')
    else if (result.status === 'error') feedback.setMessage(result.message)
  }
  return (
    <div className="shell-page">
      <PageHeader
        title="Thẻ RFID"
        description="Tra cứu UID, chủ thẻ và trạng thái hiệu lực."
        actions={
          <div style={{ display: 'flex', gap: '8px' }}>
            <Button
              variant="outline"
              data-export-csv="true"
              icon={<Download size={15} />}
              disabled={!cards.data?.items.length}
              onClick={() => void exportCards()}
            >
              Xuất CSV
            </Button>
            <Button variant="outline" onClick={() => void cards.refetch()}>
              Làm mới
            </Button>
            {admin && <Button onClick={() => setCreate(true)}>Thêm thẻ</Button>}
          </div>
        }
      />
      <Card>
        <div className="management-toolbar">
          <Input
            label="Tìm UID"
            value={search}
            maxLength={100}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(0)
            }}
          />
          <Select
            label="Trạng thái hiệu lực"
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value)
              setPage(0)
            }}
            options={[
              { value: '', label: 'Tất cả' },
              { value: 'ACTIVE', label: 'Hoạt động' },
              { value: 'EXPIRED', label: 'Hết hạn' },
              { value: 'BLOCKED', label: 'Bị khóa' },
              { value: 'NOT_ACTIVATED', label: 'Chưa kích hoạt' }
            ]}
          />
        </div>
        <DataTable
          caption="Danh sách thẻ RFID"
          state={
            cards.isPending
              ? { kind: 'loading' }
              : cards.isError
                ? { kind: 'error', message: friendlyError, retry: () => void cards.refetch() }
                : { kind: 'ready' }
          }
          rows={cards.data?.items ?? []}
          rowKey={(r) => r.id}
          columns={[
            { id: 'uid', header: 'UID', cell: (r) => r.uid },
            { id: 'owner', header: 'Chủ thẻ', cell: (r) => r.ownerName },
            {
              id: 'status',
              header: 'Trạng thái',
              cell: (r) => (
                <Badge
                  tone={
                    r.effectiveStatus === 'ACTIVE'
                      ? 'success'
                      : r.effectiveStatus === 'BLOCKED'
                        ? 'danger'
                        : 'warning'
                  }
                >
                  {r.effectiveStatus}
                </Badge>
              )
            },
            { id: 'expiry', header: 'Hạn', cell: (r) => date(r.expiresAt) },
            {
              id: 'details',
              header: '',
              cell: (r) => (
                <div className="management-actions">
                  {r.status === 'ENABLED' && (
                    <Button size="sm" variant="outline" onClick={() => openRenewModal(r)}>
                      Gia hạn
                    </Button>
                  )}
                  <Button size="sm" variant="ghost" onClick={() => setSelected(r)}>
                    Chi tiết
                  </Button>
                </div>
              )
            }
          ]}
        />
        <PageControls page={page} total={cards.data?.totalPages ?? 0} setPage={setPage} />
      </Card>
      <Modal
        open={create}
        title="Gán thẻ mới"
        onClose={() => setCreate(false)}
        footer={
          <>
            <Button variant="outline" onClick={() => setCreate(false)}>
              Hủy
            </Button>
            <Button
              loading={busy}
              disabled={!validUid || !validOwner}
              onClick={() => void submit('createCard')}
            >
              Tạo thẻ
            </Button>
          </>
        }
      >
        <div className="management-form">
          <Input
            label="UID"
            required
            value={uid}
            onChange={(e) => setUid(e.target.value)}
            maxLength={64}
            hint="UID hex 4, 7 hoặc 10 byte."
          />
          <Input
            label="ID chủ thẻ"
            required
            value={ownerId}
            onChange={(e) => setOwnerId(e.target.value)}
            hint="UUID người dùng từ màn Người dùng."
          />
        </div>
      </Modal>
      <Modal
        open={!!selected}
        title="Chi tiết thẻ"
        onClose={() => setSelected(null)}
        footer={
          admin && selected ? (
            <>
              <Button variant="outline" onClick={() => setSelected(null)}>
                Đóng
              </Button>
              <Button
                variant={selected.status === 'BLOCKED' ? 'primary' : 'danger'}
                loading={busy}
                disabled={reason.trim().length < 10}
                onClick={() => void submit('cardStatus')}
              >
                {selected.status === 'BLOCKED' ? 'Mở khóa' : 'Khóa thẻ'}
              </Button>
            </>
          ) : undefined
        }
      >
        {selected && (
          <>
            <dl className="management-detail">
              <Item label="UID" value={selected.uid} />
              <Item label="Chủ thẻ" value={selected.ownerName} />
              <Item label="ID chủ thẻ" value={selected.ownerId} />
              <Item label="Trạng thái" value={selected.effectiveStatus} />
              <Item label="Hạn" value={date(selected.expiresAt)} />
            </dl>
            {admin && (
              <Input
                label="Lý do thay đổi trạng thái"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                maxLength={500}
              />
            )}
          </>
        )}
      </Modal>
      <Modal
        open={!!renewCard}
        title={renewCard ? `Gia hạn thẻ ${renewCard.uid}` : 'Gia hạn thẻ'}
        onClose={() => {
          setRenewCard(null)
          setActiveOrder(null)
        }}
        footer={
          <Button
            variant="outline"
            onClick={() => {
              setRenewCard(null)
              setActiveOrder(null)
            }}
          >
            Đóng
          </Button>
        }
      >
        {renewCard && (
          <div className="management-form">
            <dl className="management-detail">
              <Item label="UID" value={renewCard.uid} />
              <Item label="Chủ thẻ" value={renewCard.ownerName} />
              <Item label="Hạn hiện tại" value={date(renewCard.expiresAt)} />
            </dl>
            {!activeOrder ? (
              packages.isPending ? (
                <p>Đang tải danh sách gói gia hạn…</p>
              ) : packages.isError ? (
                <p>Không tải được danh sách gói gia hạn.</p>
              ) : !packages.data?.length ? (
                <p>Chưa có gói gia hạn nào được kích hoạt trên hệ thống.</p>
              ) : (
                <>
                  <Select
                    label="Chọn gói gia hạn"
                    value={selectedPackageId || packages.data[0].id}
                    onChange={(e) => setSelectedPackageId(e.target.value)}
                    options={packages.data.map((p) => ({
                      value: p.id,
                      label: `${p.code} — ${p.name} (${p.durationDays} ngày · ${new Intl.NumberFormat('vi-VN').format(p.priceVnd)} ${p.currency})`
                    }))}
                  />
                  <div>
                    <Button loading={renewBusy} onClick={() => void createOrder()}>
                      Tạo đơn gia hạn & lấy mã QR
                    </Button>
                  </div>
                </>
              )
            ) : (
              <OrderPaymentPanel
                order={activeOrder}
                admin={admin}
                onUpdated={(updated) => setActiveOrder(updated)}
                onNotify={(msg) => feedback.setMessage(msg)}
              />
            )}
          </div>
        )}
      </Modal>
      {feedback.toast}
    </div>
  )
}
export function UsersPage(): React.JSX.Element {
  const [page, setPage] = useState(0),
    [search, setSearch] = useState(''),
    [status, setStatus] = useState('')
  const [selected, setSelected] = useState<User | null>(null),
    [creating, setCreating] = useState(false)
  const [username, setUsername] = useState(''),
    [password, setPassword] = useState(''),
    [name, setName] = useState(''),
    [phone, setPhone] = useState(''),
    [editStatus, setEditStatus] = useState<'ACTIVE' | 'DISABLED'>('ACTIVE'),
    [busy, setBusy] = useState(false)
  const feedback = useFeedback(),
    client = useQueryClient()
  const validUsername = /^[a-z0-9._-]{3,50}$/i.test(username.trim())
  const passwordBytes = new TextEncoder().encode(password).length
  const validPassword = passwordBytes >= 10 && passwordBytes <= 72
  const validProfile = name.trim().length > 0 && name.length <= 100 && phone.length <= 20
  const users = useManagement<User>('users', {
    page,
    size: 20,
    ...(search ? { search } : {}),
    ...(status ? { status } : {})
  })
  function select(user: User): void {
    setSelected(user)
    setName(user.fullName)
    setPhone(user.phone ?? '')
    setEditStatus(user.status)
  }
  async function save(): Promise<void> {
    if (busy) return
    setBusy(true)
    try {
      if (creating)
        await managementWrite('createUser', {
          username: username.trim(),
          initialPassword: password,
          fullName: name.trim(),
          phone: phone.trim() || null
        })
      else if (selected)
        await managementWrite('updateUser', {
          id: selected.id,
          fullName: name.trim(),
          phone: phone.trim() || null,
          status: editStatus
        })
      await client.invalidateQueries({ queryKey: ['management', 'users'] })
      setCreating(false)
      setSelected(null)
      setPassword('')
      feedback.setMessage('Đã lưu thay đổi từ máy chủ.')
    } catch {
      feedback.setMessage('Không lưu được. Kiểm tra dữ liệu, quyền hoặc kết nối.')
    } finally {
      setBusy(false)
    }
  }
  const exportUsers = async (): Promise<void> => {
    if (!users.data?.items.length) return
    const result = await exportRowsToCsv(
      `nguoi-dung-trang-${page + 1}.csv`,
      ['ID', 'Tài khoản', 'Họ tên', 'Vai trò', 'Trạng thái', 'Tạo lúc'],
      users.data.items.map((r) => [r.id, r.username, r.fullName, r.role, r.status, r.createdAt])
    )
    if (result.status === 'saved') feedback.setMessage('Đã xuất danh sách người dùng.')
    else if (result.status === 'error') feedback.setMessage(result.message)
  }
  return (
    <div className="shell-page">
      <PageHeader
        title="Người dùng"
        description="Quản lý tài khoản USER; Backend không cho tạo hoặc đổi vai trò ADMIN tại đây."
        actions={
          <div style={{ display: 'flex', gap: '8px' }}>
            <Button
              variant="outline"
              data-export-csv="true"
              icon={<Download size={15} />}
              disabled={!users.data?.items.length}
              onClick={() => void exportUsers()}
            >
              Xuất CSV
            </Button>
            <Button variant="outline" onClick={() => void users.refetch()}>
              Làm mới
            </Button>
            <Button
              onClick={() => {
                setCreating(true)
                setUsername('')
                setPassword('')
                setName('')
                setPhone('')
              }}
            >
              Thêm người dùng
            </Button>
          </div>
        }
      />
      <Card>
        <div className="management-toolbar">
          <Input
            label="Tìm tên hoặc tài khoản"
            value={search}
            maxLength={100}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(0)
            }}
          />
          <Select
            label="Trạng thái"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value)
              setPage(0)
            }}
            options={[
              { value: '', label: 'Tất cả' },
              { value: 'ACTIVE', label: 'Hoạt động' },
              { value: 'DISABLED', label: 'Vô hiệu hóa' }
            ]}
          />
        </div>
        <DataTable
          caption="Danh sách người dùng"
          state={
            users.isPending
              ? { kind: 'loading' }
              : users.isError
                ? { kind: 'error', message: friendlyError, retry: () => void users.refetch() }
                : { kind: 'ready' }
          }
          rows={users.data?.items ?? []}
          rowKey={(r) => r.id}
          columns={[
            { id: 'username', header: 'Tài khoản', cell: (r) => r.username },
            {
              id: 'name',
              header: 'Họ tên',
              cell: (r) => (
                <span className="management-user">
                  <span className="management-avatar" aria-hidden="true">
                    {r.fullName.trim().charAt(0).toUpperCase() || 'U'}
                  </span>
                  <span>{r.fullName}</span>
                </span>
              )
            },
            { id: 'role', header: 'Vai trò', cell: (r) => r.role },
            {
              id: 'status',
              header: 'Trạng thái',
              cell: (r) => (
                <Badge tone={r.status === 'ACTIVE' ? 'success' : 'danger'}>{r.status}</Badge>
              )
            },
            {
              id: 'details',
              header: '',
              cell: (r) => (
                <Button size="sm" variant="ghost" onClick={() => select(r)}>
                  Chi tiết
                </Button>
              )
            }
          ]}
        />
        <PageControls page={page} total={users.data?.totalPages ?? 0} setPage={setPage} />
      </Card>
      <Modal
        open={creating || !!selected}
        title={creating ? 'Thêm người dùng' : 'Chi tiết người dùng'}
        onClose={() => {
          setCreating(false)
          setSelected(null)
          setPassword('')
        }}
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => {
                setCreating(false)
                setSelected(null)
              }}
            >
              Hủy
            </Button>
            <Button
              loading={busy}
              disabled={!validProfile || (creating && (!validUsername || !validPassword))}
              onClick={() => void save()}
            >
              Lưu
            </Button>
          </>
        }
      >
        <div className="management-form">
          {creating ? (
            <>
              <Input
                label="Tên đăng nhập"
                required
                value={username}
                hint="3–50 ký tự: chữ, số, dấu chấm, gạch dưới hoặc gạch ngang."
                onChange={(e) => setUsername(e.target.value)}
              />
              <Input
                label="Mật khẩu ban đầu"
                type="password"
                required
                value={password}
                hint="10–72 byte UTF-8."
                onChange={(e) => setPassword(e.target.value)}
              />
            </>
          ) : (
            selected && (
              <>
                <p>
                  Tài khoản: {selected.username} · Vai trò: {selected.role}
                </p>
                <p>ID: {selected.id}</p>
              </>
            )
          )}
          <Input label="Họ tên" required value={name} onChange={(e) => setName(e.target.value)} />
          <Input label="Số điện thoại" value={phone} onChange={(e) => setPhone(e.target.value)} />
          {!creating && (
            <Select
              label="Trạng thái tài khoản"
              value={editStatus}
              onChange={(e) => setEditStatus(e.target.value as 'ACTIVE' | 'DISABLED')}
              options={[
                { value: 'ACTIVE', label: 'Hoạt động' },
                { value: 'DISABLED', label: 'Vô hiệu hóa' }
              ]}
            />
          )}
        </div>
      </Modal>
      {feedback.toast}
    </div>
  )
}
