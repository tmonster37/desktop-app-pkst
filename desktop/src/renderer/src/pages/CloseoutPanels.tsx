import { useEffect, useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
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
              { value: 'CAR', label: 'Ô tô (10.000đ/giờ)' },
              { value: 'MOTORCYCLE', label: 'Xe máy (5.000đ/giờ)' }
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
