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
import { Badge, Card, type Tone } from '../components/ui/Display'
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
      return 'Khung giờ hoặc vị trí này đã có đặt chỗ trùng lịch. Vui lòng kiểm tra lại chỗ trống.'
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

  const handleCheckAvailability = async (event: FormEvent): Promise<void> => {
    event.preventDefault()
    if (checking) return
    setErrorBanner('')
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

  const handleCreateBooking = async (event: FormEvent): Promise<void> => {
    event.preventDefault()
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
      setPage(0)
      setToastMessage('Đã giữ chỗ. Vui lòng bấm Xác nhận trước khi hết hạn giữ chỗ.')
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

  const handleTransition = async (id: string, action: 'confirmBooking' | 'cancelBooking'): Promise<void> => {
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
    <div className="shell-page">
      <PageHeader
        title="Đặt chỗ đỗ xe"
        description="Kiểm tra chỗ trống theo khung giờ và giữ chỗ trước khi đến bãi MAIN."
        actions={
          <Button
            variant="outline"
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

      <Card
        title="Kiểm tra chỗ trống & giữ chỗ"
        description="Bãi MAIN. Nhập khung giờ dự kiến theo giờ địa phương của thiết bị."
      >
        <form onSubmit={(event) => void handleCheckAvailability(event)} className="management-toolbar">
          <Input
            label="Bắt đầu"
            type="datetime-local"
            value={startInput}
            onChange={(event) => setStartInput(event.target.value)}
            required
          />
          <Input
            label="Kết thúc"
            type="datetime-local"
            value={endInput}
            onChange={(event) => setEndInput(event.target.value)}
            required
          />
          <Button type="submit" loading={checking} icon={<CalendarCheck size={15} />}>
            Kiểm tra chỗ trống
          </Button>
        </form>

        {checkedWindow && availableSlots.length === 0 && (
          <p role="status" className="ds-hint" style={{ marginTop: 12 }}>
            Không còn vị trí trống trong khung giờ đã chọn. Hãy chọn khung giờ khác.
          </p>
        )}

        {checkedWindow && availableSlots.length > 0 && (
          <form
            onSubmit={(event) => void handleCreateBooking(event)}
            className="management-toolbar"
            style={{ marginTop: 16, paddingTop: 16, borderTop: '1px solid var(--border)' }}
          >
            <Select
              label="Vị trí đỗ trống"
              value={selectedSlotId}
              onChange={(event) => setSelectedSlotId(event.target.value)}
              options={availableSlots.map((slot) => ({
                value: slot.id,
                label: `${slot.code} — Trống`
              }))}
              required
            />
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
            <Button type="submit" loading={submitting} disabled={!selectedSlotId}>
              Giữ chỗ ({availableSlots.length}/{slots.length} vị trí trống)
            </Button>
          </form>
        )}
      </Card>

      <Card
        title="Đặt chỗ của tôi"
        description="Theo dõi trạng thái giữ chỗ, xác nhận trước khi hết hạn và hủy khi thay đổi kế hoạch."
      >
        {myBookings.isPending && (
          <p role="status" className="ds-hint">
            Đang tải danh sách đặt chỗ…
          </p>
        )}
        {myBookings.isError && (
          <div role="alert" className="ds-banner" data-tone="danger">
            <span>Không tải được danh sách đặt chỗ của bạn. Kiểm tra kết nối Backend.</span>
          </div>
        )}
        {myBookings.data && myBookings.data.items.length === 0 && (
          <p className="ds-hint">Bạn chưa có lượt đặt chỗ nào.</p>
        )}
        {myBookings.data && myBookings.data.items.length > 0 && (
          <div className="ds-table-wrap">
            <table className="ds-table">
              <thead>
                <tr>
                  <th>Mã đặt chỗ</th>
                  <th>Loại xe</th>
                  <th>Khung giờ</th>
                  <th>Hết hạn giữ chỗ</th>
                  <th>Trạng thái</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {myBookings.data.items.map((item) => {
                  const busy = actionId === item.id
                  return (
                    <tr key={item.id}>
                      <td>
                        <code>{item.id}</code>
                      </td>
                      <td>{item.vehicleType ? (vehicleLabels[item.vehicleType] ?? item.vehicleType) : '—'}</td>
                      <td>
                        {formatDate(item.startAt)} – {formatDate(item.endAt)}
                      </td>
                      <td>{formatDate(item.expiresAt)}</td>
                      <td>
                        <Badge tone={statusTones[item.status] ?? 'neutral'}>
                          {statusLabels[item.status] ?? item.status}
                        </Badge>
                      </td>
                      <td>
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
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {myBookings.data && (
          <div className="management-actions" style={{ marginTop: 12 }}>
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

      <Toast message={toastMessage} onDismiss={() => setToastMessage('')} />
    </div>
  )
}
