import { useRef, useState, type FormEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarCheck, RefreshCw } from 'lucide-react'
import {
  ApiRequestError,
  managementRead,
  managementWrite,
  unconfirmedWriteMessage
} from '../api/services'
import { useAuth } from '../auth/authStore'
import { Button, Input, Select } from '../components/ui/Controls'
import { Badge, Card, EmptyState, type Tone } from '../components/ui/Display'
import { DataTable } from '../components/ui/DataTable'
import { PageHeader, Toast } from '../components/ui/Extras'
import { useMonitoringStore } from '../stores/monitoringStore'
import '../styles/management.css'

type SlotAvailability = {
  id: string
  code: string
  available: boolean
}

type BookingStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'CANCELLED'
  | 'EXPIRED'
  | 'CHECKED_IN'
  | 'COMPLETED'

type Booking = {
  id: string
  ownerId?: string
  slotId?: string
  vehicleType?: string
  startAt: string
  endAt: string
  expiresAt?: string | null
  status: BookingStatus
}

const statusLabels: Record<BookingStatus, string> = {
  PENDING: 'Chờ xác nhận',
  CONFIRMED: 'Đã xác nhận',
  CHECKED_IN: 'Đã qua cổng vào',
  COMPLETED: 'Đã đóng phiên',
  CANCELLED: 'Đã hủy',
  EXPIRED: 'Hết hạn'
}

const statusTones: Record<BookingStatus, Tone> = {
  PENDING: 'warning',
  CONFIRMED: 'info',
  CHECKED_IN: 'success',
  COMPLETED: 'neutral',
  CANCELLED: 'danger',
  EXPIRED: 'neutral'
}

const vehicleLabels: Record<string, string> = {
  CAR: 'Ô tô',
  MOTORCYCLE: 'Xe máy'
}

function formatDate(value: string | null | undefined): string {
  if (!value) return '—'
  return new Intl.DateTimeFormat('vi-VN', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'Asia/Ho_Chi_Minh'
  }).format(new Date(value))
}

function toLocalInputValue(offsetMinutes: number): string {
  const date = new Date(Date.now() + offsetMinutes * 60_000)
  const pad = (n: number): string => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function toIsoString(localValue: string): string {
  const parsed = new Date(localValue)
  return Number.isNaN(parsed.getTime()) ? '' : parsed.toISOString()
}

function describeBookingError(error: unknown, fallback: string): string {
  const unconfirmed = unconfirmedWriteMessage(error)
  if (unconfirmed) return unconfirmed
  if (error instanceof ApiRequestError) {
    if (error.details.kind === 'conflict') {
      return 'Khung giờ hoặc vị trí này đã có đặt chỗ trùng lịch. Dữ liệu đã nhập được giữ lại để bạn chọn lại.'
    }
    if (error.details.kind === 'invalid-request') {
      return 'Dữ liệu chưa hợp lệ. Thời gian bắt đầu phải ở tương lai và trước thời gian kết thúc.'
    }
    if (error.details.kind === 'forbidden') {
      return 'Bạn không có quyền thực hiện thao tác trên đặt chỗ này.'
    }
    if (error.details.kind === 'not-found') {
      return 'Không tìm thấy vị trí hoặc đặt chỗ tương ứng.'
    }
  }
  return fallback
}

export function BookingsPage(): React.JSX.Element {
  const { session } = useAuth()
  const client = useQueryClient()
  const autoRefresh = useMonitoringStore((state) => state.autoRefresh)
  const account = session.status === 'authenticated' ? session.user.id : null

  const [startInput, setStartInput] = useState<string>(() => toLocalInputValue(15))
  const [endInput, setEndInput] = useState<string>(() => toLocalInputValue(75))
  const [checkedWindow, setCheckedWindow] = useState<{ startAt: string; endAt: string } | null>(
    null
  )
  const [dirtyWindow, setDirtyWindow] = useState(false)
  const [slots, setSlots] = useState<SlotAvailability[]>([])
  const [selectedSlotId, setSelectedSlotId] = useState<string>('')
  const [vehicleType, setVehicleType] = useState<'CAR' | 'MOTORCYCLE'>('CAR')
  const [checking, setChecking] = useState<boolean>(false)
  const [submitting, setSubmitting] = useState<boolean>(false)
  const [actionId, setActionId] = useState<string | null>(null)
  const [page, setPage] = useState<number>(0)
  const [errorBanner, setErrorBanner] = useState<string>('')
  const [toastMessage, setToastMessage] = useState<string>('')
  const requestKeyRef = useRef<string>('')

  const myBookings = useQuery({
    queryKey: ['management', 'myBookings', account, page],
    enabled: Boolean(account),
    refetchInterval: autoRefresh ? 15000 : false,
    queryFn: ({ signal }) =>
      managementRead<{ items: Booking[] }>('myBookings', { page, size: 20 }, signal)
  })

  const availableSlots = slots.filter((slot) => slot.available)
  const chosenSlot = slots.find((slot) => slot.id === selectedSlotId)

  const invalidateWindow = (): void => {
    if (checkedWindow || slots.length > 0) {
      setCheckedWindow(null)
      setSlots([])
      setSelectedSlotId('')
      setDirtyWindow(true)
      requestKeyRef.current = ''
    }
  }

  const handleCheckAvailability = async (event: FormEvent): Promise<void> => {
    event.preventDefault()
    if (checking) return
    setErrorBanner('')
    setDirtyWindow(false)
    setCheckedWindow(null)
    const startAt = toIsoString(startInput)
    const endAt = toIsoString(endInput)
    if (!startAt || !endAt || Date.parse(endAt) <= Date.parse(startAt)) {
      setErrorBanner('Thời gian kết thúc phải sau thời gian bắt đầu.')
      return
    }
    if (Date.parse(startAt) <= Date.now()) {
      setErrorBanner('Thời gian bắt đầu phải lớn hơn thời điểm hiện tại.')
      return
    }

    setChecking(true)
    try {
      const next = await managementRead<SlotAvailability[]>('bookingAvailability', {
        lot: 'MAIN',
        startAt,
        endAt
      })
      setSlots(next)
      setCheckedWindow({ startAt, endAt })
      const firstOpen = next.find((slot) => slot.available)
      setSelectedSlotId(firstOpen ? firstOpen.id : '')
      requestKeyRef.current = ''
    } catch (error) {
      setErrorBanner(
        describeBookingError(error, 'Không kiểm tra được chỗ trống. Kiểm tra lại khung giờ hoặc kết nối.')
      )
    } finally {
      setChecking(false)
    }
  }

  const handleCreateBooking = async (): Promise<void> => {
    if (submitting || !checkedWindow || !selectedSlotId) return
    setErrorBanner('')
    setSubmitting(true)
    requestKeyRef.current ||= crypto.randomUUID()
    try {
      await managementWrite<Booking>('createBooking', {
        slotId: selectedSlotId,
        vehicleType,
        startAt: checkedWindow.startAt,
        endAt: checkedWindow.endAt,
        requestKey: requestKeyRef.current
      })
      requestKeyRef.current = ''
      setCheckedWindow(null)
      setSlots([])
      setSelectedSlotId('')
      setDirtyWindow(false)
      setPage(0)
      setToastMessage('Đã gửi yêu cầu giữ chỗ (PENDING). Hãy bấm Xác nhận trước khi hết hạn.')
      await Promise.all([
        client.invalidateQueries({ queryKey: ['management', 'myBookings'] }),
        client.invalidateQueries({ queryKey: ['management', 'bookings'] })
      ])
    } catch (error) {
      setErrorBanner(
        describeBookingError(error, 'Không tạo được đặt chỗ mới. Kiểm tra lại trạng thái chỗ trống.')
      )
    } finally {
      setSubmitting(false)
    }
  }

  const handleTransition = async (
    id: string,
    action: 'confirmBooking' | 'cancelBooking'
  ): Promise<void> => {
    if (actionId) return
    setErrorBanner('')
    setActionId(id)
    try {
      const updated = await managementWrite<Booking>(action, { id })
      setToastMessage(
        action === 'confirmBooking'
          ? `Đã xác nhận đặt chỗ (${statusLabels[updated.status] ?? updated.status}).`
          : `Đã hủy đặt chỗ (${statusLabels[updated.status] ?? updated.status}).`
      )
      await Promise.all([
        client.invalidateQueries({ queryKey: ['management', 'myBookings'] }),
        client.invalidateQueries({ queryKey: ['management', 'bookings'] })
      ])
    } catch (error) {
      setErrorBanner(
        describeBookingError(
          error,
          action === 'confirmBooking'
            ? 'Không xác nhận được đặt chỗ (có thể đã hết hạn hoặc đã đổi trạng thái).'
            : 'Không hủy được đặt chỗ này.'
        )
      )
    } finally {
      setActionId(null)
    }
  }

  return (
    <div className="shell-page ws-page-compact">
      <PageHeader
        title="Đặt chỗ đỗ xe"
        description="Chọn khung giờ → kiểm tra chỗ trống → chọn vị trí → xem lại và gửi yêu cầu."
        actions={
          <Button
            variant="outline"
            size="sm"
            icon={<RefreshCw size={15} />}
            loading={myBookings.isFetching}
            onClick={() => void myBookings.refetch()}
          >
            Làm mới
          </Button>
        }
      />

      {errorBanner && (
        <div role="alert" className="ds-banner" data-tone="danger">
          <span>{errorBanner}</span>
        </div>
      )}

      <div className="ws-booking-grid">
        {/* LEFT: Seamless Booking Form -> Slot Picker -> Review Summary */}
        <Card
          title="Tạo yêu cầu đặt chỗ"
          description="Bãi MAIN · Giờ địa phương thiết bị."
        >
          <form onSubmit={(event) => void handleCheckAvailability(event)} className="management-form">
            <div className="ws-booking-dates">
              <Input
                label="Bắt đầu"
                type="datetime-local"
                value={startInput}
                onChange={(event) => {
                  setStartInput(event.target.value)
                  invalidateWindow()
                }}
                required
              />
              <Input
                label="Kết thúc"
                type="datetime-local"
                value={endInput}
                onChange={(event) => {
                  setEndInput(event.target.value)
                  invalidateWindow()
                }}
                required
              />
            </div>
            <div className="ws-toolbar" style={{ alignItems: 'end' }}>
              <Select
                label="Loại xe"
                value={vehicleType}
                onChange={(event) =>
                  setVehicleType(event.target.value === 'MOTORCYCLE' ? 'MOTORCYCLE' : 'CAR')
                }
                options={[
                  { value: 'CAR', label: 'Ô tô' },
                  { value: 'MOTORCYCLE', label: 'Xe máy' }
                ]}
              />
              <Button type="submit" loading={checking} icon={<CalendarCheck size={15} />}>
                Kiểm tra chỗ trống
              </Button>
            </div>
          </form>

          {dirtyWindow && !checkedWindow && (
            <div role="status" className="ds-banner" data-tone="warning" style={{ marginTop: 12 }}>
              <span>Khung giờ đã thay đổi — kết quả cũ đã bị hủy. Vui lòng kiểm tra lại chỗ trống.</span>
            </div>
          )}

          {checkedWindow && (
            <div className="ws-section-divider" style={{ marginTop: 14 }}>
              <h3>
                Chọn vị trí ({availableSlots.length}/{slots.length} vị trí trống)
              </h3>
              {availableSlots.length === 0 ? (
                <p role="status" className="ds-hint">
                  Không còn vị trí trống trong khung giờ đã chọn. Dữ liệu đã nhập được giữ để bạn đổi khung giờ.
                </p>
              ) : (
                <>
                  <div className="ws-slot-grid" role="group" aria-label="Danh sách vị trí theo khung giờ">
                    {slots.map((slot) => (
                      <button
                        key={slot.id}
                        type="button"
                        className="ws-slot-pick"
                        disabled={!slot.available}
                        aria-pressed={selectedSlotId === slot.id}
                        onClick={() => setSelectedSlotId(slot.id)}
                      >
                        <strong>{slot.code}</strong>
                        <Badge tone={slot.available ? 'success' : 'neutral'}>
                          {slot.available ? 'Trống' : 'Đã có lịch'}
                        </Badge>
                      </button>
                    ))}
                  </div>

                  {chosenSlot && (
                    <div className="ws-booking-review">
                      <dl className="ws-kv">
                        <dt>Bãi đỗ</dt>
                        <dd>MAIN</dd>
                        <dt>Vị trí chọn</dt>
                        <dd>
                          <strong>{chosenSlot.code}</strong>
                        </dd>
                        <dt>Loại xe</dt>
                        <dd>{vehicleLabels[vehicleType]}</dd>
                        <dt>Khung giờ</dt>
                        <dd>
                          {formatDate(checkedWindow.startAt)} – {formatDate(checkedWindow.endAt)}
                        </dd>
                      </dl>
                      <p className="ds-hint">
                        Gửi yêu cầu tạo trạng thái giữ chỗ tạm thời (<strong>Chờ xác nhận</strong>); cần bấm{' '}
                        <strong>Xác nhận</strong> ở mục Đặt chỗ của tôi trước khi hết hạn.
                      </p>
                      <div className="management-actions">
                        <Button
                          loading={submitting}
                          disabled={!selectedSlotId}
                          onClick={() => void handleCreateBooking()}
                        >
                          Gửi yêu cầu giữ chỗ
                        </Button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </Card>

        {/* RIGHT: Personal Bookings List */}
        <Card
          title="Đặt chỗ của tôi"
          description="Xác nhận giữ chỗ trước khi hết hạn hoặc hủy khi đổi kế hoạch."
        >
          <DataTable
            caption="Đặt chỗ của tôi"
            state={
              myBookings.isPending
                ? { kind: 'loading' }
                : myBookings.isError
                  ? {
                      kind: 'error',
                      message: 'Không tải được danh sách đặt chỗ. Kiểm tra kết nối Backend.',
                      retry: () => void myBookings.refetch()
                    }
                  : { kind: 'ready' }
            }
            rows={myBookings.data?.items ?? []}
            rowKey={(item) => item.id}
            empty={<EmptyState title="Bạn chưa có lượt đặt chỗ nào." />}
            columns={[
              {
                id: 'window',
                header: 'Khung giờ',
                cell: (item) => (
                  <span>
                    {formatDate(item.startAt)} – {formatDate(item.endAt)}
                  </span>
                )
              },
              {
                id: 'vehicle',
                header: 'Xe',
                cell: (item) => (
                  <span style={{ whiteSpace: 'nowrap' }}>
                    {item.vehicleType ? (vehicleLabels[item.vehicleType] ?? item.vehicleType) : '—'}
                  </span>
                )
              },
              {
                id: 'status',
                header: 'Trạng thái',
                cell: (item) => (
                  <Badge tone={statusTones[item.status] ?? 'neutral'}>
                    {statusLabels[item.status] ?? item.status}
                  </Badge>
                )
              },
              {
                id: 'actions',
                header: 'Thao tác',
                cell: (item) => {
                  const busy = actionId === item.id
                  return (
                    <div className="management-actions">
                      {item.status === 'PENDING' && (
                        <Button
                          size="sm"
                          loading={busy}
                          disabled={Boolean(actionId)}
                          onClick={() => void handleTransition(item.id, 'confirmBooking')}
                        >
                          Xác nhận
                        </Button>
                      )}
                      {(item.status === 'PENDING' || item.status === 'CONFIRMED') && (
                        <Button
                          size="sm"
                          variant="outline"
                          loading={busy}
                          disabled={Boolean(actionId)}
                          onClick={() => void handleTransition(item.id, 'cancelBooking')}
                        >
                          Hủy
                        </Button>
                      )}
                      {item.status !== 'PENDING' && item.status !== 'CONFIRMED' && (
                        <span className="ds-hint">—</span>
                      )}
                    </div>
                  )
                }
              }
            ]}
          />
          {myBookings.data && (
            <div className="management-actions" style={{ marginTop: 10 }}>
              <Button
                variant="outline"
                size="sm"
                disabled={page === 0}
                onClick={() => setPage((current) => Math.max(0, current - 1))}
              >
                Trang trước
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={myBookings.data.items.length < 20}
                onClick={() => setPage((current) => current + 1)}
              >
                Trang sau
              </Button>
            </div>
          )}
        </Card>
      </div>

      <Toast message={toastMessage} onDismiss={() => setToastMessage('')} />
    </div>
  )
}
