import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  Box,
  CalendarCheck,
  Grid2X2,
  List,
  Navigation,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Volume2,
  VolumeX
} from 'lucide-react'
import { Link, useOutletContext, useSearchParams } from 'react-router'
import type { BackendData } from '../../../../shared/apiContracts'
import { ApiRequestError, managementRead, managementWrite } from '../../api/services'
import { deriveMonitoringState } from '../../api/pollingPolicy'
import { useParkingOccupancy } from '../../api/useParkingOccupancy'
import { useAuth } from '../../auth/authStore'
import { useMonitoringStore } from '../../stores/monitoringStore'
import {
  computeEntryGuidance,
  computeExitGuidance,
  formatElapsedDuration,
  isKnownSlotId,
  resolveGuidanceSlot,
  type RouteResult
} from '../../utils/parkingNavigation'
import {
  formatPlateForSpeech,
  readVoiceEnabled,
  speakVietnamese,
  stopVoice,
  writeVoiceEnabled
} from '../../utils/voiceGuide'
import { Button, LoadingSpinner } from '../../components/ui/Controls'
import { Badge, Card, EmptyState, ErrorState } from '../../components/ui/Display'
import { DataTable } from '../../components/ui/DataTable'
import { PageHeader } from '../../components/ui/Extras'
import { LiveStatusBadge, StaleDataWarning } from '../../components/MonitoringStatus'
import type { LayoutContext } from '../../layout/layoutPreferences'
import { canAccessRoute, routes } from '../../routes/routeConfig'
import { occupancyMetrics, occupancySnapshot } from '../dashboardMetrics'
import { ParkingMap, SlotStatus, type Slot } from './ParkingMap'
import '../../styles/parking.css'

const ParkingDigitalTwin3D = lazy(() => import('./ParkingDigitalTwin3D'))

type SessionRow = BackendData['parkingSessions']['items'][number]
type SessionPage = BackendData['parkingSessions']

const timestamp = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'medium' })
const percent = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 })

function time(value: string | number | null): string {
  return value === null ? 'Chưa ghi nhận' : timestamp.format(new Date(value))
}

function slotMutationErrorMessage(error: unknown): string {
  if (error instanceof ApiRequestError) {
    if (error.details.kind === 'forbidden') return 'Chỉ quản trị viên mới được thêm hoặc xóa ô đỗ.'
    switch (error.details.code) {
      case 'MAX_SLOTS_REACHED':
        return 'Đã đạt giới hạn tối đa 24 vị trí đỗ.'
      case 'SLOT_CODE_EXISTS':
        return 'Mã vị trí đỗ đã tồn tại.'
      case 'MIN_SLOT_REQUIRED':
        return 'Phải giữ lại ít nhất 1 vị trí đỗ.'
      case 'SLOT_HAS_HISTORY':
        return 'Không thể xóa vì ô đỗ đã có lịch sử đặt chỗ hoặc phiên gửi xe.'
      default:
        break
    }
  }
  return 'Không thể cập nhật vị trí đỗ. Vui lòng thử lại.'
}

function SlotDetails({
  slot,
  slotIds,
  canBook,
  canManageSlots,
  totalSlots,
  slotBusy,
  confirmDelete,
  onAskDelete,
  onCancelDelete,
  onConfirmDelete,
  onGuideSlot
}: {
  slot?: Slot
  slotIds: string[]
  canBook: boolean
  canManageSlots: boolean
  totalSlots: number
  slotBusy: boolean
  confirmDelete: boolean
  onAskDelete: () => void
  onCancelDelete: () => void
  onConfirmDelete: (slotId: string) => void
  onGuideSlot: (slotId: string) => void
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
          {slot.state === 'FREE' && isKnownSlotId(slot.slotId, slotIds) && (
            <Button
              variant="secondary"
              size="sm"
              icon={<Navigation size={14} />}
              onClick={() => onGuideSlot(slot.slotId)}
            >
              Chỉ đường tới {slot.slotId}
            </Button>
          )}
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
          {canManageSlots && (
            <div className="ws-section-divider">
              {confirmDelete ? (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                  <span className="parking-meta">
                    Xóa vĩnh viễn ô <strong>{slot.slotId}</strong>?
                  </span>
                  <Button
                    variant="danger"
                    size="sm"
                    loading={slotBusy}
                    onClick={() => onConfirmDelete(slot.slotId)}
                  >
                    Xác nhận xóa
                  </Button>
                  <Button variant="ghost" size="sm" disabled={slotBusy} onClick={onCancelDelete}>
                    Hủy
                  </Button>
                </div>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  icon={<Trash2 size={14} />}
                  disabled={slotBusy || totalSlots <= 1}
                  onClick={onAskDelete}
                >
                  Xóa vị trí {slot.slotId}
                </Button>
              )}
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
  const queryClient = useQueryClient()
  const account = session.status === 'authenticated' ? session.user.id : undefined
  const role = session.status === 'authenticated' ? session.user.role : null
  const isAdmin = role === 'ADMIN'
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
  const [view, setView] = useState<'map' | '3d' | 'list'>('map')
  const [search, setSearch] = useState(paramSlot ?? '')
  const [selection, setSelection] = useState<string | null>(paramSlot)
  const [manualGuideSlot, setManualGuideSlot] = useState<string | null>(null)
  const [slotBusy, setSlotBusy] = useState(false)
  const [confirmDeleteSlot, setConfirmDeleteSlot] = useState<string | null>(null)
  const [slotNotice, setSlotNotice] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)

  // Find parked vehicle state (100% real OPEN sessions from backend)
  const [finderQuery, setFinderQuery] = useState('')
  const [finderBusy, setFinderBusy] = useState(false)
  const [finderError, setFinderError] = useState<string | null>(null)
  const [finderResults, setFinderResults] = useState<SessionRow[] | null>(null)
  const [foundVehicle, setFoundVehicle] = useState<SessionRow | null>(null)

  // Vietnamese Voice Guidance (opt-in, persisted in localStorage)
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(() => readVoiceEnabled())
  const lastAnnouncedRef = useRef<string | null>(null)
  const hasSeededSlotRef = useRef(false)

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
  const slots = useMemo(() => (metrics && data ? data.slots : []), [metrics, data])
  const slotIds = useMemo(() => slots.map((s) => s.slotId), [slots])
  const selected = slots.find((slot) => slot.slotId === selection)
  const searchTrimmed = search.trim().toLocaleLowerCase()
  const matching = slots.filter(
    (slot) =>
      slot.slotId.toLocaleLowerCase().includes(searchTrimmed) &&
      (!filter || slot.state === filter)
  )

  const guidedSuggestedSlot =
    !query.isError && data ? resolveGuidanceSlot(data) : null

  const activeRoute: RouteResult | null = foundVehicle?.slotCode
    ? computeExitGuidance(foundVehicle.slotCode, slotIds)
    : manualGuideSlot && slots.some((s) => s.slotId === manualGuideSlot && s.state === 'FREE')
      ? computeEntryGuidance(manualGuideSlot, slotIds)
      : computeEntryGuidance(guidedSuggestedSlot, slotIds)

  const highlightedId =
    foundVehicle?.slotCode ??
    (searchTrimmed && matching.length === 1 ? matching[0].slotId : selected?.slotId ?? null)

  // Announce suggested slot changes only after initial snapshot (no startup spam)
  useEffect(() => {
    if (!data || query.isError) return
    if (!hasSeededSlotRef.current) {
      hasSeededSlotRef.current = true
      lastAnnouncedRef.current = guidedSuggestedSlot ?? 'NONE'
      return
    }
    const nextKey = guidedSuggestedSlot ?? (data.freeCount === 0 && !data.unknownCount ? 'FULL' : 'NONE')
    if (nextKey === lastAnnouncedRef.current) return
    lastAnnouncedRef.current = nextKey
    if (!voiceEnabled) return
    if (guidedSuggestedSlot) {
      const route = computeEntryGuidance(guidedSuggestedSlot, slotIds)
      const dist = route ? `, khoảng ${route.distanceMeters} mét` : ''
      speakVietnamese(`Gợi ý chỗ đỗ tại ô ${guidedSuggestedSlot}${dist}.`, {
        dedupeKey: `suggest:${guidedSuggestedSlot}`
      })
    } else if (nextKey === 'FULL') {
      speakVietnamese('Bãi xe hiện đã đầy.', { dedupeKey: 'lot:full', cooldownMs: 15_000 })
    }
  }, [data, query.isError, guidedSuggestedSlot, slotIds, voiceEnabled])

  const toggleVoice = (): void => {
    const next = !voiceEnabled
    setVoiceEnabled(next)
    writeVoiceEnabled(next)
    if (next) {
      speakVietnamese('Đã bật hướng dẫn bằng giọng nói tiếng Việt.')
    } else {
      stopVoice()
    }
  }

  const readActiveGuidance = (): void => {
    if (foundVehicle) {
      const plateText = foundVehicle.entryPlate
        ? `biển số ${formatPlateForSpeech(foundVehicle.entryPlate)}`
        : `thẻ ${foundVehicle.cardUid}`
      if (foundVehicle.slotCode) {
        const exitRoute = computeExitGuidance(foundVehicle.slotCode, slotIds)
        const dist = exitRoute ? ` Lộ trình ra cổng khoảng ${exitRoute.distanceMeters} mét.` : ''
        speakVietnamese(`Xe ${plateText} đang đỗ tại ô ${foundVehicle.slotCode}.${dist}`, {
          interrupt: true
        })
      } else {
        speakVietnamese(`Xe ${plateText} đang ở trong bãi, chưa cố định vị trí ô đỗ.`, {
          interrupt: true
        })
      }
      return
    }
    if (activeRoute) {
      speakVietnamese(activeRoute.instructions.join(' '), { interrupt: true })
    }
  }

  const runFinder = async (event?: React.FormEvent): Promise<void> => {
    event?.preventDefault()
    const term = finderQuery.trim()
    if (!term || finderBusy) return
    setFinderBusy(true)
    setFinderError(null)
    try {
      const page = await managementRead<SessionPage>('sessions', {
        status: 'OPEN',
        search: term,
        size: 10
      })
      setFinderResults(page.items)
      const first = page.items[0] ?? null
      setFoundVehicle(first)
      setManualGuideSlot(null)
      if (first?.slotCode && isKnownSlotId(first.slotCode, slotIds)) {
        setSelection(first.slotCode)
        setView('map')
      }
      if (voiceEnabled) {
        if (!first) {
          speakVietnamese('Không tìm thấy xe đang gửi khớp thông tin.')
        } else {
          const plateText = first.entryPlate
            ? `biển số ${formatPlateForSpeech(first.entryPlate)}`
            : `thẻ ${first.cardUid}`
          speakVietnamese(
            first.slotCode
              ? `Tìm thấy xe ${plateText} tại ô ${first.slotCode}.`
              : `Tìm thấy xe ${plateText} đang trong bãi, chưa cố định ô đỗ.`
          )
        }
      }
    } catch (error) {
      setFinderError(
        error instanceof ApiRequestError && error.details.kind === 'forbidden'
          ? 'Bạn không có quyền tra cứu phiên này.'
          : 'Không tra cứu được xe đang gửi. Kiểm tra kết nối máy chủ.'
      )
      setFinderResults(null)
      setFoundVehicle(null)
    } finally {
      setFinderBusy(false)
    }
  }

  const clearFinder = (): void => {
    setFinderQuery('')
    setFinderError(null)
    setFinderResults(null)
    setFoundVehicle(null)
  }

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

  const select = (id: string): void => {
    setSelection(id)
    setFoundVehicle(null)
    setConfirmDeleteSlot(null)
  }

  const handleAddSlot = async (): Promise<void> => {
    if (!isAdmin || slotBusy) return
    setSlotBusy(true)
    setSlotNotice(null)
    setConfirmDeleteSlot(null)
    try {
      const updated = await managementWrite<BackendData['occupancy']>('createParkingSlot', {})
      queryClient.setQueryData(['api', origin, 'occupancy', account], updated)
      const newest = updated.slots.find((s) => !slotIds.includes(s.slotId))
      if (newest) setSelection(newest.slotId)
      setSlotNotice({
        kind: 'ok',
        text: newest
          ? `Đã thêm vị trí đỗ ${newest.slotId} (tổng ${updated.capacity} ô).`
          : `Đã thêm vị trí đỗ mới (tổng ${updated.capacity} ô).`
      })
    } catch (error) {
      setSlotNotice({ kind: 'error', text: slotMutationErrorMessage(error) })
    } finally {
      setSlotBusy(false)
    }
  }

  const handleDeleteSlot = async (code: string): Promise<void> => {
    if (!isAdmin || slotBusy) return
    setSlotBusy(true)
    setSlotNotice(null)
    try {
      const updated = await managementWrite<BackendData['occupancy']>('deleteParkingSlot', { code })
      queryClient.setQueryData(['api', origin, 'occupancy', account], updated)
      setConfirmDeleteSlot(null)
      if (selection === code) setSelection(null)
      if (manualGuideSlot === code) setManualGuideSlot(null)
      setSlotNotice({
        kind: 'ok',
        text: `Đã xóa vị trí đỗ ${code} (còn ${updated.capacity} ô).`
      })
    } catch (error) {
      setSlotNotice({ kind: 'error', text: slotMutationErrorMessage(error) })
    } finally {
      setSlotBusy(false)
    }
  }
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
        description="Tìm xe đã gửi, điều hướng Dijkstra đến ô trống gợi ý và giám sát trạng thái cảm biến."
        actions={
          <div className="ws-header-actions">
            <LiveStatusBadge state={monitoringState} intervalMs={parkingIntervalMs} />
            <Button
              variant={voiceEnabled ? 'secondary' : 'outline'}
              size="sm"
              icon={voiceEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
              aria-pressed={voiceEnabled}
              onClick={toggleVoice}
            >
              {voiceEnabled ? 'Giọng nói: Bật' : 'Giọng nói: Tắt'}
            </Button>
            {(activeRoute || foundVehicle) && (
              <Button
                variant="outline"
                size="sm"
                icon={<Volume2 size={15} />}
                onClick={readActiveGuidance}
              >
                Đọc chỉ dẫn
              </Button>
            )}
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
            {isAdmin && (
              <Button
                variant="primary"
                size="sm"
                icon={<Plus size={15} />}
                loading={slotBusy}
                disabled={!origin || (metrics?.total ?? 0) >= 24}
                onClick={() => void handleAddSlot()}
              >
                Thêm ô đỗ
              </Button>
            )}
          </div>
        }
      />

      {slotNotice && (
        <p
          className={slotNotice.kind === 'error' ? 'parking-finder-error' : 'dashboard-suggestion'}
          role="status"
          style={{ margin: 0 }}
        >
          {slotNotice.text}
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

          {/* Find Parked Vehicle Card */}
          <Card title="Tìm xe đã gửi" description="Tra cứu phiên đang mở (OPEN) theo biển số hoặc mã UID thẻ RFID.">
            <form className="parking-finder-form" onSubmit={(e) => void runFinder(e)}>
              <input
                type="search"
                value={finderQuery}
                onChange={(e) => setFinderQuery(e.target.value)}
                placeholder="Nhập biển số (VD: 30F71578) hoặc UID thẻ (VD: 01020304)…"
                aria-label="Biển số hoặc UID thẻ cần tìm"
              />
              <Button
                type="submit"
                size="sm"
                icon={<Search size={14} />}
                loading={finderBusy}
                disabled={!finderQuery.trim()}
              >
                Tìm xe
              </Button>
              {(finderQuery || finderResults !== null) && (
                <Button type="button" variant="ghost" size="sm" onClick={clearFinder}>
                  Xóa
                </Button>
              )}
            </form>
            {finderError && <p className="parking-finder-error" role="alert">{finderError}</p>}
            {finderResults !== null && (
              <div className="parking-finder-results" role="status">
                {finderResults.length === 0 ? (
                  <p className="parking-meta">Không tìm thấy xe đang gửi trong bãi khớp từ khóa.</p>
                ) : (
                  <ul>
                    {finderResults.map((row) => (
                      <li
                        key={row.id}
                        className={`parking-finder-item${foundVehicle?.id === row.id ? ' is-active' : ''}`}
                      >
                        <div>
                          <strong className="ws-mono">
                            {row.entryPlate ?? 'Chưa ghi nhận biển số'}
                          </strong>
                          {' · '}
                          <span className="ws-mono">{row.cardUid}</span>
                          {' · '}
                          <span>{row.ownerName}</span>
                          <div className="parking-meta">
                            Vào lúc {time(row.entryAt)} · Đã gửi {formatElapsedDuration(row.entryAt)} ·{' '}
                            {row.slotCode
                              ? `Vị trí cố định: ${row.slotCode}`
                              : 'Đang đỗ trong bãi (chưa cố định ô)'}
                          </div>
                        </div>
                        <div className="parking-finder-actions">
                          {row.slotCode ? (
                            <Badge tone="success">Ô {row.slotCode}</Badge>
                          ) : (
                            <Badge tone="neutral">Gửi tự do</Badge>
                          )}
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setFoundVehicle(row)
                              if (row.slotCode) {
                                setSelection(row.slotCode)
                                setView('map')
                              }
                            }}
                          >
                            Xem trên bản đồ
                          </Button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </Card>

          {/* Compact Filter Pill Bar */}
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

          {guidedSuggestedSlot && (
            <p className="dashboard-suggestion" role="status">
              Gợi ý đỗ xe tại <strong>{guidedSuggestedSlot}</strong> · Chưa giữ chỗ
              {manualGuideSlot && (
                <>
                  {' '}
                  ·{' '}
                  <button
                    type="button"
                    className="parking-inline-link"
                    onClick={() => setManualGuideSlot(null)}
                  >
                    Quay về gợi ý tự động
                  </button>
                </>
              )}
            </p>
          )}

          {slots.length === 0 ? (
            <Card>
              <EmptyState title="Bãi chưa có vị trí đỗ" />
            </Card>
          ) : (
            <div className="parking-workspace">
              <Card
                title={view === 'map' ? 'Sơ đồ vị trí & điều hướng' : 'Danh sách vị trí'}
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
                      variant={view === '3d' ? 'secondary' : 'ghost'}
                      icon={<Box size={15} />}
                      aria-pressed={view === '3d'}
                      onClick={() => setView('3d')}
                    >
                      3D Digital Twin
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
                    route={activeRoute}
                    onSelect={select}
                  />
                ) : view === '3d' ? (
                  <Suspense fallback={<LoadingSpinner label="Đang khởi tạo mô hình 3D" />}>
                    <ParkingDigitalTwin3D
                      slots={slots}
                      selectedId={selected?.slotId ?? null}
                      route={activeRoute}
                      stale={Boolean(data.stale || query.isError)}
                      onSelect={select}
                    />
                  </Suspense>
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
              <SlotDetails
                slot={selected}
                slotIds={slotIds}
                canBook={canBook}
                canManageSlots={isAdmin}
                totalSlots={slots.length}
                slotBusy={slotBusy}
                confirmDelete={Boolean(selected && confirmDeleteSlot === selected.slotId)}
                onAskDelete={() => selected && setConfirmDeleteSlot(selected.slotId)}
                onCancelDelete={() => setConfirmDeleteSlot(null)}
                onConfirmDelete={(code) => void handleDeleteSlot(code)}
                onGuideSlot={(slotId) => {
                  setFoundVehicle(null)
                  setManualGuideSlot(slotId)
                  setView('map')
                  if (voiceEnabled) {
                    const route = computeEntryGuidance(slotId, slotIds)
                    if (route) speakVietnamese(route.instructions.join(' '), { interrupt: true })
                  }
                }}
              />
            </div>
          )}
        </>
      )}
    </div>
  )
}
