import { BookingConsole } from './CloseoutPanels'
import { useEffect, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  CalendarCheck,
  Camera,
  CreditCard,
  Download,
  Plus,
  RefreshCw,
  RotateCcw,
  Volume2,
  VolumeX
} from 'lucide-react'
import { useSearchParams } from 'react-router'
import { useAuth } from '../auth/authStore'
import {
  ApiRequestError,
  managementRead,
  managementWrite,
  transactionService,
  unconfirmedWriteMessage
} from '../api/services'
import { CardRequestModal } from '../components/CardRequestModal'
import { MyLicensePlatesPanel } from '../components/MyLicensePlatesPanel'
import { OrderPaymentPanel, type RenewalOrder } from '../components/OrderPaymentPanel'
import { CameraPreviewPanel } from '../components/CameraPreviewPanel'
import { SessionFeePanel } from '../components/SessionFeePanel'
import {
  formatPlateForSpeech,
  readVoiceEnabled,
  speakVietnamese,
  stopVoice,
  writeVoiceEnabled
} from '../utils/voiceGuide'
import { useManagementPage } from '../api/useManagementPage'
import { useMonitoringStore } from '../stores/monitoringStore'
import { useNativeStore } from '../stores/nativeStore'
import { exportRowsToCsv } from '../utils/exportCsv'
import type { ManagementQuery } from '../../../shared/apiTypes'
import type {
  BackendData,
  CardRequestItem,
  CardRequestList,
  LicensePlateList
} from '../../../shared/apiContracts'
import { isLicensePlate, normalizeLicensePlate } from '../../../shared/authContract'
import { Button, Input, Select } from '../components/ui/Controls'
import { Badge, EmptyState } from '../components/ui/Display'
import { DataTable } from '../components/ui/DataTable'
import { DetailPane } from '../components/ui/DetailPane'
import { Modal } from '../components/ui/Modal'
import { PageHeader, Pagination, Toast } from '../components/ui/Extras'
import '../styles/management.css'

const plateReasons: Record<string, string> = {
  PLATE_MISMATCH: 'Biển số không khớp lượt vào',
  CAMERA_UNAVAILABLE: 'Không kết nối được camera hoặc AI',
  CAMERA_BUSY: 'Camera đang phục vụ cổng khác',
  PLATE_NO_ENTRY: 'Thiếu biển số lúc vào, cần xác minh',
  PLATE_AMBIGUOUS: 'Có nhiều biển số trong khung hình',
  PLATE_UNREADABLE: 'Không đọc được biển số'
}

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

const correctionConsequences: Record<'CLOSE' | 'VOID_ENTRY' | 'REOPEN', string> = {
  CLOSE: 'Đóng phiên đang mở thủ công (closureType = ADMIN) và giải phóng thẻ khỏi phiên hiện tại.',
  VOID_ENTRY: 'Hủy bỏ lượt vào sai lệch; phiên chuyển VOIDED và không còn hiệu lực tính phí.',
  REOPEN: 'Mở lại phiên đã đóng (cần còn chỗ trống và thẻ chưa có phiên OPEN khác).'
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

function KvItem({ label, value }: { label: string; value: React.ReactNode }): React.JSX.Element {
  return (
    <>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </>
  )
}

export function EntryExitPage(): React.JSX.Element {
  const [searchParams, setSearchParams] = useSearchParams()
  const { session } = useAuth()
  const admin = session.status === 'authenticated' && session.user.role === 'ADMIN'
  const tab: 'sessions' | 'scans' =
    searchParams.get('tab') === 'scans' && admin ? 'scans' : 'sessions'
  const paramDecision = searchParams.get('decision') ?? ''
  const decision = ['ALLOW', 'DENY'].includes(paramDecision) ? paramDecision : ''

  const [showBookings, setShowBookings] = useState(false)
  const [showCamera, setShowCamera] = useState(false)
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(() => readVoiceEnabled())
  const lastScanIdRef = useRef<string | null>(null)
  const hasSeededScanRef = useRef(false)
  const [page, setPage] = useState(0)
  const paramSearch = searchParams.get('search') ?? ''
  const [status, setStatus] = useState('')
  const [sessionSearch, setSessionSearch] = useState(paramSearch)
  useEffect(() => {
    if (!paramSearch) return
    queueMicrotask(() => {
      setSessionSearch(paramSearch)
      setPage(0)
    })
  }, [paramSearch])
  const [cardId, setCardId] = useState('')
  const [gate, setGate] = useState('')
  const [uid, setUid] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [selectedSession, setSelectedSession] = useState<Session | null>(null)
  const [selectedScan, setSelectedScan] = useState<Scan | null>(null)
  const [correctionAction, setCorrectionAction] = useState<'CLOSE' | 'VOID_ENTRY' | 'REOPEN'>('CLOSE')
  const [correctionReason, setCorrectionReason] = useState('')
  const [confirmCorrection, setConfirmCorrection] = useState(false)
  const [correctionError, setCorrectionError] = useState('')
  const [sessionBusy, setSessionBusy] = useState(false)
  const client = useQueryClient()

  const resource = tab === 'sessions' || !admin ? 'sessions' : 'scans'
  const invalidCardId =
    Boolean(cardId) && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(cardId)
  const hasFilters = Boolean(
    from ||
      to ||
      (resource === 'sessions' ? status || cardId || sessionSearch.trim() : gate || uid || decision)
  )

  const query: ManagementQuery = {
    page,
    size: 20,
    ...(from ? { from: new Date(`${from}T00:00:00+07:00`).toISOString() } : {}),
    ...(to ? { to: new Date(Date.parse(`${to}T00:00:00+07:00`) + 86_400_000).toISOString() } : {}),
    ...(resource === 'sessions'
      ? {
          ...(status ? { status } : {}),
          ...(cardId ? { cardId } : {}),
          ...(sessionSearch.trim() ? { search: sessionSearch.trim() } : {})
        }
      : { ...(gate ? { gate } : {}), ...(uid ? { uid } : {}), ...(decision ? { decision } : {}) })
  }
  const polling = {
    autoRefresh: useMonitoringStore((state) => state.autoRefresh),
    baseIntervalMs: useMonitoringStore((state) => state.activityIntervalMs),
    backgroundMonitoring: useNativeStore((state) => state.prefs.backgroundMonitoring),
    windowHidden: useNativeStore((state) => state.windowHidden)
  }
  const sessions = useManagementPage<Session>(
    'sessions',
    query,
    resource === 'sessions' && !invalidCardId,
    polling
  )
  const scans = useManagementPage<Scan>('scans', query, resource === 'scans', polling)
  const active = resource === 'sessions' ? sessions : scans
  const feedback = useFeedback()

  useEffect(() => {
    const latest = scans.data?.items[0]
    if (!latest) return
    if (!hasSeededScanRef.current) {
      hasSeededScanRef.current = true
      lastScanIdRef.current = latest.id
      return
    }
    if (latest.id === lastScanIdRef.current) return
    lastScanIdRef.current = latest.id
    if (!voiceEnabled) return
    const plateText = latest.observedPlate
      ? `, biển số ${formatPlateForSpeech(latest.observedPlate)}`
      : ''
    if (latest.decision === 'ALLOW') {
      const action = latest.gate === 'IN' ? 'Mời xe vào bãi' : 'Mời xe ra khỏi bãi'
      speakVietnamese(`${action}${plateText}.`, { dedupeKey: `scan:${latest.id}` })
    } else {
      const reasonText = plateReasons[latest.reason] ?? 'Từ chối qua cổng'
      speakVietnamese(`Cảnh báo: ${reasonText}${plateText}.`, { dedupeKey: `scan:${latest.id}` })
    }
  }, [scans.data?.items, voiceEnabled])

  const toggleVoice = (): void => {
    const next = !voiceEnabled
    setVoiceEnabled(next)
    writeVoiceEnabled(next)
    if (next) speakVietnamese('Đã bật thông báo giọng nói tại cổng.')
    else stopVoice()
  }

  const switchTab = (next: 'sessions' | 'scans'): void => {
    setPage(0)
    setSelectedSession(null)
    setSelectedScan(null)
    setCorrectionError('')
    const params = new URLSearchParams(searchParams)
    if (next === 'scans') params.set('tab', 'scans')
    else {
      params.delete('tab')
      params.delete('decision')
    }
    setSearchParams(params, { replace: true })
  }

  const clearFilters = (): void => {
    setStatus('')
    setSessionSearch('')
    setCardId('')
    setGate('')
    setUid('')
    setFrom('')
    setTo('')
    setPage(0)
    const params = new URLSearchParams()
    if (resource === 'scans') params.set('tab', 'scans')
    setSearchParams(params, { replace: true })
  }

  const handleExportResult = (result: Awaited<ReturnType<typeof exportRowsToCsv>>): void => {
    if (result.status === 'saved') feedback.setMessage('Đã xuất tập tin CSV (trang hiện tại).')
    else if (result.status === 'error') feedback.setMessage(result.message)
  }

  const exportEntryExit = async (): Promise<void> => {
    if (resource === 'sessions' && sessions.data?.items.length) {
      handleExportResult(
        await exportRowsToCsv(
          `phien-gui-xe-trang-${page + 1}.csv`,
          [
            'ID phiên',
            'UID thẻ',
            'Chủ thẻ',
            'Biển số vào',
            'Biển số ra',
            'Vị trí',
            'Trạng thái',
            'Vào lúc',
            'Ra lúc'
          ],
          sessions.data.items.map((r) => [
            r.id,
            r.cardUid,
            r.ownerName,
            r.entryPlate ?? '',
            r.exitPlate ?? '',
            r.slotCode ?? '',
            r.status,
            r.entryAt,
            r.exitAt
          ])
        )
      )
    } else if (resource === 'scans' && scans.data?.items.length) {
      handleExportResult(
        await exportRowsToCsv(
          `luot-quet-rfid-trang-${page + 1}.csv`,
          ['ID lượt quét', 'Thẻ RFID', 'Cổng', 'Kết quả', 'Biển số AI', 'Lý do', 'Thời gian'],
          scans.data.items.map((r) => [
            r.id,
            r.cardUid,
            r.gate,
            r.decision,
            r.observedPlate ?? '',
            plateReasons[r.reason] ?? r.reason,
            r.receivedAt
          ])
        )
      )
    }
  }

  function selectSessionRow(row: Session): void {
    setSelectedScan(null)
    setSelectedSession(row)
    setCorrectionAction(row.status === 'CLOSED' ? 'REOPEN' : 'CLOSE')
    setCorrectionReason('')
    setConfirmCorrection(false)
    setCorrectionError('')
  }

  function selectScanRow(row: Scan): void {
    setSelectedSession(null)
    setSelectedScan(row)
  }

  async function submitCorrection(): Promise<void> {
    if (!selectedSession || sessionBusy) return
    const trimmed = correctionReason.trim()
    if (trimmed.length < 10) {
      setCorrectionError('Lý do hiệu chỉnh phải có tối thiểu 10 ký tự.')
      return
    }
    if (!confirmCorrection) {
      setCorrectionError('Hãy tick xác nhận trước khi thực hiện hiệu chỉnh.')
      return
    }
    setCorrectionError('')
    setSessionBusy(true)
    try {
      const updated = await managementWrite<Session>('correctSession', {
        id: selectedSession.id,
        action: correctionAction,
        reason: trimmed
      })
      setSelectedSession(updated)
      setCorrectionReason('')
      setConfirmCorrection(false)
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
          : error instanceof ApiRequestError && error.details.kind === 'forbidden'
            ? 'Bạn không có quyền thực hiện hiệu chỉnh phiên này.'
            : 'Không hiệu chỉnh được phiên. Kiểm tra trạng thái phiên, lý do (≥ 10 ký tự) hoặc quyền.'
      const unconfirmed = unconfirmedWriteMessage(error)
      if (unconfirmed) {
        setSelectedSession(null)
        void client.invalidateQueries({ queryKey: ['management', 'sessions'] })
      }
      setCorrectionError(unconfirmed ?? msg)
      feedback.setMessage(unconfirmed ?? msg)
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

  const detailOpen = Boolean(selectedSession || selectedScan)

  return (
    <div className="shell-page ws-page-compact">
      <PageHeader
        title="Xe vào / ra"
        description="Tra cứu phiên gửi xe và lý do từ chối tại cổng. Hai nguồn dữ liệu độc lập."
        actions={
          <div className="ws-header-actions">
            {admin && (
              <>
                <Button
                  variant={voiceEnabled ? 'secondary' : 'outline'}
                  size="sm"
                  icon={voiceEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
                  aria-pressed={voiceEnabled}
                  onClick={toggleVoice}
                >
                  {voiceEnabled ? 'Giọng nói: Bật' : 'Giọng nói: Tắt'}
                </Button>
                <Button
                  variant={showCamera ? 'secondary' : 'outline'}
                  size="sm"
                  icon={<Camera size={15} />}
                  aria-expanded={showCamera}
                  onClick={() => setShowCamera((prev) => !prev)}
                >
                  Camera AI
                </Button>
                <Button
                  variant={showBookings ? 'secondary' : 'outline'}
                  size="sm"
                  icon={<CalendarCheck size={15} />}
                  aria-expanded={showBookings}
                  onClick={() => setShowBookings((prev) => !prev)}
                >
                  Lịch đặt chỗ
                </Button>
              </>
            )}
            <Button
              variant="outline"
              size="sm"
              data-export-csv="true"
              icon={<Download size={15} />}
              disabled={!hasExportRows}
              onClick={() => void exportEntryExit()}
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

      {feedback.toast}
      {admin && showCamera && (
        <CameraPreviewPanel
          onClose={() => setShowCamera(false)}
          onNotify={feedback.setMessage}
        />
      )}
      {admin && showBookings && <BookingConsole />}

      <div className={`ws-split${detailOpen ? ' has-detail' : ''}`}>
        <div className="ws-main">
          <div className="ws-panel">
            <div className="ws-toolbar">
              <div className="ws-tabs" role="group" aria-label="Loại dữ liệu">
                <button
                  type="button"
                  className="ws-tab"
                  aria-pressed={resource === 'sessions'}
                  onClick={() => switchTab('sessions')}
                >
                  Phiên gửi xe
                </button>
                {admin && (
                  <button
                    type="button"
                    className="ws-tab"
                    aria-pressed={resource === 'scans'}
                    onClick={() => switchTab('scans')}
                  >
                    Lượt quét RFID
                  </button>
                )}
              </div>

              {resource === 'sessions' ? (
                <>
                  <Input
                    label="Biển số / UID thẻ"
                    placeholder="VD: 30F71578, 01020304…"
                    value={sessionSearch}
                    onChange={(e) => {
                      setSessionSearch(e.target.value)
                      setPage(0)
                    }}
                  />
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
                      const next = new URLSearchParams(searchParams)
                      if (e.target.value) next.set('decision', e.target.value)
                      else next.delete('decision')
                      setSearchParams(next, { replace: true })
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
              {hasFilters && (
                <Button variant="ghost" size="sm" icon={<RotateCcw size={14} />} onClick={clearFilters}>
                  Xóa bộ lọc
                </Button>
              )}
            </div>

            {resource === 'sessions' ? (
              <DataTable
                caption="Phiên gửi xe"
                state={state}
                rows={sessions.data?.items ?? []}
                rowKey={(r) => r.id}
                selectedKey={selectedSession?.id ?? null}
                onRowSelect={selectSessionRow}
                empty={
                  <EmptyState
                    title={hasFilters ? 'Không tìm thấy phiên phù hợp' : 'Chưa có phiên gửi xe'}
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
                  { id: 'entry', header: 'Vào lúc', cell: (r) => date(r.entryAt) },
                  { id: 'plate', header: 'Biển số vào', cell: (r) => r.entryPlate ?? '—' },
                  { id: 'uid', header: 'UID', cell: (r) => <span className="ws-mono">{r.cardUid}</span> },
                  { id: 'owner', header: 'Chủ thẻ', cell: (r) => r.ownerName },
                  {
                    id: 'status',
                    header: 'Trạng thái',
                    cell: (r) => (
                      <Badge
                        tone={r.status === 'OPEN' ? 'success' : r.status === 'VOIDED' ? 'danger' : 'neutral'}
                      >
                        {r.status}
                      </Badge>
                    )
                  },
                  { id: 'exit', header: 'Ra lúc', cell: (r) => date(r.exitAt) },
                  {
                    id: 'details',
                    header: '',
                    cell: (r) => (
                      <Button size="sm" variant="ghost" onClick={() => selectSessionRow(r)}>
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
                selectedKey={selectedScan?.id ?? null}
                onRowSelect={selectScanRow}
                empty={
                  <EmptyState
                    title={hasFilters ? 'Không tìm thấy lượt quét phù hợp' : 'Chưa có lượt quét'}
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
                  { id: 'time', header: 'Thời gian', cell: (r) => date(r.receivedAt) },
                  { id: 'uid', header: 'UID', cell: (r) => <span className="ws-mono">{r.cardUid}</span> },
                  { id: 'gate', header: 'Hướng', cell: (r) => r.gate },
                  {
                    id: 'decision',
                    header: 'Quyết định',
                    cell: (r) => (
                      <Badge tone={r.decision === 'ALLOW' ? 'success' : 'danger'}>{r.decision}</Badge>
                    )
                  },
                  { id: 'plate', header: 'Biển số AI', cell: (r) => r.observedPlate ?? '—' },
                  { id: 'reason', header: 'Lý do', cell: (r) => plateReasons[r.reason] ?? r.reason },
                  {
                    id: 'details',
                    header: '',
                    cell: (r) => (
                      <Button size="sm" variant="ghost" onClick={() => selectScanRow(r)}>
                        Chi tiết
                      </Button>
                    )
                  }
                ]}
              />
            )}

            <PageControls page={page} total={active.data?.totalPages ?? 0} setPage={setPage} />
          </div>
        </div>

        <DetailPane
          open={Boolean(selectedSession)}
          title={selectedSession ? `Phiên ${selectedSession.cardUid}` : 'Chi tiết phiên'}
          subtitle={selectedSession ? `Trạng thái: ${selectedSession.status}` : undefined}
          onClose={() => setSelectedSession(null)}
        >
          {selectedSession && (
            <>
              <dl className="ws-kv">
                <KvItem label="ID phiên" value={<code className="ws-mono">{selectedSession.id}</code>} />
                <KvItem label="UID thẻ" value={<span className="ws-mono">{selectedSession.cardUid}</span>} />
                <KvItem label="Chủ thẻ" value={selectedSession.ownerName} />
                <KvItem label="Biển số vào" value={selectedSession.entryPlate ?? 'Chưa ghi nhận'} />
                <KvItem label="Biển số ra" value={selectedSession.exitPlate ?? 'Chưa ghi nhận'} />
                <KvItem label="Vị trí đỗ" value={selectedSession.slotCode ?? 'Chưa cố định'} />
                <KvItem label="Vào lúc" value={date(selectedSession.entryAt)} />
                <KvItem label="Ra lúc" value={date(selectedSession.exitAt)} />
                <KvItem label="Cách đóng" value={selectedSession.closureType ?? '—'} />
              </dl>
              <p className="ds-hint">
                Phiên gửi xe và lượt quét là hai bảng dữ liệu riêng. Quyết định ALLOW tại cổng không
                xác nhận barrier đã mở hay xe đã đi qua.
              </p>

              {admin && selectedSession.status === 'CLOSED' && (
                <SessionFeePanel
                  key={selectedSession.id}
                  sessionId={selectedSession.id}
                  onNotify={(msg) => feedback.setMessage(msg)}
                  onPaid={() => void client.invalidateQueries({ queryKey: ['management', 'parkingReport'] })}
                />
              )}

              {admin && (selectedSession.status === 'OPEN' || selectedSession.status === 'CLOSED') && (
                <div className="ws-section-divider">
                  <h3>Hiệu chỉnh phiên đỗ xe (Admin)</h3>
                  <Select
                    label="Thao tác hiệu chỉnh"
                    value={correctionAction}
                    onChange={(e) => {
                      setCorrectionAction(e.target.value as 'CLOSE' | 'VOID_ENTRY' | 'REOPEN')
                      setConfirmCorrection(false)
                    }}
                    options={
                      selectedSession.status === 'OPEN'
                        ? [
                            { value: 'CLOSE', label: 'Đóng phiên cưỡng bức (CLOSE)' },
                            { value: 'VOID_ENTRY', label: 'Hủy lượt vào (VOID_ENTRY)' }
                          ]
                        : [{ value: 'REOPEN', label: 'Mở lại phiên (REOPEN)' }]
                    }
                  />
                  <div className="ds-banner" data-tone={correctionAction === 'VOID_ENTRY' ? 'warning' : 'info'}>
                    <span>{correctionConsequences[correctionAction]}</span>
                  </div>
                  <Input
                    label="Lý do hiệu chỉnh (≥ 10 ký tự)"
                    value={correctionReason}
                    maxLength={500}
                    hint={`${correctionReason.trim().length}/10 ký tự tối thiểu`}
                    error={
                      correctionReason.length > 0 && correctionReason.trim().length < 10
                        ? 'Cần ít nhất 10 ký tự mô tả lý do.'
                        : undefined
                    }
                    onChange={(e) => {
                      setCorrectionReason(e.target.value)
                      if (correctionError) setCorrectionError('')
                    }}
                  />
                  <label className="ws-checkbox">
                    <input
                      type="checkbox"
                      checked={confirmCorrection}
                      onChange={(e) => setConfirmCorrection(e.target.checked)}
                    />
                    <span>Tôi xác nhận hiệu chỉnh phiên {selectedSession.cardUid}</span>
                  </label>
                  {correctionError && (
                    <div role="alert" className="ds-banner" data-tone="danger">
                      <span>{correctionError}</span>
                    </div>
                  )}
                  <div>
                    <Button
                      size="sm"
                      variant={correctionAction === 'VOID_ENTRY' ? 'danger' : 'primary'}
                      loading={sessionBusy}
                      disabled={sessionBusy || correctionReason.trim().length < 10 || !confirmCorrection}
                      onClick={() => void submitCorrection()}
                    >
                      Xác nhận hiệu chỉnh
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </DetailPane>

        <DetailPane
          open={Boolean(selectedScan)}
          title={selectedScan ? `Lượt quét ${selectedScan.cardUid}` : 'Chi tiết lượt quét'}
          subtitle={selectedScan ? date(selectedScan.receivedAt) : undefined}
          onClose={() => setSelectedScan(null)}
        >
          {selectedScan && (
            <>
              <div
                role="status"
                className="ds-banner"
                data-tone={selectedScan.decision === 'DENY' ? 'danger' : 'success'}
              >
                <span>
                  <strong>{selectedScan.decision === 'DENY' ? 'Từ chối' : 'Cho phép'}</strong> · Lý do:{' '}
                  <strong>{plateReasons[selectedScan.reason] ?? selectedScan.reason}</strong>
                </span>
              </div>
              <dl className="ws-kv">
                <KvItem label="UID thẻ" value={<span className="ws-mono">{selectedScan.cardUid}</span>} />
                <KvItem label="Biển số AI" value={selectedScan.observedPlate ?? 'Chưa ghi nhận'} />
                <KvItem label="Hướng cổng" value={selectedScan.gate} />
                <KvItem label="Thiết bị" value={selectedScan.deviceCode} />
                <KvItem label="ID sự kiện" value={<code className="ws-mono">{selectedScan.eventId}</code>} />
                <KvItem
                  label="ID phiên liên kết"
                  value={selectedScan.sessionId ? <code className="ws-mono">{selectedScan.sessionId}</code> : '—'}
                />
                <KvItem label="Thời điểm nhận" value={date(selectedScan.receivedAt)} />
              </dl>
              <p className="ds-hint">
                Quyết định ALLOW chỉ là kết quả kiểm tra thẻ tại Backend, không xác nhận barrier đã
                mở hoặc xe đã đi qua.
              </p>
            </>
          )}
        </DetailPane>
      </div>
    </div>
  )
}

export function RfidPage(): React.JSX.Element {
  const [page, setPage] = useState(0)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('')
  const [selected, setSelected] = useState<ParkingCard | null>(null)
  const [create, setCreate] = useState(false)
  const [requestOpen, setRequestOpen] = useState(false)
  const [activeRequest, setActiveRequest] = useState<CardRequestItem | null>(null)
  const [uid, setUid] = useState('')
  const [ownerId, setOwnerId] = useState('')
  const [reason, setReason] = useState('')
  const [confirmStatus, setConfirmStatus] = useState(false)
  const [selectedPackageId, setSelectedPackageId] = useState('')
  const [activeOrder, setActiveOrder] = useState<RenewalOrder | null>(null)
  const [renewBusy, setRenewBusy] = useState(false)
  const [busy, setBusy] = useState(false)
  const renewKeyRef = useRef<string>('')
  const renewSectionRef = useRef<HTMLDivElement>(null)
  const feedback = useFeedback()
  const client = useQueryClient()
  const { session } = useAuth()
  const admin = session.status === 'authenticated' && session.user.role === 'ADMIN'
  const hasFilters = Boolean(search || filter)

  const cards = useManagementPage<ParkingCard>('cards', {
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
  const cardRequests = useQuery({
    queryKey: ['management', 'cardRequests', admin ? 'admin' : 'user'],
    queryFn: ({ signal }) => managementRead<CardRequestList>('cardRequests', {}, signal),
    enabled: session.status === 'authenticated',
    retry: false
  })
  const myPlatesSummary = useQuery({
    queryKey: ['management', 'myLicensePlates', ''],
    queryFn: ({ signal }) => managementRead<LicensePlateList>('myLicensePlates', {}, signal),
    enabled: !admin,
    retry: false
  })
  const existingPlates =
    myPlatesSummary.data?.items.map((p) => p.plateNumber) ??
    (session.status === 'authenticated' ? session.user.licensePlates : [])

  function selectCard(card: ParkingCard, focusRenew = false): void {
    if (selected?.id !== card.id) {
      setActiveOrder(null)
      setReason('')
      setConfirmStatus(false)
      renewKeyRef.current = ''
      setSelectedPackageId((current) => current || packages.data?.[0]?.id || '')
    }
    setSelected(card)
    if (focusRenew) {
      window.setTimeout(() => {
        renewSectionRef.current?.scrollIntoView?.({ block: 'nearest' })
      }, 60)
    }
  }

  async function createOrder(): Promise<void> {
    const pkgId = selectedPackageId || packages.data?.[0]?.id
    if (!selected || selected.status !== 'ENABLED' || !pkgId || renewBusy) return
    setRenewBusy(true)
    renewKeyRef.current ||= crypto.randomUUID()
    try {
      const created = await managementWrite<RenewalOrder>('createRenewalOrder', {
        cardId: selected.id,
        packageId: pkgId,
        idempotencyKey: renewKeyRef.current
      })
      renewKeyRef.current = ''
      setActiveOrder(created)
      await Promise.all([
        client.invalidateQueries({ queryKey: ['management', 'orders'] }),
        client.invalidateQueries({ queryKey: ['management', 'cards'] }),
        client.invalidateQueries({ queryKey: ['api'] })
      ])
      feedback.setMessage(`Đã tạo đơn gia hạn (${created.status}). Chưa xác nhận thanh toán.`)
    } catch (error) {
      const code = error instanceof ApiRequestError ? error.details.code : undefined
      const msg =
        code === 'ORDER_IN_PROGRESS'
          ? 'Thẻ đang có đơn chờ xử lý. Mở mục Giao dịch để tiếp tục hoặc tra soát.'
          : code === 'CARD_BLOCKED'
            ? 'Thẻ đang bị khóa, không thể gia hạn.'
            : 'Không tạo được đơn gia hạn.'
      const unconfirmed = unconfirmedWriteMessage(error)
      if (unconfirmed) {
        void client.invalidateQueries({ queryKey: ['management', 'orders'] })
      }
      feedback.setMessage(
        unconfirmed ? `${unconfirmed} Mở mục Giao dịch để kiểm tra đơn gia hạn.` : msg
      )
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
      if (action === 'createCard') {
        await managementWrite('createCard', { uid: uid.trim(), ownerId: ownerId.trim() })
        setCreate(false)
        setUid('')
        setOwnerId('')
      } else if (selected) {
        const nextStatus = selected.status === 'BLOCKED' ? 'ENABLED' : 'BLOCKED'
        await managementWrite('cardStatus', {
          id: selected.id,
          status: nextStatus,
          reason: reason.trim()
        })
        setSelected({
          ...selected,
          status: nextStatus,
          effectiveStatus: nextStatus === 'BLOCKED' ? 'BLOCKED' : selected.effectiveStatus
        })
        setReason('')
        setConfirmStatus(false)
      }
      await Promise.all([
        client.invalidateQueries({ queryKey: ['management', 'cards'] }),
        client.invalidateQueries({ queryKey: ['management', 'cardRequests'] }),
        client.invalidateQueries({ queryKey: ['api'] })
      ])
      feedback.setMessage(
        action === 'createCard'
          ? 'Đã gán thẻ RFID và cập nhật yêu cầu cấp thẻ.'
          : 'Đã lưu thay đổi từ máy chủ.'
      )
    } catch (error) {
      const code = error instanceof ApiRequestError ? error.details.code : undefined
      const known =
        code === 'UID_TAKEN'
          ? 'UID thẻ này đã được gán cho tài khoản khác.'
          : code === 'ENABLED_CARD_EXISTS'
            ? 'Người dùng này đang có thẻ ENABLED (hãy mở khóa/khóa hoặc dùng thẻ hiện có).'
            : code === 'ALREADY_INSIDE'
              ? 'Người dùng đang có phiên gửi xe OPEN, chưa thể gán thẻ mới.'
              : undefined
      feedback.setMessage(
        known ??
          unconfirmedWriteMessage(error) ??
          'Không lưu được. Kiểm tra dữ liệu, quyền hoặc kết nối.'
      )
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
    if (result.status === 'saved') feedback.setMessage('Đã xuất danh sách thẻ RFID (trang hiện tại).')
    else if (result.status === 'error') feedback.setMessage(result.message)
  }

  const clearFilters = (): void => {
    setSearch('')
    setFilter('')
    setPage(0)
  }

  return (
    <div className="shell-page ws-page-compact">
      <PageHeader
        title="Thẻ RFID"
        description="Tìm thẻ, gán thẻ mới, khóa/mở khóa và tạo đơn gia hạn có mã QR."
        actions={
          <div className="ws-header-actions">
            <Button
              variant="outline"
              size="sm"
              data-export-csv="true"
              icon={<Download size={15} />}
              disabled={!cards.data?.items.length}
              onClick={() => void exportCards()}
            >
              Xuất CSV
            </Button>
            <Button
              variant="outline"
              size="sm"
              icon={<RefreshCw size={15} />}
              loading={cards.isFetching || cardRequests.isFetching}
              onClick={() => {
                void cards.refetch()
                void cardRequests.refetch()
              }}
            >
              Làm mới
            </Button>
            {admin ? (
              <Button size="sm" icon={<Plus size={15} />} onClick={() => setCreate(true)}>
                Gán thẻ mới
              </Button>
            ) : (
              <Button
                size="sm"
                icon={<CreditCard size={15} />}
                onClick={() => {
                  setActiveRequest(null)
                  setRequestOpen(true)
                }}
              >
                Yêu cầu cấp thẻ
              </Button>
            )}
          </div>
        }
      />

      <div className={`ws-split${selected ? ' has-detail' : ''}`}>
        <div className="ws-main">
          <div className="ws-panel">
            <div className="ws-toolbar">
              <Input
                label="Tìm UID"
                value={search}
                maxLength={100}
                placeholder="Nhập UID thẻ…"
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
              {hasFilters && (
                <Button variant="ghost" size="sm" icon={<RotateCcw size={14} />} onClick={clearFilters}>
                  Xóa bộ lọc
                </Button>
              )}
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
              selectedKey={selected?.id ?? null}
              onRowSelect={(r) => selectCard(r)}
              empty={
                <EmptyState
                  title={hasFilters ? 'Không tìm thấy thẻ phù hợp' : 'Chưa có thẻ RFID'}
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
                { id: 'uid', header: 'UID', cell: (r) => <span className="ws-mono">{r.uid}</span> },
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
                        <Button size="sm" variant="outline" onClick={() => selectCard(r, true)}>
                          Gia hạn
                        </Button>
                      )}
                      <Button size="sm" variant="ghost" onClick={() => selectCard(r)}>
                        Chi tiết
                      </Button>
                    </div>
                  )
                }
              ]}
            />

            <PageControls page={page} total={cards.data?.totalPages ?? 0} setPage={setPage} />
          </div>
        </div>

        <DetailPane
          open={Boolean(selected)}
          title={selected ? `Thẻ ${selected.uid}` : 'Chi tiết thẻ'}
          subtitle={selected ? selected.ownerName : undefined}
          onClose={() => {
            setSelected(null)
            setActiveOrder(null)
          }}
        >
          {selected && (
            <>
              <dl className="ws-kv">
                <KvItem label="UID" value={<span className="ws-mono">{selected.uid}</span>} />
                <KvItem label="Chủ thẻ" value={selected.ownerName} />
                <KvItem label="ID chủ thẻ" value={<code className="ws-mono">{selected.ownerId}</code>} />
                <KvItem
                  label="Trạng thái"
                  value={
                    <Badge
                      tone={
                        selected.effectiveStatus === 'ACTIVE'
                          ? 'success'
                          : selected.effectiveStatus === 'BLOCKED'
                            ? 'danger'
                            : 'warning'
                      }
                    >
                      {selected.effectiveStatus}
                    </Badge>
                  }
                />
                <KvItem label="Hạn dùng" value={date(selected.expiresAt)} />
                <KvItem label="Phiên đang mở" value={selected.hasOpenSession ? 'Có' : 'Không'} />
              </dl>

              {/* Section 1: Renewal & QR Order */}
              <div className="ws-section-divider" ref={renewSectionRef}>
                <h3>Gia hạn thẻ & Mã QR</h3>
                {selected.status === 'BLOCKED' ? (
                  <div className="ds-banner" data-tone="warning">
                    <span>
                      Thẻ đang bị khóa nên không thể gia hạn. Cần mở khóa thẻ trước khi tạo đơn.
                    </span>
                  </div>
                ) : !activeOrder ? (
                  packages.isPending ? (
                    <p className="ds-hint">Đang tải danh sách gói gia hạn…</p>
                  ) : packages.isError ? (
                    <p className="ds-hint">Không tải được danh sách gói gia hạn.</p>
                  ) : !packages.data?.length ? (
                    <p className="ds-hint">Chưa có gói gia hạn nào được kích hoạt trên hệ thống.</p>
                  ) : (
                    <div className="management-form">
                      <Select
                        label="Chọn gói gia hạn"
                        value={selectedPackageId || packages.data[0].id}
                        onChange={(e) => setSelectedPackageId(e.target.value)}
                        options={packages.data.map((p) => ({
                          value: p.id,
                          label: `${p.code} — ${p.name} (${p.durationDays} ngày · ${new Intl.NumberFormat('vi-VN').format(p.priceVnd)} ${p.currency})`
                        }))}
                      />
                      <p className="ds-hint">
                        Tạo đơn sẽ sinh trạng thái <strong>PENDING (chờ thanh toán)</strong>; chưa
                        đánh dấu đã thanh toán cho đến khi Backend xác nhận.
                      </p>
                      <div>
                        <Button
                          size="sm"
                          loading={renewBusy}
                          disabled={renewBusy}
                          onClick={() => void createOrder()}
                        >
                          Tạo đơn gia hạn & lấy mã QR
                        </Button>
                      </div>
                    </div>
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

              {/* Section 2: Lock / Unlock (Admin) */}
              {admin && (
                <div className="ws-section-divider">
                  <h3>{selected.status === 'BLOCKED' ? 'Mở khóa thẻ (Admin)' : 'Khóa thẻ (Admin)'}</h3>
                  <Input
                    label="Lý do thay đổi trạng thái (≥ 10 ký tự)"
                    value={reason}
                    maxLength={500}
                    hint={`${reason.trim().length}/10 ký tự tối thiểu`}
                    error={
                      reason.length > 0 && reason.trim().length < 10
                        ? 'Lý do cần tối thiểu 10 ký tự.'
                        : undefined
                    }
                    onChange={(e) => setReason(e.target.value)}
                  />
                  <label className="ws-checkbox">
                    <input
                      type="checkbox"
                      checked={confirmStatus}
                      onChange={(e) => setConfirmStatus(e.target.checked)}
                    />
                    <span>
                      Xác nhận {selected.status === 'BLOCKED' ? 'mở khóa' : 'khóa'} thẻ{' '}
                      <strong>{selected.uid}</strong>
                    </span>
                  </label>
                  <div>
                    <Button
                      size="sm"
                      variant={selected.status === 'BLOCKED' ? 'primary' : 'danger'}
                      loading={busy}
                      disabled={busy || reason.trim().length < 10 || !confirmStatus}
                      onClick={() => void submit('cardStatus')}
                    >
                      {selected.status === 'BLOCKED' ? 'Mở khóa thẻ' : 'Khóa thẻ'}
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </DetailPane>
      </div>

      {admin && (cardRequests.data?.items.length ?? 0) > 0 && (() => {
        const reqItems = cardRequests.data?.items ?? []
        const pendingAssign = reqItems.filter((r) => r.status === 'PAID').length
        const fulfilledCount = reqItems.filter((r) => r.status === 'FULFILLED').length
        return (
          <section className="ws-panel" aria-label="Yêu cầu cấp thẻ từ người dùng">
            <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
              <h2 style={{ margin: 0, fontSize: '1rem' }}>Yêu cầu cấp thẻ từ người dùng</h2>
              <Badge tone={pendingAssign > 0 ? 'warning' : 'neutral'}>
                {pendingAssign} chờ gán thẻ
              </Badge>
              {fulfilledCount > 0 && (
                <Badge tone="success">{fulfilledCount} đã cấp thẻ</Badge>
              )}
            </div>
            <DataTable
              caption="Yêu cầu cấp thẻ từ người dùng"
              state={{ kind: 'ready' }}
              rows={reqItems}
              rowKey={(r) => r.id}
              empty={<EmptyState title="Chưa có yêu cầu cấp thẻ" />}
              columns={[
                {
                  id: 'user',
                  header: 'Người yêu cầu',
                  cell: (r) => (
                    <span>
                      <strong>{r.userFullName ?? r.username ?? r.userId.slice(0, 8)}</strong>
                      {r.username && <span className="ds-hint"> ({r.username})</span>}
                    </span>
                  )
                },
                {
                  id: 'plates',
                  header: 'Biển số xe',
                  cell: (r) => <span className="ws-mono">{r.licensePlates.join(', ')}</span>
                },
                { id: 'pkg', header: 'Gói', cell: (r) => r.packageCode },
                {
                  id: 'amount',
                  header: 'Số tiền',
                  cell: (r) => (
                    <span className="ws-mono">
                      {new Intl.NumberFormat('vi-VN').format(r.amountVnd)} {r.currency}
                    </span>
                  )
                },
                {
                  id: 'status',
                  header: 'Trạng thái',
                  cell: (r) => (
                    <Badge
                      tone={
                        r.status === 'FULFILLED'
                          ? 'success'
                          : r.status === 'PAID'
                            ? 'warning'
                            : r.status === 'PENDING'
                              ? 'neutral'
                              : 'danger'
                      }
                    >
                      {r.status === 'FULFILLED'
                        ? 'Đã cấp thẻ'
                        : r.status === 'PAID'
                          ? 'Đã thanh toán · Chờ gán'
                          : r.status === 'PENDING'
                            ? 'Chờ thanh toán'
                            : r.status}
                    </Badge>
                  )
                },
                { id: 'created', header: 'Ngày tạo', cell: (r) => date(r.createdAt) },
                {
                  id: 'assign',
                  header: '',
                  cell: (r) =>
                    r.status === 'PAID' ? (
                      <Button
                        size="sm"
                        variant="primary"
                        icon={<Plus size={14} />}
                        onClick={() => {
                          setOwnerId(r.userId)
                          setUid('')
                          setCreate(true)
                        }}
                      >
                        Gán thẻ ngay
                      </Button>
                    ) : r.status === 'FULFILLED' ? (
                      <span className="ws-mono ds-hint">
                        {r.assignedCardUid ? `Đã gán: ${r.assignedCardUid}` : 'Đã cấp thẻ'}
                      </span>
                    ) : null
                }
              ]}
            />
          </section>
        )
      })()}

      {!admin && (
        <>
          <MyLicensePlatesPanel onNotify={(msg) => feedback.setMessage(msg)} />
          {(cardRequests.data?.items.length ?? 0) > 0 && (
            <section className="ws-panel" aria-label="Lịch sử yêu cầu cấp thẻ">
              <h2 style={{ margin: '0 0 12px', fontSize: '1rem' }}>Lịch sử yêu cầu cấp thẻ</h2>
              <DataTable
                caption="Lịch sử yêu cầu cấp thẻ"
                state={{ kind: 'ready' }}
                rows={cardRequests.data?.items ?? []}
                rowKey={(r) => r.id}
                empty={<EmptyState title="Chưa có yêu cầu cấp thẻ" />}
                columns={[
                  {
                    id: 'plates',
                    header: 'Biển số xe',
                    cell: (r) => <span className="ws-mono">{r.licensePlates.join(', ')}</span>
                  },
                  { id: 'pkg', header: 'Gói', cell: (r) => r.packageCode },
                  {
                    id: 'amount',
                    header: 'Số tiền',
                    cell: (r) => (
                      <span className="ws-mono">
                        {new Intl.NumberFormat('vi-VN').format(r.amountVnd)} {r.currency}
                      </span>
                    )
                  },
                  {
                    id: 'status',
                    header: 'Trạng thái',
                    cell: (r) => (
                      <Badge
                        tone={
                          r.status === 'FULFILLED'
                            ? 'success'
                            : r.status === 'PAID'
                              ? 'info'
                              : r.status === 'PENDING'
                                ? 'warning'
                                : 'danger'
                        }
                      >
                        {r.status === 'FULFILLED'
                          ? 'Đã cấp thẻ'
                          : r.status === 'PAID'
                            ? 'Đã thanh toán · Chờ cấp'
                            : r.status === 'PENDING'
                              ? 'Chờ thanh toán'
                              : r.status}
                      </Badge>
                    )
                  },
                  { id: 'created', header: 'Ngày tạo', cell: (r) => date(r.createdAt) },
                  {
                    id: 'action',
                    header: '',
                    cell: (r) =>
                      r.status === 'PENDING' ? (
                        <Button
                          size="sm"
                          onClick={() => {
                            setActiveRequest(r)
                            setRequestOpen(true)
                          }}
                        >
                          Thanh toán tiếp
                        </Button>
                      ) : r.status === 'FULFILLED' && r.assignedCardUid ? (
                        <span className="ws-mono ds-hint">UID: {r.assignedCardUid}</span>
                      ) : null
                  }
                ]}
              />
            </section>
          )}
        </>
      )}

      {requestOpen && (
        <CardRequestModal
          open
          packages={packages.data ?? []}
          existingPlates={existingPlates}
          initialRequest={activeRequest}
          onClose={() => {
            setRequestOpen(false)
            setActiveRequest(null)
          }}
          onNotify={(msg) => feedback.setMessage(msg)}
        />
      )}

      {create && (
        <Modal
          open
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
              error={uid && !validUid ? 'Nhập UID hex hợp lệ (4, 7 hoặc 10 byte).' : undefined}
              hint="UID hex 4, 7 hoặc 10 byte."
            />
            <Input
              label="ID chủ thẻ"
              required
              value={ownerId}
              onChange={(e) => setOwnerId(e.target.value)}
              error={ownerId && !validOwner ? 'ID chủ thẻ phải là UUID hợp lệ.' : undefined}
              hint="UUID người dùng từ màn Người dùng."
            />
          </div>
        </Modal>
      )}
      {feedback.toast}
    </div>
  )
}

function parsePlatesText(raw: string): string[] {
  return Array.from(
    new Set(
      raw
        .split(/[\n,;]+/)
        .map(normalizeLicensePlate)
        .filter(Boolean)
    )
  )
}

export function UsersPage(): React.JSX.Element {
  const [page, setPage] = useState(0)
  const [search, setSearch] = useState('')
  const [licensePlateSearch, setLicensePlateSearch] = useState('')
  const [status, setStatus] = useState('')
  const [selected, setSelected] = useState<User | null>(null)
  const [pendingSwitch, setPendingSwitch] = useState<User | 'close' | null>(null)
  const [creating, setCreating] = useState(false)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [platesText, setPlatesText] = useState('')
  const [editStatus, setEditStatus] = useState<'ACTIVE' | 'DISABLED'>('ACTIVE')
  const [saveError, setSaveError] = useState('')
  const [busy, setBusy] = useState(false)
  const feedback = useFeedback()
  const client = useQueryClient()
  const hasFilters = Boolean(search || licensePlateSearch || status)

  const parsedPlates = parsePlatesText(platesText)
  const invalidPlates = parsedPlates.some((plate) => !isLicensePlate(plate))
  const validUsername = /^[a-z0-9._-]{3,50}$/i.test(username.trim())
  const passwordBytes = new TextEncoder().encode(password).length
  const validPassword = passwordBytes >= 10 && passwordBytes <= 72
  const validProfile =
    name.trim().length > 0 && name.length <= 100 && phone.length <= 20 && !invalidPlates

  const selectedPlatesJoined = (selected?.licensePlates ?? []).join(', ')
  const isDirty = Boolean(
    selected &&
      (name !== selected.fullName ||
        phone !== (selected.phone ?? '') ||
        editStatus !== selected.status ||
        platesText !== selectedPlatesJoined)
  )

  const users = useManagementPage<User>('users', {
    page,
    size: 20,
    ...(search ? { search } : {}),
    ...(licensePlateSearch.trim() ? { licensePlate: licensePlateSearch.trim() } : {}),
    ...(status ? { status } : {})
  })

  function applySelection(user: User): void {
    setSelected(user)
    setName(user.fullName)
    setPhone(user.phone ?? '')
    setPlatesText((user.licensePlates ?? []).join(', '))
    setEditStatus(user.status)
    setSaveError('')
    setPendingSwitch(null)
  }

  function requestSelect(user: User): void {
    if (selected?.id === user.id) return
    if (isDirty) {
      setPendingSwitch(user)
      return
    }
    applySelection(user)
  }

  function requestClose(): void {
    if (isDirty) {
      setPendingSwitch('close')
      return
    }
    setSelected(null)
    setSaveError('')
    setPendingSwitch(null)
  }

  function confirmDiscard(): void {
    if (pendingSwitch === 'close') {
      setSelected(null)
      setSaveError('')
    } else if (pendingSwitch) {
      applySelection(pendingSwitch)
    }
    setPendingSwitch(null)
  }

  async function save(mode: 'create' | 'edit'): Promise<void> {
    if (busy) return
    setBusy(true)
    setSaveError('')
    try {
      if (mode === 'create') {
        await managementWrite('createUser', {
          username: username.trim(),
          initialPassword: password,
          fullName: name.trim(),
          phone: phone.trim() || null,
          ...(parsedPlates.length > 0 ? { licensePlates: parsedPlates } : {})
        })
        await client.invalidateQueries({ queryKey: ['management', 'users'] })
        setCreating(false)
        setPassword('')
        setPlatesText('')
        feedback.setMessage('Đã tạo tài khoản người dùng mới.')
      } else if (selected) {
        const savedId = selected.id
        const updated = await managementWrite<User>('updateUser', {
          id: savedId,
          fullName: name.trim(),
          phone: phone.trim() || null,
          status: editStatus,
          ...(platesText !== selectedPlatesJoined ? { licensePlates: parsedPlates } : {})
        })
        await client.invalidateQueries({ queryKey: ['management', 'users'] })
        applySelection(updated)
        feedback.setMessage('Đã lưu thay đổi tài khoản từ máy chủ.')
        window.setTimeout(() => {
          document.querySelector<HTMLElement>(`tr[data-row-id="${savedId}"]`)?.focus()
        }, 60)
      }
    } catch (error) {
      const msg =
        unconfirmedWriteMessage(error) ??
        'Không lưu được. Bản nháp đã nhập vẫn được giữ lại — kiểm tra dữ liệu hoặc thử lại.'
      // Preserve draft edits on failure!
      setSaveError(msg)
      feedback.setMessage(msg)
    } finally {
      setBusy(false)
    }
  }

  const exportUsers = async (): Promise<void> => {
    if (!users.data?.items.length) return
    const result = await exportRowsToCsv(
      `nguoi-dung-trang-${page + 1}.csv`,
      ['ID', 'Tài khoản', 'Họ tên', 'Vai trò', 'Biển số xe', 'Trạng thái', 'Tạo lúc'],
      users.data.items.map((r) => [
        r.id,
        r.username,
        r.fullName,
        r.role,
        (r.licensePlates ?? []).join(' | '),
        r.status,
        r.createdAt
      ])
    )
    if (result.status === 'saved') feedback.setMessage('Đã xuất danh sách người dùng (trang hiện tại).')
    else if (result.status === 'error') feedback.setMessage(result.message)
  }

  const clearFilters = (): void => {
    setSearch('')
    setLicensePlateSearch('')
    setStatus('')
    setPage(0)
  }

  return (
    <div className="shell-page ws-page-compact">
      <PageHeader
        title="Người dùng"
        description="Tìm tài khoản và chỉnh sửa thông tin được phép (không đổi vai trò hay xóa tài khoản tại đây)."
        actions={
          <div className="ws-header-actions">
            <Button
              variant="outline"
              size="sm"
              data-export-csv="true"
              icon={<Download size={15} />}
              disabled={!users.data?.items.length}
              onClick={() => void exportUsers()}
            >
              Xuất CSV
            </Button>
            <Button
              variant="outline"
              size="sm"
              icon={<RefreshCw size={15} />}
              loading={users.isFetching}
              onClick={() => void users.refetch()}
            >
              Làm mới
            </Button>
            <Button
              size="sm"
              icon={<Plus size={15} />}
              onClick={() => {
                setCreating(true)
                setUsername('')
                setPassword('')
                setName('')
                setPhone('')
                setPlatesText('')
                setSaveError('')
              }}
            >
              Thêm người dùng
            </Button>
          </div>
        }
      />

      <div className={`ws-split${selected ? ' has-detail' : ''}`}>
        <div className="ws-main">
          <div className="ws-panel">
            <div className="ws-toolbar">
              <Input
                label="Tìm tên hoặc tài khoản"
                value={search}
                maxLength={100}
                placeholder="Nhập họ tên hoặc username…"
                onChange={(e) => {
                  setSearch(e.target.value)
                  setPage(0)
                }}
              />
              <Input
                label="Tìm theo biển số xe"
                value={licensePlateSearch}
                maxLength={50}
                placeholder="VD: 30A-123.45…"
                onChange={(e) => {
                  setLicensePlateSearch(e.target.value)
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
              {hasFilters && (
                <Button variant="ghost" size="sm" icon={<RotateCcw size={14} />} onClick={clearFilters}>
                  Xóa bộ lọc
                </Button>
              )}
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
              selectedKey={selected?.id ?? null}
              onRowSelect={requestSelect}
              empty={
                <EmptyState
                  title={hasFilters ? 'Không tìm thấy tài khoản phù hợp' : 'Chưa có người dùng'}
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
                { id: 'phone', header: 'Điện thoại', cell: (r) => r.phone ?? '—' },
                {
                  id: 'licensePlates',
                  header: 'Biển số xe',
                  cell: (r) =>
                    (r.licensePlates ?? []).length > 0 ? (
                      <span className="ws-mono">{(r.licensePlates ?? []).join(', ')}</span>
                    ) : (
                      '—'
                    )
                },
                {
                  id: 'details',
                  header: '',
                  cell: (r) => (
                    <Button size="sm" variant="ghost" onClick={() => requestSelect(r)}>
                      Chi tiết
                    </Button>
                  )
                }
              ]}
            />

            <PageControls page={page} total={users.data?.totalPages ?? 0} setPage={setPage} />
          </div>
        </div>

        <DetailPane
          open={Boolean(selected)}
          title={selected ? selected.username : 'Chi tiết người dùng'}
          subtitle={selected ? `Vai trò: ${selected.role}${isDirty ? ' · Có thay đổi chưa lưu' : ''}` : undefined}
          onClose={requestClose}
          footer={
            selected ? (
              <>
                <Button variant="outline" size="sm" onClick={requestClose}>
                  Đóng
                </Button>
                <Button
                  size="sm"
                  loading={busy}
                  disabled={!validProfile || busy || !isDirty}
                  onClick={() => void save('edit')}
                >
                  Lưu thay đổi
                </Button>
              </>
            ) : undefined
          }
        >
          {selected && (
            <div className="management-form">
              {pendingSwitch && (
                <div className="ws-dirty-guard" role="alert">
                  <span>Bạn có thay đổi chưa lưu cho tài khoản <strong>{selected.username}</strong>.</span>
                  <div className="management-actions">
                    <Button size="sm" variant="danger" onClick={confirmDiscard}>
                      Bỏ thay đổi
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setPendingSwitch(null)}>
                      Tiếp tục sửa
                    </Button>
                  </div>
                </div>
              )}

              <dl className="ws-kv">
                <KvItem label="Tài khoản" value={selected.username} />
                <KvItem label="Vai trò" value={selected.role} />
                <KvItem label="ID" value={<code className="ws-mono">{selected.id}</code>} />
                <KvItem label="Ngày tạo" value={date(selected.createdAt)} />
              </dl>

              <div className="ws-section-divider">
                <h3>Chỉnh sửa thông tin được phép</h3>
                <Input
                  label="Họ tên"
                  required
                  value={name}
                  maxLength={100}
                  error={name.trim().length === 0 ? 'Họ tên không được để trống.' : undefined}
                  onChange={(e) => {
                    setName(e.target.value)
                    if (saveError) setSaveError('')
                  }}
                />
                <Input
                  label="Số điện thoại"
                  value={phone}
                  maxLength={25}
                  error={phone.length > 20 ? 'Số điện thoại tối đa 20 ký tự.' : undefined}
                  onChange={(e) => {
                    setPhone(e.target.value)
                    if (saveError) setSaveError('')
                  }}
                />
                <Input
                  label="Biển số xe (ngăn cách bằng dấu phẩy)"
                  value={platesText}
                  maxLength={400}
                  placeholder="VD: 30A-256.34, 29B-678.90"
                  error={
                    invalidPlates
                      ? 'Mỗi biển số xe phải đúng định dạng ví dụ: 30A-256.34'
                      : undefined
                  }
                  onChange={(e) => {
                    setPlatesText(e.target.value)
                    if (saveError) setSaveError('')
                  }}
                />
                <Select
                  label="Trạng thái tài khoản"
                  value={editStatus}
                  onChange={(e) => {
                    setEditStatus(e.target.value as 'ACTIVE' | 'DISABLED')
                    if (saveError) setSaveError('')
                  }}
                  options={[
                    { value: 'ACTIVE', label: 'Hoạt động' },
                    { value: 'DISABLED', label: 'Vô hiệu hóa' }
                  ]}
                />
                {saveError && (
                  <div role="alert" className="ds-banner" data-tone="danger">
                    <span>{saveError}</span>
                  </div>
                )}
              </div>
            </div>
          )}
        </DetailPane>
      </div>

      {creating && (
        <Modal
          open
          title="Thêm người dùng"
          onClose={() => {
            setCreating(false)
            setPassword('')
            setSaveError('')
          }}
          footer={
            <>
              <Button variant="outline" onClick={() => setCreating(false)}>
                Hủy
              </Button>
              <Button
                loading={busy}
                disabled={!validProfile || !validUsername || !validPassword || busy}
                onClick={() => void save('create')}
              >
                Tạo tài khoản
              </Button>
            </>
          }
        >
          <div className="management-form">
            <Input
              label="Tên đăng nhập"
              required
              value={username}
              error={
                username && !validUsername
                  ? 'Dùng 3–50 ký tự gồm chữ, số, dấu chấm, gạch dưới hoặc gạch ngang.'
                  : undefined
              }
              hint="3–50 ký tự: chữ, số, dấu chấm, gạch dưới hoặc gạch ngang."
              onChange={(e) => setUsername(e.target.value)}
            />
            <Input
              label="Mật khẩu ban đầu"
              type="password"
              required
              value={password}
              error={password && !validPassword ? 'Mật khẩu phải dài 10–72 byte UTF-8.' : undefined}
              hint="10–72 byte UTF-8."
              onChange={(e) => setPassword(e.target.value)}
            />
            <Input
              label="Họ tên"
              required
              value={name}
              error={name && name.trim().length === 0 ? 'Nhập họ và tên.' : undefined}
              onChange={(e) => setName(e.target.value)}
            />
            <Input
              label="Số điện thoại"
              value={phone}
              error={phone.length > 20 ? 'Số điện thoại tối đa 20 ký tự.' : undefined}
              onChange={(e) => setPhone(e.target.value)}
            />
            <Input
              label="Biển số xe (tuỳ chọn, ngăn cách bằng dấu phẩy)"
              value={platesText}
              placeholder="VD: 30A-256.34, 29B-678.90"
              error={
                invalidPlates ? 'Mỗi biển số xe phải đúng định dạng ví dụ: 30A-256.34' : undefined
              }
              onChange={(e) => setPlatesText(e.target.value)}
            />
            {saveError && (
              <div role="alert" className="ds-banner" data-tone="danger">
                <span>{saveError}</span>
              </div>
            )}
          </div>
        </Modal>
      )}
      {feedback.toast}
    </div>
  )
}
