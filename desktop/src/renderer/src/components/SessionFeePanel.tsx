import { useEffect, useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Banknote, Copy, ExternalLink, QrCode, RefreshCw } from 'lucide-react'
import QRCode from 'qrcode'
import {
  ApiRequestError,
  managementRead,
  managementWrite,
  unconfirmedWriteMessage
} from '../api/services'
import { Button, Input, Select } from './ui/Controls'
import { Badge } from './ui/Display'

export type SessionFee = {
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

const formatMoney = (value: string): string =>
  `${new Intl.NumberFormat('vi-VN').format(BigInt(value))} ₫`

const formatDateTime = (value: string): string =>
  new Intl.DateTimeFormat('vi-VN', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'Asia/Ho_Chi_Minh'
  }).format(new Date(value))

export function SessionFeePanel({
  sessionId,
  onPaid,
  onNotify
}: {
  sessionId: string
  onPaid?: () => void
  onNotify: (message: string) => void
}): React.JSX.Element {
  const [vehicle, setVehicle] = useState<'CAR' | 'MOTORCYCLE'>('CAR')
  const [fee, setFee] = useState<SessionFee | null>(null)
  const [showCashForm, setShowCashForm] = useState(false)
  const [reason, setReason] = useState('')
  const [checked, setChecked] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [qrState, setQrState] = useState<{ payload: string; url: string } | null>(null)

  const initialQuery = useQuery({
    queryKey: ['management', 'sessionFee', sessionId],
    retry: false,
    queryFn: async ({ signal }): Promise<SessionFee | null> => {
      try {
        return await managementRead<SessionFee>('parkingFee', { sessionId }, signal)
      } catch (err) {
        if (err instanceof ApiRequestError && err.details.kind === 'not-found') {
          return null
        }
        throw err
      }
    }
  })

  useEffect(() => {
    if (fee !== null || initialQuery.data === undefined || initialQuery.data === null) return
    const loaded = initialQuery.data
    queueMicrotask(() => setFee(loaded))
  }, [fee, initialQuery.data])

  useEffect(() => {
    const payload = fee?.qrPayload
    if (!payload || fee?.receiptId || fee?.qrStatus !== 'PENDING') return
    let live = true
    void QRCode.toDataURL(payload, { width: 200, margin: 2 })
      .then((url) => {
        if (live) setQrState({ payload, url })
      })
      .catch(() => {
        if (live) setQrState(null)
      })
    return () => {
      live = false
    }
  }, [fee?.qrPayload, fee?.qrStatus, fee?.receiptId])

  const livePolling = Boolean(fee && !fee.receiptId && fee.qrStatus === 'PENDING')
  const liveQuery = useQuery({
    queryKey: ['management', 'sessionFee-live', sessionId],
    enabled: livePolling,
    refetchInterval: livePolling ? 2000 : false,
    retry: false,
    queryFn: ({ signal }) => managementRead<SessionFee>('parkingFee', { sessionId }, signal)
  })

  useEffect(() => {
    const polled = liveQuery.data
    if (!polled || !fee) return
    if (
      polled.receiptId !== fee.receiptId ||
      polled.qrStatus !== fee.qrStatus ||
      polled.qrPayload !== fee.qrPayload
    ) {
      queueMicrotask(() => {
        setFee(polled)
        if (polled.receiptId) {
          onNotify(`Đã thanh toán phí gửi xe qua ${polled.paymentMethod ?? 'PAYOS'}!`)
          onPaid?.()
        }
      })
    }
  }, [liveQuery.data, fee, onNotify, onPaid])

  const qrDataUrl = fee?.qrPayload && qrState?.payload === fee.qrPayload ? qrState.url : null

  async function assess(): Promise<void> {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const next = await managementWrite<SessionFee>('parkingAssess', {
        id: sessionId,
        vehicleType: vehicle
      })
      setFee(next)
      onNotify(`Đã tính phí: ${formatMoney(next.amountVnd)}.`)
    } catch (err) {
      setError(unconfirmedWriteMessage(err) ?? 'Không tính được phí gửi xe cho phiên này.')
    } finally {
      setBusy(false)
    }
  }

  async function createQr(): Promise<void> {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const next = await managementWrite<SessionFee>('parkingQr', { id: sessionId })
      setFee(next)
      if (next.receiptId) {
        onNotify('Phiên gửi xe này đã được thanh toán.')
        onPaid?.()
      } else {
        onNotify('Đã tạo mã QR PayOS. Tự động cập nhật mỗi 2 giây.')
      }
    } catch (err) {
      setError(unconfirmedWriteMessage(err) ?? 'Không tạo được mã QR PayOS.')
    } finally {
      setBusy(false)
    }
  }

  async function reconcileQr(): Promise<void> {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const next = await managementWrite<SessionFee>('parkingQrReconcile', { id: sessionId })
      setFee(next)
      if (next.receiptId) {
        onNotify(`Đã đối soát thành công qua ${next.paymentMethod ?? 'PAYOS'}!`)
        onPaid?.()
      } else {
        onNotify(`Trạng thái đơn QR hiện tại: ${next.qrStatus ?? 'CHƯA CÓ ĐƠN'}.`)
      }
    } catch (err) {
      setError(unconfirmedWriteMessage(err) ?? 'Không đối soát được giao dịch PayOS.')
    } finally {
      setBusy(false)
    }
  }

  async function submitCash(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    if (busy || !checked || !reason.trim()) return
    setBusy(true)
    setError('')
    try {
      const next = await managementWrite<SessionFee>('parkingCash', {
        id: sessionId,
        reason: reason.trim()
      })
      setFee(next)
      setChecked(false)
      setShowCashForm(false)
      onNotify(`Đã ghi nhận thu tiền mặt ${formatMoney(next.amountVnd)}.`)
      onPaid?.()
    } catch (err) {
      setChecked(false)
      setError(unconfirmedWriteMessage(err) ?? 'Không ghi nhận được thu tiền mặt.')
    } finally {
      setBusy(false)
    }
  }

  async function openCheckout(url: string): Promise<void> {
    const opener = window.parkingDesktop?.native?.openExternalUrl
    if (!opener) {
      setError('Ứng dụng chưa hỗ trợ mở liên kết ngoài.')
      return
    }
    const ok = await opener(url)
    if (!ok) setError('Không mở được trang thanh toán PayOS.')
  }

  async function copyQr(): Promise<void> {
    if (!fee?.qrPayload) return
    try {
      await navigator.clipboard.writeText(fee.qrPayload)
      onNotify('Đã sao chép chuỗi QR PayOS.')
    } catch {
      setError('Không sao chép được chuỗi QR.')
    }
  }

  return (
    <div className="ws-section-divider" aria-label="Thu phí gửi xe">
      <h3>Thu phí gửi xe (PayOS QR / Tiền mặt)</h3>
      {initialQuery.isPending && !fee ? (
        <p className="ds-hint">Đang kiểm tra trạng thái phí…</p>
      ) : !fee ? (
        <div className="management-form">
          <Select
            label="Loại xe tính phí"
            disabled={busy}
            value={vehicle}
            options={[
              { value: 'CAR', label: 'Ô tô (10.000đ/giờ)' },
              { value: 'MOTORCYCLE', label: 'Xe máy (5.000đ/giờ)' }
            ]}
            onChange={(e) => setVehicle(e.target.value === 'MOTORCYCLE' ? 'MOTORCYCLE' : 'CAR')}
          />
          <div>
            <Button size="sm" loading={busy} onClick={() => void assess()}>
              Tính phí phiên này
            </Button>
          </div>
        </div>
      ) : (
        <div className="management-form">
          <div className="ds-banner" data-tone={fee.receiptId ? 'success' : 'info'} role="status">
            <span>
              Phí gửi xe: <strong>{formatMoney(fee.amountVnd)}</strong>
              {fee.receiptId
                ? ` · Đã thanh toán (${fee.paymentMethod ?? 'CASH'}) · Phiếu ${fee.receiptId}`
                : fee.amountVnd === '0'
                  ? ' · Miễn phí'
                  : ' · Chưa thanh toán'}
            </span>
          </div>

          {!fee.receiptId && fee.amountVnd !== '0' && (
            <>
              <div className="management-actions">
                <Button
                  type="button"
                  size="sm"
                  variant="primary"
                  icon={<QrCode size={14} />}
                  loading={busy}
                  onClick={() => void createQr()}
                >
                  Tạo mã QR PayOS
                </Button>
                {fee.qrOrderId && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    icon={<RefreshCw size={14} />}
                    loading={busy}
                    onClick={() => void reconcileQr()}
                  >
                    Đối soát
                  </Button>
                )}
                {fee.checkoutUrl && /^https:\/\//i.test(fee.checkoutUrl) && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    icon={<ExternalLink size={14} />}
                    onClick={() => void openCheckout(fee.checkoutUrl!)}
                  >
                    Mở link PayOS
                  </Button>
                )}
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  icon={<Banknote size={14} />}
                  onClick={() => setShowCashForm((prev) => !prev)}
                >
                  {showCashForm ? 'Ẩn tiền mặt' : 'Thu tiền mặt'}
                </Button>
              </div>

              {qrDataUrl && fee.qrStatus === 'PENDING' && (
                <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
                  <div className="payment-qr-box">
                    <img src={qrDataUrl} alt="Mã QR PayOS phí gửi xe" width={180} height={180} />
                  </div>
                  <div style={{ display: 'grid', gap: 6 }}>
                    <Badge tone="warning">Đang chờ quét QR</Badge>
                    {fee.qrExpiresAt && (
                      <span className="ds-hint">Hết hạn: {formatDateTime(fee.qrExpiresAt)}</span>
                    )}
                    <span className="ds-hint">Tự động cập nhật mỗi 2 giây.</span>
                    <div>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        icon={<Copy size={13} />}
                        onClick={() => void copyQr()}
                      >
                        Sao chép QR
                      </Button>
                    </div>
                  </div>
                </div>
              )}

              {showCashForm && (
                <form className="management-form" onSubmit={(e) => void submitCash(e)}>
                  <Input
                    label="Lý do thu tiền mặt"
                    required
                    maxLength={255}
                    value={reason}
                    disabled={busy}
                    onChange={(e) => setReason(e.target.value)}
                  />
                  <label className="ws-checkbox">
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={busy}
                      onChange={(e) => setChecked(e.target.checked)}
                    />
                    <span>Đã nhận đủ tiền mặt</span>
                  </label>
                  <div>
                    <Button
                      type="submit"
                      size="sm"
                      loading={busy}
                      disabled={busy || !checked || !reason.trim()}
                    >
                      Xác nhận thu tiền mặt
                    </Button>
                  </div>
                </form>
              )}
            </>
          )}
        </div>
      )}

      {error && (
        <div role="alert" className="ds-banner" data-tone="danger">
          <span>{error}</span>
        </div>
      )}
    </div>
  )
}
