import { useEffect, useState, type FormEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Copy, ExternalLink, QrCode, RefreshCw } from 'lucide-react'
import QRCode from 'qrcode'
import type { BackendData } from '../../../shared/apiContracts'
import { managementRead, managementWrite, unconfirmedWriteMessage } from '../api/services'
import { useAuth } from '../auth/authStore'
import { Button, Input, Select } from '../components/ui/Controls'
import { Badge, Card, type Tone } from '../components/ui/Display'
import { useMonitoringStore } from '../stores/monitoringStore'
import { exportRowsToCsv } from '../utils/exportCsv'

type Booking = { id: string; startAt: string; endAt: string; status: string }
type SessionPage = BackendData['parkingSessions']
type Fee = {
  sessionId?: string
  amountVnd: string
  receiptId: string | null
  paidAt?: string | null
  paymentMethod?: string | null
  qrOrderId?: string | null
  qrStatus?: string | null
  qrPayload?: string | null
  checkoutUrl?: string | null
  qrExpiresAt?: string | null
}
type Report = { days: Array<{ date: string; entries: number; exits: number; cashRevenueVnd: string }> }
export type ParkingTariff = {
  id: string
  lotId: string
  vehicleType: 'CAR' | 'MOTORCYCLE'
  effectiveAt: string
  rateVnd: number
  unitMinutes: number
  graceMinutes: number
  capVnd: number
}
type TariffList = { lotId: string; lotCode: string; items: ParkingTariff[] }

const labels: Record<string, string> = {
  PENDING: 'Chờ xác nhận',
  CONFIRMED: 'Đã xác nhận',
  CHECKED_IN: 'Đã qua cổng vào',
  COMPLETED: 'Đã đóng phiên',
  CANCELLED: 'Đã hủy',
  EXPIRED: 'Hết hạn'
}

const bookingTones: Record<string, Tone> = {
  PENDING: 'warning',
  CONFIRMED: 'info',
  CHECKED_IN: 'success',
  COMPLETED: 'neutral',
  CANCELLED: 'danger',
  EXPIRED: 'neutral'
}

const date = (value: string): string =>
  new Intl.DateTimeFormat('vi-VN', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'Asia/Ho_Chi_Minh'
  }).format(new Date(value))

const money = (value: string): string =>
  new Intl.NumberFormat('vi-VN').format(BigInt(value)) + ' ₫'

export function BookingConsole(): React.JSX.Element {
  const { session } = useAuth()
  const [enabled, enable] = useState(false)
  const [page, setPage] = useState(0)
  const account = session.status === 'authenticated' ? session.user.id : null
  const autoRefresh = useMonitoringStore((state) => state.autoRefresh)
  const records = useQuery({
    refetchInterval: autoRefresh ? 15000 : false,
    queryKey: ['management', 'bookings', account, page],
    enabled: enabled && Boolean(account),
    queryFn: ({ signal }) =>
      managementRead<{ items: Booking[] }>('bookings', { page, size: 20 }, signal)
  })

  return (
    <Card
      title="Lịch đặt chỗ"
      description="Danh sách đặt chỗ từ Backend (tự làm mới khi bật Live)."
      header={
        <Button
          size="sm"
          loading={enabled && records.isFetching}
          onClick={() => {
            if (enabled) void records.refetch()
            else enable(true)
          }}
        >
          Tải lịch đặt chỗ
        </Button>
      }
    >
      {enabled && records.isFetching && (
        <p role="status" className="ds-hint" style={{ marginBottom: 10 }}>
          Đang tải lịch đặt chỗ…
        </p>
      )}
      {records.error && (
        <div role="alert" className="ds-banner" data-tone="danger" style={{ marginBottom: 12 }}>
          <span>{records.error.message}</span>
        </div>
      )}
      {records.data?.items.length === 0 && <p className="ds-hint">Không có lịch đặt.</p>}
      {records.data && records.data.items.length > 0 && (
        <div className="ds-table-wrap">
          <table className="ds-table">
            <thead>
              <tr>
                <th>Mã đặt chỗ</th>
                <th>Thời gian</th>
                <th>Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {records.data.items.map((item) => (
                <tr key={item.id}>
                  <td>
                    <code>{item.id}</code>
                  </td>
                  <td>
                    {date(item.startAt)} – {date(item.endAt)}
                  </td>
                  <td>
                    <Badge tone={bookingTones[item.status] ?? 'neutral'}>
                      {labels[item.status] ?? item.status}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {records.data && (
        <div className="management-actions" style={{ marginTop: 12 }}>
          <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(page - 1)}>
            Trang trước
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={records.data.items.length < 20}
            onClick={() => setPage(page + 1)}
          >
            Trang sau
          </Button>
        </div>
      )}
    </Card>
  )
}

export function CashConsole(): React.JSX.Element {
  const { session } = useAuth()
  const account = session.status === 'authenticated' ? session.user.id : null
  const today = new Intl.DateTimeFormat('sv-SE', {
    dateStyle: 'short',
    timeZone: 'Asia/Ho_Chi_Minh'
  }).format(new Date())
  const [from, setFrom] = useState(today)
  const [to, setTo] = useState(today)
  const [range, setRange] = useState<{ from: string; to: string } | null>(null)
  const [sessionId, setSessionId] = useState('')
  const [vehicle, setVehicle] = useState<'CAR' | 'MOTORCYCLE'>('CAR')
  const [fee, setFee] = useState<Fee | null>(null)
  const [feeSessionId, setFeeSessionId] = useState('')
  const [reason, setReason] = useState('')
  const [checked, setChecked] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  const [qrState, setQrState] = useState<{ payload: string; url: string } | null>(null)
  const autoRefresh = useMonitoringStore((state) => state.autoRefresh)

  const report = useQuery({
    refetchInterval: autoRefresh ? 15000 : false,
    queryKey: ['management', 'parkingReport', account, range],
    enabled: range !== null && Boolean(account),
    queryFn: ({ signal }) => managementRead<Report>('parkingReport', range!, signal)
  })
  const closedSessions = useQuery({
    queryKey: ['management', 'closedSessions', account],
    enabled: Boolean(account),
    queryFn: ({ signal }) =>
      managementRead<SessionPage>('sessions', { status: 'CLOSED', size: 10 }, signal)
  })
  const [nowRef] = useState(() => Date.now())
  const tariffs = useQuery({
    queryKey: ['management', 'parkingTariffs', account],
    enabled: Boolean(account),
    queryFn: ({ signal }) => managementRead<TariffList>('parkingTariffs', {}, signal)
  })
  const activeTariffLabel = (type: 'CAR' | 'MOTORCYCLE'): string => {
    const now = tariffs.dataUpdatedAt > 0 ? tariffs.dataUpdatedAt : nowRef
    const match = (tariffs.data?.items ?? [])
      .filter((t) => t.vehicleType === type && new Date(t.effectiveAt).getTime() <= now)
      .sort((a, b) => new Date(b.effectiveAt).getTime() - new Date(a.effectiveAt).getTime())[0]
    const base = type === 'CAR' ? 'Ô tô' : 'Xe máy'
    if (!match) return `${base} (${type})`
    return `${base} (${money(String(match.rateVnd))}/${match.unitMinutes}p)`
  }
  const days = report.data?.days

  useEffect(() => {
    const payload = fee?.qrPayload
    if (!payload) return
    let live = true
    void QRCode.toDataURL(payload, { width: 220, margin: 2 })
      .then((url) => {
        if (live) setQrState({ payload, url })
      })
      .catch(() => {
        if (live) setQrState(null)
      })
    return () => {
      live = false
    }
  }, [fee?.qrPayload])

  const liveFeePolling = Boolean(feeSessionId && fee && !fee.receiptId && fee.qrStatus === 'PENDING')
  const liveFeeQuery = useQuery({
    queryKey: ['management', 'parkingFee-live', account, feeSessionId],
    enabled: liveFeePolling && Boolean(account),
    refetchInterval: liveFeePolling ? 2000 : false,
    retry: false,
    queryFn: ({ signal }) =>
      managementRead<Fee>('parkingFee', { sessionId: feeSessionId }, signal)
  })

  useEffect(() => {
    const polled = liveFeeQuery.data
    if (!polled || !fee) return
    if (
      polled.receiptId !== fee.receiptId ||
      polled.qrStatus !== fee.qrStatus ||
      polled.qrPayload !== fee.qrPayload
    ) {
      queueMicrotask(() => {
        setFee(polled)
        if (polled.receiptId) {
          setNote(`Đã thanh toán phí gửi xe qua ${polled.paymentMethod ?? 'PAYOS'}!`)
          if (range) void report.refetch()
        }
      })
    }
  }, [liveFeeQuery.data, fee, range, report])

  const qrDataUrl =
    fee?.qrPayload && qrState?.payload === fee.qrPayload ? qrState.url : null

  const assess = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setFee(null)
    setChecked(false)
    setReason('')
    setError('')
    setNote('')
    try {
      const id = sessionId.trim()
      const result = await managementWrite<Fee>('parkingAssess', { id, vehicleType: vehicle })
      setFee(result)
      setFeeSessionId(id)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không lấy được phí')
    } finally {
      setBusy(false)
    }
  }

  const createQr = async (): Promise<void> => {
    if (busy || !feeSessionId) return
    setBusy(true)
    setError('')
    setNote('')
    try {
      const result = await managementWrite<Fee>('parkingQr', { id: feeSessionId })
      setFee(result)
      if (result.receiptId) {
        setNote('Phiên gửi xe này đã được thanh toán.')
        if (range) void report.refetch()
      } else {
        setNote('Đã tạo mã QR PayOS. Tự động cập nhật mỗi 2 giây sau khi chuyển khoản.')
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không tạo được mã QR PayOS.')
    } finally {
      setBusy(false)
    }
  }

  const reconcileQr = async (): Promise<void> => {
    if (busy || !feeSessionId) return
    setBusy(true)
    setError('')
    setNote('')
    try {
      const result = await managementWrite<Fee>('parkingQrReconcile', { id: feeSessionId })
      setFee(result)
      if (result.receiptId) {
        setNote(`Đã đối soát thành công qua ${result.paymentMethod ?? 'PAYOS'}!`)
        if (range) void report.refetch()
      } else {
        setNote(`Trạng thái đơn QR hiện tại: ${result.qrStatus ?? 'CHƯA CÓ ĐƠN'}.`)
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không đối soát được giao dịch PayOS.')
    } finally {
      setBusy(false)
    }
  }

  const openCheckout = async (url: string): Promise<void> => {
    const opener = window.parkingDesktop?.native?.openExternalUrl
    if (!opener) {
      setError('Ứng dụng chưa hỗ trợ mở liên kết ngoài.')
      return
    }
    const ok = await opener(url)
    if (!ok) setError('Không mở được trang thanh toán trên trình duyệt.')
  }

  const copyQr = async (): Promise<void> => {
    if (!fee?.qrPayload) return
    try {
      await navigator.clipboard.writeText(fee.qrPayload)
      setNote('Đã sao chép chuỗi QR PayOS.')
    } catch {
      setError('Không sao chép được chuỗi QR.')
    }
  }

  const cash = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault()
    if (busy || !checked || !fee || fee.receiptId || !reason.trim()) return
    setBusy(true)
    setError('')
    setNote('')
    try {
      setFee(await managementWrite<Fee>('parkingCash', { id: feeSessionId, reason: reason.trim() }))
      setChecked(false)
      if (range) void report.refetch()
    } catch (cause) {
      setChecked(false)
      setError(
        unconfirmedWriteMessage(cause) ??
          (cause instanceof Error ? cause.message : 'Chưa xác định kết quả thu tiền')
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card
      title="Phí gửi xe (Tiền mặt & PayOS QR)"
      description="Tổng hợp doanh thu phí gửi xe theo ngày Việt Nam (gồm tiền mặt và QR PayOS), tách riêng với gia hạn thẻ RFID."
    >
      <form
        className="management-toolbar"
        onSubmit={(event) => {
          event.preventDefault()
          if (range?.from === from && range.to === to) void report.refetch()
          else setRange({ from, to })
        }}
      >
        <Input
          label="Từ ngày"
          type="date"
          required
          value={from}
          onChange={(event) => setFrom(event.target.value)}
        />
        <Input
          label="Đến ngày"
          type="date"
          required
          value={to}
          onChange={(event) => setTo(event.target.value)}
        />
        <Button type="submit" loading={report.isFetching}>
          Tải báo cáo tiền mặt
        </Button>
      </form>

      {report.error && (
        <div role="alert" className="ds-banner" data-tone="danger" style={{ marginBottom: 12 }}>
          <span>{report.error.message}</span>
        </div>
      )}

      {days && !report.error && (
        <div style={{ marginBottom: 16 }}>
          <div className="ds-table-wrap">
            <table className="ds-table">
              <thead>
                <tr>
                  <th scope="col">Ngày</th>
                  <th scope="col">Vào</th>
                  <th scope="col">Ra</th>
                  <th scope="col">Tiền mặt</th>
                </tr>
              </thead>
              <tbody>
                {days.map((day) => (
                  <tr key={day.date}>
                    <td>{day.date}</td>
                    <td>{day.entries}</td>
                    <td>{day.exits}</td>
                    <td>{money(day.cashRevenueVnd)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="management-actions" style={{ marginTop: 12 }}>
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                void exportRowsToCsv(
                  'bao-cao-tien-mat.csv',
                  ['Ngày', 'Vào', 'Ra', 'Tiền mặt VND'],
                  days.map((day) => [day.date, day.entries, day.exits, day.cashRevenueVnd])
                )
              }
            >
              Xuất CSV tiền mặt
            </Button>
          </div>
        </div>
      )}

      <div className="management-section">
        {closedSessions.data && closedSessions.data.items.length > 0 && (
          <div style={{ marginBottom: 12, maxWidth: 460 }}>
            <Select
              label="Chọn nhanh phiên đã đóng gần đây"
              value={sessionId}
              options={[
                { value: '', label: '-- Chọn một phiên đã đóng (CLOSED) --' },
                ...closedSessions.data.items.map((item) => ({
                  value: item.id,
                  label: `${item.entryPlate ?? item.cardUid} · Ra ${item.exitAt ? date(item.exitAt) : '—'} · ${item.id.slice(0, 8)}`
                }))
              ]}
              onChange={(event) => {
                setSessionId(event.target.value)
                setFee(null)
                setChecked(false)
                setError('')
                setNote('')
              }}
            />
          </div>
        )}

        <form className="management-toolbar" style={{ marginBottom: 0, borderBottom: 0, paddingBottom: 0 }} onSubmit={(event) => void assess(event)}>
          <Input
            label="UUID phiên gửi xe"
            required
            maxLength={36}
            disabled={busy}
            placeholder="Nhập UUID phiên gửi xe"
            value={sessionId}
            onChange={(event) => {
              setSessionId(event.target.value)
              setFee(null)
              setChecked(false)
            }}
          />
          <Select
            label="Loại xe"
            disabled={busy}
            value={vehicle}
            options={[
              { value: 'CAR', label: activeTariffLabel('CAR') },
              { value: 'MOTORCYCLE', label: activeTariffLabel('MOTORCYCLE') }
            ]}
            onChange={(event) => {
              setVehicle(event.target.value === 'MOTORCYCLE' ? 'MOTORCYCLE' : 'CAR')
              setFee(null)
              setChecked(false)
            }}
          />
          <Button type="submit" loading={busy}>
            Tính hoặc tra cứu phí
          </Button>
        </form>

        {error && (
          <div role="alert" className="ds-banner" data-tone="danger">
            <span>{error}</span>
          </div>
        )}

        {note && (
          <div role="status" className="ds-banner" data-tone="success">
            <span>{note}</span>
          </div>
        )}

        {fee && (
          <div role="status" className="ds-banner" data-tone={fee.receiptId ? 'success' : 'info'}>
            <span>
              Phí: <strong>{money(fee.amountVnd)}</strong>
              {fee.receiptId
                ? ` · Đã thanh toán (${fee.paymentMethod ?? 'CASH'}) · Phiếu ${fee.receiptId}`
                : ' · Chưa thanh toán'}
            </span>
          </div>
        )}

        {fee && !fee.receiptId && fee.amountVnd !== '0' && (
          <div className="management-form" style={{ marginTop: 12 }}>
            <div className="management-actions">
              <Button
                type="button"
                variant="primary"
                size="sm"
                icon={<QrCode size={15} />}
                loading={busy}
                onClick={() => void createQr()}
              >
                Tạo mã QR PayOS
              </Button>
              {fee.qrOrderId && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  icon={<RefreshCw size={15} />}
                  loading={busy}
                  onClick={() => void reconcileQr()}
                >
                  Đối soát PayOS
                </Button>
              )}
              {fee.checkoutUrl && /^https:\/\//i.test(fee.checkoutUrl) && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  icon={<ExternalLink size={15} />}
                  onClick={() => void openCheckout(fee.checkoutUrl!)}
                >
                  Mở trang thanh toán PayOS
                </Button>
              )}
            </div>

            {qrDataUrl && fee.qrStatus === 'PENDING' && (
              <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'center' }}>
                <div className="payment-qr-box">
                  <img src={qrDataUrl} alt="Mã QR PayOS phí gửi xe" width={200} height={200} />
                </div>
                <div style={{ display: 'grid', gap: 6 }}>
                  <strong>Quét VietQR để thanh toán {money(fee.amountVnd)}</strong>
                  <span className="parking-meta">
                    Trạng thái: <Badge tone="warning">{fee.qrStatus}</Badge>
                    {fee.qrExpiresAt ? ` · Hết hạn ${date(fee.qrExpiresAt)}` : ''}
                  </span>
                  <span className="parking-meta">
                    Tự động kiểm tra mỗi 2 giây sau khi khách chuyển khoản.
                  </span>
                  <div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      icon={<Copy size={14} />}
                      onClick={() => void copyQr()}
                    >
                      Sao chép chuỗi QR
                    </Button>
                  </div>
                </div>
              </div>
            )}

            <form className="management-form" onSubmit={(event) => void cash(event)}>
              <Input
                label="Lý do thu tiền mặt (nếu không quét QR)"
                required
                maxLength={255}
                value={reason}
                disabled={busy}
                onChange={(event) => setReason(event.target.value)}
              />
              <label className="ds-checkbox">
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={busy}
                  onChange={(event) => setChecked(event.target.checked)}
                />
                <span>Đã nhận đủ tiền mặt</span>
              </label>
              <div className="management-actions">
                <Button type="submit" loading={busy} disabled={busy || !checked || !reason.trim()}>
                  Ghi nhận tiền mặt
                </Button>
              </div>
            </form>
          </div>
        )}
      </div>
    </Card>
  )
}

export function TariffConsole(): React.JSX.Element {
  const { session } = useAuth()
  const account = session.status === 'authenticated' ? session.user.id : null
  const queryClient = useQueryClient()
  const [vehicleType, setVehicleType] = useState<'CAR' | 'MOTORCYCLE'>('CAR')
  const [rateVnd, setRateVnd] = useState('10000')
  const [unitMinutes, setUnitMinutes] = useState('60')
  const [graceMinutes, setGraceMinutes] = useState('15')
  const [capVnd, setCapVnd] = useState('100000')
  const [effectiveAt, setEffectiveAt] = useState('')
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [note, setNote] = useState('')

  const tariffs = useQuery({
    queryKey: ['management', 'parkingTariffs', account],
    enabled: Boolean(account),
    queryFn: ({ signal }) => managementRead<TariffList>('parkingTariffs', {}, signal)
  })

  const [nowRef] = useState(() => Date.now())
  const items = tariffs.data?.items ?? []
  const nowMs = tariffs.dataUpdatedAt > 0 ? tariffs.dataUpdatedAt : nowRef
  const getActive = (type: 'CAR' | 'MOTORCYCLE'): ParkingTariff | undefined =>
    items
      .filter((t) => t.vehicleType === type && new Date(t.effectiveAt).getTime() <= nowMs)
      .sort((a, b) => new Date(b.effectiveAt).getTime() - new Date(a.effectiveAt).getTime())[0]

  const activeCar = getActive('CAR')
  const activeMoto = getActive('MOTORCYCLE')

  const getStatus = (item: ParkingTariff): { label: string; tone: Tone } => {
    const eff = new Date(item.effectiveAt).getTime()
    if (eff > nowMs) return { label: 'Sắp áp dụng', tone: 'warning' }
    const active = item.vehicleType === 'CAR' ? activeCar : activeMoto
    if (active?.id === item.id) return { label: 'Đang áp dụng', tone: 'success' }
    return { label: 'Lịch sử', tone: 'neutral' }
  }

  const handleVehicleChange = (next: 'CAR' | 'MOTORCYCLE'): void => {
    setVehicleType(next)
    if (next === 'CAR') {
      setRateVnd(String(activeCar?.rateVnd ?? 10000))
      setCapVnd(String(activeCar?.capVnd ?? 100000))
    } else {
      setRateVnd(String(activeMoto?.rateVnd ?? 5000))
      setCapVnd(String(activeMoto?.capVnd ?? 30000))
    }
  }

  const submit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault()
    if (busy || !reason.trim()) return
    const parsedRate = Number(rateVnd)
    const parsedUnit = Number(unitMinutes)
    const parsedGrace = Number(graceMinutes)
    const parsedCap = Number(capVnd)
    if (
      !Number.isInteger(parsedRate) ||
      parsedRate < 0 ||
      !Number.isInteger(parsedUnit) ||
      parsedUnit < 0 ||
      parsedUnit > 1440 ||
      !Number.isInteger(parsedGrace) ||
      parsedGrace < 0 ||
      parsedGrace > 1440 ||
      !Number.isInteger(parsedCap) ||
      parsedCap < 0
    ) {
      setError('Vui lòng nhập các số nguyên hợp lệ (chu kỳ và miễn phí đầu 0–1440 phút).')
      return
    }
    setBusy(true)
    setError('')
    setNote('')
    try {
      await managementWrite<ParkingTariff>('createParkingTariff', {
        ...(tariffs.data?.lotId ? { lotId: tariffs.data.lotId } : {}),
        vehicleType,
        ...(effectiveAt ? { effectiveAt: new Date(effectiveAt).toISOString() } : {}),
        rateVnd: parsedRate,
        unitMinutes: parsedUnit,
        graceMinutes: parsedGrace,
        capVnd: parsedCap,
        reason: reason.trim()
      })
      setReason('')
      setEffectiveAt('')
      setNote(`Đã thêm biểu giá mới cho ${vehicleType === 'CAR' ? 'Ô tô' : 'Xe máy'}.`)
      await queryClient.invalidateQueries({ queryKey: ['management', 'parkingTariffs'] })
    } catch (cause) {
      setError(
        unconfirmedWriteMessage(cause) ??
          (cause instanceof Error ? cause.message : 'Không thêm được biểu giá mới.')
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card
      title="Biểu giá gửi xe (Ô tô / Xe máy)"
      description="Xem biểu giá đang áp dụng, lịch sử thay đổi và thêm mức giá có hiệu lực mới cho bãi đỗ MAIN."
      header={
        <Button
          variant="outline"
          size="sm"
          icon={<RefreshCw size={15} />}
          loading={tariffs.isFetching}
          onClick={() => void tariffs.refetch()}
        >
          Tải lại biểu giá
        </Button>
      }
    >
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: 12,
          marginBottom: 16
        }}
      >
        <div className="ds-banner" data-tone={activeCar ? 'info' : 'warning'}>
          <div>
            <strong>Ô tô (CAR)</strong>
            <div className="ds-hint">
              {activeCar
                ? `${money(String(activeCar.rateVnd))} / ${activeCar.unitMinutes} phút · Miễn phí ${activeCar.graceMinutes}p · Trần ${activeCar.capVnd > 0 ? money(String(activeCar.capVnd)) : 'Không giới hạn'}`
                : 'Chưa có biểu giá đang áp dụng'}
            </div>
          </div>
        </div>
        <div className="ds-banner" data-tone={activeMoto ? 'info' : 'warning'}>
          <div>
            <strong>Xe máy (MOTORCYCLE)</strong>
            <div className="ds-hint">
              {activeMoto
                ? `${money(String(activeMoto.rateVnd))} / ${activeMoto.unitMinutes} phút · Miễn phí ${activeMoto.graceMinutes}p · Trần ${activeMoto.capVnd > 0 ? money(String(activeMoto.capVnd)) : 'Không giới hạn'}`
                : 'Chưa có biểu giá đang áp dụng'}
            </div>
          </div>
        </div>
      </div>

      {tariffs.error && (
        <div role="alert" className="ds-banner" data-tone="danger" style={{ marginBottom: 12 }}>
          <span>{tariffs.error.message}</span>
        </div>
      )}

      <form className="management-form" style={{ marginBottom: 16 }} onSubmit={(event) => void submit(event)}>
        <div className="management-toolbar" style={{ marginBottom: 0, borderBottom: 0, paddingBottom: 0 }}>
          <Select
            label="Loại phương tiện"
            value={vehicleType}
            disabled={busy}
            options={[
              { value: 'CAR', label: 'Ô tô (CAR)' },
              { value: 'MOTORCYCLE', label: 'Xe máy (MOTORCYCLE)' }
            ]}
            onChange={(event) =>
              handleVehicleChange(event.target.value === 'MOTORCYCLE' ? 'MOTORCYCLE' : 'CAR')
            }
          />
          <Input
            label="Đơn giá (VND)"
            type="number"
            min={0}
            required
            disabled={busy}
            value={rateVnd}
            onChange={(event) => setRateVnd(event.target.value)}
          />
          <Input
            label="Chu kỳ (phút)"
            type="number"
            min={0}
            max={1440}
            required
            disabled={busy}
            value={unitMinutes}
            onChange={(event) => setUnitMinutes(event.target.value)}
          />
          <Input
            label="Miễn phí đầu (phút)"
            type="number"
            min={0}
            max={1440}
            required
            disabled={busy}
            value={graceMinutes}
            onChange={(event) => setGraceMinutes(event.target.value)}
          />
          <Input
            label="Trần tối đa (VND, 0 = KGH)"
            type="number"
            min={0}
            required
            disabled={busy}
            value={capVnd}
            onChange={(event) => setCapVnd(event.target.value)}
          />
          <Input
            label="Hiệu lực từ (bỏ trống = ngay)"
            type="datetime-local"
            disabled={busy}
            value={effectiveAt}
            onChange={(event) => setEffectiveAt(event.target.value)}
          />
        </div>
        <div className="management-toolbar" style={{ marginBottom: 0, borderBottom: 0, paddingBottom: 0 }}>
          <Input
            label="Lý do cập nhật biểu giá"
            required
            maxLength={255}
            placeholder="Ví dụ: Điều chỉnh phí gửi xe quý 1"
            disabled={busy}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
          <Button type="submit" loading={busy} disabled={busy || !reason.trim()}>
            Thêm biểu giá mới
          </Button>
        </div>
      </form>

      {error && (
        <div role="alert" className="ds-banner" data-tone="danger" style={{ marginBottom: 12 }}>
          <span>{error}</span>
        </div>
      )}
      {note && (
        <div role="status" className="ds-banner" data-tone="success" style={{ marginBottom: 12 }}>
          <span>{note}</span>
        </div>
      )}

      {tariffs.isPending ? (
        <p role="status" className="ds-hint">
          Đang tải danh sách biểu giá…
        </p>
      ) : items.length === 0 ? (
        <p className="ds-hint">Chưa có biểu giá nào được cấu hình.</p>
      ) : (
        <div className="ds-table-wrap">
          <table className="ds-table">
            <thead>
              <tr>
                <th scope="col">Loại xe</th>
                <th scope="col">Đơn giá</th>
                <th scope="col">Chu kỳ</th>
                <th scope="col">Miễn phí đầu</th>
                <th scope="col">Trần tối đa</th>
                <th scope="col">Hiệu lực từ</th>
                <th scope="col">Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => {
                const st = getStatus(item)
                return (
                  <tr key={item.id}>
                    <td>{item.vehicleType === 'CAR' ? 'Ô tô (CAR)' : 'Xe máy (MOTORCYCLE)'}</td>
                    <td>{money(String(item.rateVnd))}</td>
                    <td>{item.unitMinutes} phút</td>
                    <td>{item.graceMinutes} phút</td>
                    <td>{item.capVnd > 0 ? money(String(item.capVnd)) : 'Không giới hạn'}</td>
                    <td>{date(item.effectiveAt)}</td>
                    <td>
                      <Badge tone={st.tone}>{st.label}</Badge>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  )
}
