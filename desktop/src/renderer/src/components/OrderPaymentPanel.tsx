import { useCallback, useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Copy, ExternalLink, RefreshCw } from 'lucide-react'
import QRCode from 'qrcode'
import type { BackendData } from '../../../shared/apiContracts'
import {
  ApiRequestError,
  managementWrite,
  transactionService,
  unconfirmedWriteMessage
} from '../api/services'
import { Badge } from './ui/Display'
import { Button, Input } from './ui/Controls'

export type RenewalOrder = BackendData['transactions']['items'][number]

function formatTime(value: string | null): string {
  return value
    ? new Intl.DateTimeFormat('vi-VN', {
        dateStyle: 'short',
        timeStyle: 'short',
        timeZone: 'Asia/Ho_Chi_Minh'
      }).format(new Date(value))
    : '—'
}

function formatMoney(amount: number, currency: string): string {
  return `${new Intl.NumberFormat('vi-VN').format(amount)} ${currency}`
}

function formatRemaining(expiresAt: string, nowMs: number): string {
  const diffSec = Math.floor((Date.parse(expiresAt) - nowMs) / 1000)
  if (!Number.isFinite(diffSec) || diffSec <= 0) return 'Đã hết hạn'
  const mins = Math.floor(diffSec / 60)
  const secs = diffSec % 60
  return `Còn ${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

function orderErrorText(error: unknown): string {
  if (!(error instanceof ApiRequestError)) return 'Thao tác không thành công.'
  const code = error.details.code
  if (code === 'RECONCILE_RATE_LIMITED' || error.details.kind === 'rate-limited')
    return 'Vui lòng chờ 30 giây trước khi tra soát lại đơn này.'
  if (code === 'PAYMENT_PROVIDER_UNAVAILABLE')
    return 'Cổng thanh toán tạm thời không phản hồi. Hãy thử lại sau.'
  if (code === 'PAYMENT_MODE_MISMATCH')
    return 'Đơn này được tạo ở chế độ thanh toán khác cấu hình hiện tại.'
  if (code === 'ORDER_NOT_PENDING') return 'Đơn không còn ở trạng thái PENDING.'
  return 'Không thực hiện được thao tác. Kiểm tra trạng thái đơn hoặc kết nối.'
}

export function OrderPaymentPanel({
  order,
  admin,
  onUpdated,
  onNotify
}: {
  order: RenewalOrder
  admin: boolean
  onUpdated: (order: RenewalOrder) => void
  onNotify: (message: string) => void
}): React.JSX.Element {
  const client = useQueryClient()
  const [busy, setBusy] = useState(false)
  const [lateReason, setLateReason] = useState('')
  const [qrState, setQrState] = useState<{ payload: string; url: string } | null>(null)
  const [nowMs, setNowMs] = useState(() => Date.now())

  const isPolling = order.status === 'PENDING' || order.status === 'CREATING'

  const refreshRelated = useCallback(async (): Promise<void> => {
    await Promise.all([
      client.invalidateQueries({ queryKey: ['management', 'orders'] }),
      client.invalidateQueries({ queryKey: ['management', 'receipts'] }),
      client.invalidateQueries({ queryKey: ['management', 'cards'] }),
      client.invalidateQueries({ queryKey: ['api'] })
    ])
  }, [client])

  useEffect(() => {
    const payload = order.qrPayload
    if (!payload) return
    let cancelled = false
    void QRCode.toDataURL(payload, { width: 220, margin: 2 })
      .then((url) => {
        if (!cancelled) setQrState({ payload, url })
      })
      .catch(() => {
        if (!cancelled) setQrState(null)
      })
    return () => {
      cancelled = true
    }
  }, [order.qrPayload])

  useEffect(() => {
    if (order.status !== 'PENDING') return
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [order.status])

  const liveOrderQuery = useQuery({
    queryKey: ['management', 'order-live', order.id],
    queryFn: ({ signal }) => transactionService.getOrder(order.id, signal),
    enabled:
      isPolling && typeof window.parkingDesktop?.backend?.getOrder === 'function',
    refetchInterval: isPolling ? 3000 : false,
    retry: false
  })

  useEffect(() => {
    const polled = liveOrderQuery.data
    if (!polled) return
    if (
      polled.status !== order.status ||
      polled.qrPayload !== order.qrPayload ||
      polled.checkoutUrl !== order.checkoutUrl ||
      polled.paidAt !== order.paidAt ||
      polled.renewalAppliedAt !== order.renewalAppliedAt
    ) {
      onUpdated(polled)
      void refreshRelated()
      if (polled.status === 'PAID') {
        onNotify('Đơn gia hạn đã được thanh toán và cộng ngày cho thẻ.')
      }
    }
  }, [liveOrderQuery.data, order, onUpdated, onNotify, refreshRelated])

  const qrDataUrl = order.qrPayload && qrState?.payload === order.qrPayload ? qrState.url : null

  async function runSimulate(
    scenario: 'SUCCESS' | 'FAILURE' | 'AMOUNT_MISMATCH' | 'LATE' | 'DUPLICATE'
  ): Promise<void> {
    if (busy) return
    setBusy(true)
    try {
      const updated = await managementWrite<RenewalOrder>('simulatePayment', {
        id: order.id,
        scenario,
        admin: admin && scenario !== 'SUCCESS' && scenario !== 'FAILURE'
      })
      onUpdated(updated)
      await refreshRelated()
      onNotify(`Đã mô phỏng ${scenario}. Trạng thái đơn: ${updated.status}.`)
    } catch (error) {
      const unconfirmed = unconfirmedWriteMessage(error)
      if (unconfirmed) void refreshRelated()
      onNotify(unconfirmed ?? orderErrorText(error))
    } finally {
      setBusy(false)
    }
  }

  async function runReconcile(acceptLatePayment: boolean): Promise<void> {
    if (busy) return
    const trimmedReason = lateReason.trim()
    if (acceptLatePayment && trimmedReason.length < 10) return
    setBusy(true)
    try {
      const updated = await managementWrite<RenewalOrder>('reconcileOrder', {
        id: order.id,
        acceptLatePayment,
        reason: acceptLatePayment ? trimmedReason : null
      })
      onUpdated(updated)
      if (acceptLatePayment) setLateReason('')
      await refreshRelated()
      onNotify(
        acceptLatePayment
          ? `Đã duyệt tra soát thanh toán muộn (${updated.status}).`
          : `Đã tra soát đơn gia hạn (${updated.status}).`
      )
    } catch (error) {
      const unconfirmed = unconfirmedWriteMessage(error)
      if (unconfirmed) void refreshRelated()
      onNotify(unconfirmed ?? orderErrorText(error))
    } finally {
      setBusy(false)
    }
  }

  async function copyQr(): Promise<void> {
    if (!order.qrPayload) return
    try {
      await navigator.clipboard.writeText(order.qrPayload)
      onNotify('Đã sao chép mã QR thanh toán.')
    } catch {
      onNotify('Không sao chép được mã QR.')
    }
  }

  async function openCheckout(url: string): Promise<void> {
    const opener = window.parkingDesktop?.native?.openExternalUrl
    if (!opener) {
      onNotify('Ứng dụng chưa hỗ trợ mở liên kết ngoài.')
      return
    }
    const opened = await opener(url)
    if (!opened) onNotify('Không mở được trang thanh toán trên trình duyệt.')
  }

  const tone =
    order.status === 'PAID'
      ? 'success'
      : order.status === 'PENDING' || order.status === 'REVIEW'
        ? 'warning'
        : order.status === 'FAILED' || order.status === 'EXPIRED'
          ? 'danger'
          : 'neutral'

  return (
    <div className="management-form">
      <dl className="management-detail">
        <dt>Mã đơn</dt>
        <dd>{order.id}</dd>
        <dt>Mã thẻ</dt>
        <dd>{order.cardId}</dd>
        <dt>Gói gia hạn</dt>
        <dd>
          {order.packageCode} ({order.durationDays} ngày)
        </dd>
        <dt>Số tiền</dt>
        <dd>{formatMoney(order.amountVnd, order.currency)}</dd>
        <dt>Chế độ</dt>
        <dd>{order.paymentMode}</dd>
        <dt>Trạng thái</dt>
        <dd>
          <Badge tone={tone}>{order.status}</Badge>
        </dd>
        <dt>Tạo lúc</dt>
        <dd>{formatTime(order.createdAt)}</dd>
        <dt>Hết hạn đơn</dt>
        <dd>
          {formatTime(order.expiresAt)}
          {order.status === 'PENDING' && ` · ${formatRemaining(order.expiresAt, nowMs)}`}
        </dd>
        <dt>Thanh toán lúc</dt>
        <dd>{formatTime(order.paidAt)}</dd>
        <dt>Gia hạn áp dụng</dt>
        <dd>{formatTime(order.renewalAppliedAt)}</dd>
        {order.newExpiresAt && (
          <>
            <dt>Hạn thẻ mới</dt>
            <dd>{formatTime(order.newExpiresAt)}</dd>
          </>
        )}
        {order.qrPayload && (
          <>
            <dt>Mã QR thanh toán</dt>
            <dd className="management-form">
              {qrDataUrl && (
                <div className="payment-qr-box">
                  <img src={qrDataUrl} alt="Mã QR thanh toán" width={220} height={220} />
                </div>
              )}
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <code>{order.qrPayload}</code>
                <Button size="sm" variant="outline" icon={<Copy size={14} />} onClick={() => void copyQr()}>
                  Sao chép
                </Button>
              </div>
            </dd>
          </>
        )}
        {order.checkoutUrl && (
          <>
            <dt>Liên kết thanh toán</dt>
            <dd style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <code>{order.checkoutUrl}</code>
              {/^https:\/\//i.test(order.checkoutUrl) && (
                <Button
                  size="sm"
                  variant="primary"
                  icon={<ExternalLink size={14} />}
                  onClick={() => void openCheckout(order.checkoutUrl!)}
                >
                  Mở trang thanh toán
                </Button>
              )}
            </dd>
          </>
        )}
      </dl>

      {isPolling && (
        <p className="management-section">
          Đang tự động kiểm tra trạng thái đơn mỗi 3 giây…
        </p>
      )}

      {order.paymentMode === 'mock' && order.status === 'PENDING' && (
        <div className="management-section">
          <strong>Mô phỏng thanh toán ({order.paymentMode})</strong>
          <div className="management-actions">
            <Button size="sm" loading={busy} onClick={() => void runSimulate('SUCCESS')}>
              Mô phỏng thành công
            </Button>
            <Button
              size="sm"
              variant="danger"
              loading={busy}
              onClick={() => void runSimulate('FAILURE')}
            >
              Mô phỏng thất bại
            </Button>
            {admin && (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  loading={busy}
                  onClick={() => void runSimulate('AMOUNT_MISMATCH')}
                >
                  Sai số tiền
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  loading={busy}
                  onClick={() => void runSimulate('LATE')}
                >
                  Thanh toán muộn
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  loading={busy}
                  onClick={() => void runSimulate('DUPLICATE')}
                >
                  Callback lặp
                </Button>
              </>
            )}
          </div>
        </div>
      )}

      {order.status !== 'PAID' && (
        <div className="management-section">
          <strong>Tra soát & Đối chiếu thanh toán</strong>
          <div className="management-actions">
            <Button
              size="sm"
              variant="outline"
              icon={<RefreshCw size={14} />}
              loading={busy}
              onClick={() => void runReconcile(false)}
            >
              Tra soát thanh toán
            </Button>
          </div>
          {admin && (
            <div className="management-form">
              <Input
                label="Lý do duyệt thanh toán muộn (Admin, ≥ 10 ký tự)"
                value={lateReason}
                maxLength={500}
                onChange={(e) => setLateReason(e.target.value)}
                hint="Chỉ áp dụng khi giao dịch hợp lệ đến sau thời điểm hết hạn đơn."
              />
              <div>
                <Button
                  size="sm"
                  variant="primary"
                  loading={busy}
                  disabled={lateReason.trim().length < 10}
                  onClick={() => void runReconcile(true)}
                >
                  Duyệt thanh toán muộn
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
