import { useCallback, useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { ArrowRight, CheckCircle2, Copy, ExternalLink, Plus, RefreshCw, Trash2 } from 'lucide-react'
import QRCode from 'qrcode'
import type { BackendData, CardRequestItem } from '../../../shared/apiContracts'
import { isLicensePlate, normalizeLicensePlate } from '../../../shared/authContract'
import { managementWrite, unconfirmedWriteMessage } from '../api/services'
import { Button, Input, Select } from './ui/Controls'
import { Badge } from './ui/Display'
import { Modal } from './ui/Modal'

type RenewalPackage = BackendData['renewalPackages'][number]

function formatMoney(amount: number, currency: string): string {
  return `${new Intl.NumberFormat('vi-VN').format(amount)} ${currency}`
}

export function CardRequestModal({
  open,
  packages,
  existingPlates = [],
  initialRequest,
  onClose,
  onNotify
}: {
  open: boolean
  packages: RenewalPackage[]
  existingPlates?: string[]
  initialRequest?: CardRequestItem | null
  onClose: () => void
  onNotify: (message: string) => void
}): React.JSX.Element | null {
  const [plateInputs, setPlateInputs] = useState<string[]>([''])
  const [packageId, setPackageId] = useState<string>(packages[0]?.id ?? '')
  const [request, setRequest] = useState<CardRequestItem | null>(initialRequest ?? null)
  const [qrState, setQrState] = useState<{ payload: string; url: string } | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const idemKeyRef = useRef<string>(crypto.randomUUID())
  const client = useQueryClient()

  const refreshRelated = useCallback(async (): Promise<void> => {
    await Promise.all([
      client.invalidateQueries({ queryKey: ['management', 'myLicensePlates'] }),
      client.invalidateQueries({ queryKey: ['management', 'cardRequests'] }),
      client.invalidateQueries({ queryKey: ['management', 'cards'] }),
      client.invalidateQueries({ queryKey: ['api'] })
    ])
  }, [client])

  useEffect(() => {
    const payload = request?.qrPayload
    if (!payload || request?.status !== 'PENDING') return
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
  }, [request?.qrPayload, request?.status])

  useEffect(() => {
    if (!open || !request || request.status !== 'PENDING' || request.paymentMode !== 'payos') return
    const timer = window.setInterval(() => {
      void managementWrite<CardRequestItem>('reconcileCardRequest', { id: request.id })
        .then((updated) => {
          if (updated.status !== request.status) {
            setRequest(updated)
            void refreshRelated()
            if (updated.status === 'FULFILLED') {
              onNotify('Thẻ RFID đã được kích hoạt thành công!')
            } else if (updated.status === 'PAID') {
              onNotify('Yêu cầu cấp thẻ thành công! Cảm ơn quý khách!')
            }
          }
        })
        .catch(() => undefined)
    }, 3000)
    return () => window.clearInterval(timer)
  }, [open, request, onNotify, refreshRelated])

  if (!open) return null

  const hasExistingPlates = existingPlates.length > 0
  const normalizedPlates = Array.from(
    new Set(plateInputs.map(normalizeLicensePlate).filter(Boolean))
  )
  const hasInvalidPlate = normalizedPlates.some((p) => !isLicensePlate(p))
  const effectivePlates = hasExistingPlates
    ? Array.from(new Set([...existingPlates, ...normalizedPlates]))
    : normalizedPlates

  const qrDataUrl =
    request?.qrPayload && qrState?.payload === request.qrPayload ? qrState.url : null
  const isPayos = request?.paymentMode === 'payos'
  const isMock = request?.paymentMode === 'mock'

  async function submitCreate(): Promise<void> {
    if (busy) return
    if (!hasExistingPlates && normalizedPlates.length < 1) {
      setError('Vui lòng nhập ít nhất 1 biển số xe.')
      return
    }
    if (hasInvalidPlate) {
      setError('Biển số xe phải đúng định dạng ví dụ: 30A-256.34')
      return
    }
    setError('')
    setBusy(true)
    try {
      const created = await managementWrite<CardRequestItem>('createCardRequest', {
        licensePlates: effectivePlates,
        packageId: packageId || packages[0]?.id || null,
        idempotencyKey: idemKeyRef.current
      })
      setRequest(created)
      await refreshRelated()
    } catch (err) {
      setError(unconfirmedWriteMessage(err) ?? 'Không tạo được yêu cầu cấp thẻ. Kiểm tra lại dữ liệu.')
    } finally {
      setBusy(false)
    }
  }

  async function submitPay(scenario: 'SUCCESS' | 'FAILURE'): Promise<void> {
    if (!request || busy) return
    setError('')
    setBusy(true)
    try {
      const updated = await managementWrite<CardRequestItem>('payCardRequest', {
        id: request.id,
        scenario
      })
      setRequest(updated)
      await refreshRelated()
      if (updated.status === 'FULFILLED') {
        onNotify('Thẻ RFID đã được kích hoạt thành công!')
      } else if (updated.status === 'PAID') {
        onNotify('Yêu cầu cấp thẻ thành công! Cảm ơn quý khách!')
      } else {
        setError('Thanh toán không thành công. Bạn có thể tạo yêu cầu mới để thử lại.')
      }
    } catch (err) {
      setError(unconfirmedWriteMessage(err) ?? 'Không xác nhận được thanh toán.')
    } finally {
      setBusy(false)
    }
  }

  async function submitReconcile(): Promise<void> {
    if (!request || busy) return
    setError('')
    setBusy(true)
    try {
      const updated = await managementWrite<CardRequestItem>('reconcileCardRequest', {
        id: request.id
      })
      setRequest(updated)
      await refreshRelated()
      if (updated.status === 'FULFILLED') {
        onNotify('Thẻ RFID đã được kích hoạt thành công!')
      } else if (updated.status === 'PAID') {
        onNotify('Yêu cầu cấp thẻ thành công! Cảm ơn quý khách!')
      } else {
        onNotify(`Đã kiểm tra trạng thái thanh toán: ${updated.status}.`)
      }
    } catch (err) {
      setError(unconfirmedWriteMessage(err) ?? 'Không kiểm tra được trạng thái thanh toán PayOS.')
    } finally {
      setBusy(false)
    }
  }

  async function copyQr(): Promise<void> {
    if (!request?.qrPayload) return
    try {
      await navigator.clipboard.writeText(request.qrPayload)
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
    if (!opened) onNotify('Không mở được trang thanh toán PayOS trên trình duyệt.')
  }

  function resetToForm(): void {
    setRequest(null)
    setError('')
    idemKeyRef.current = crypto.randomUUID()
  }

  const activePackageId = packageId || packages[0]?.id || ''

  return (
    <Modal
      open={open}
      title="Yêu cầu cấp thẻ RFID"
      onClose={onClose}
      footer={
        request?.status === 'PAID' || request?.status === 'FULFILLED' ? (
          <Button onClick={onClose}>Hoàn tất</Button>
        ) : request?.status === 'PENDING' ? (
          <>
            <Button variant="outline" onClick={onClose}>
              Đóng
            </Button>
            {isPayos && (
              <Button
                variant="outline"
                loading={busy}
                disabled={busy}
                icon={<RefreshCw size={14} />}
                onClick={() => void submitReconcile()}
              >
                Kiểm tra thanh toán
              </Button>
            )}
            {isMock && (
              <>
                <Button
                  variant="danger"
                  loading={busy}
                  disabled={busy}
                  onClick={() => void submitPay('FAILURE')}
                >
                  Thanh toán thất bại
                </Button>
                <Button loading={busy} disabled={busy} onClick={() => void submitPay('SUCCESS')}>
                  Xác nhận thanh toán thành công
                </Button>
              </>
            )}
          </>
        ) : request?.status === 'FAILED' ? (
          <>
            <Button variant="outline" onClick={onClose}>
              Đóng
            </Button>
            <Button onClick={resetToForm}>Thử lại</Button>
          </>
        ) : (
          <>
            <Button variant="outline" onClick={onClose}>
              Hủy
            </Button>
            <Button
              loading={busy}
              disabled={busy || (!hasExistingPlates && normalizedPlates.length < 1)}
              icon={<ArrowRight size={15} />}
              onClick={() => void submitCreate()}
            >
              Tiếp tục thanh toán
            </Button>
          </>
        )
      }
    >
      <div className="management-form">
        {error && (
          <div role="alert" className="ds-banner" data-tone="danger">
            <span>{error}</span>
          </div>
        )}

        {request?.status === 'PAID' || request?.status === 'FULFILLED' ? (
          <div
            role="status"
            style={{
              display: 'grid',
              gap: 10,
              justifyItems: 'center',
              textAlign: 'center',
              padding: '12px 4px'
            }}
          >
            <CheckCircle2 size={44} color="var(--ds-success, #0f766e)" aria-hidden="true" />
            <h3 style={{ margin: 0 }}>
              {request.status === 'FULFILLED'
                ? 'Thẻ RFID đã được kích hoạt!'
                : 'Yêu cầu cấp thẻ thành công!'}
            </h3>
            <p style={{ margin: 0, fontWeight: 600, fontSize: '1.05rem' }}>Cảm ơn quý khách!</p>
            {request.status === 'FULFILLED' ? (
              <p className="ds-hint" style={{ margin: 0 }}>
                {request.assignedCardUid ? (
                  <>
                    Thẻ <strong className="ws-mono">{request.assignedCardUid}</strong> đã sẵn sàng
                    sử dụng, không cần thanh toán thêm.
                  </>
                ) : (
                  'Thẻ đã sẵn sàng sử dụng, không cần thanh toán thêm.'
                )}
              </p>
            ) : (
              <p className="ds-hint" style={{ margin: 0 }}>
                Đã thanh toán gói <strong>{request.packageCode}</strong>. Khi quản trị viên gán
                thẻ, thẻ sẽ tự động kích hoạt ngay mà không cần thanh toán lại.
              </p>
            )}
            <p className="ds-hint" style={{ margin: 0 }}>
              Biển số xe đã đăng ký:{' '}
              <strong className="ws-mono">{request.licensePlates.join(', ')}</strong>
            </p>
            <p className="ds-hint" style={{ margin: 0 }}>
              Số tiền đã thanh toán:{' '}
              <strong className="ws-mono">
                {formatMoney(request.amountVnd, request.currency)}
              </strong>
            </p>
          </div>
        ) : request?.status === 'PENDING' ? (
          <>
            <div className="ds-banner" data-tone={isPayos ? 'info' : 'warning'}>
              <span>
                {isPayos
                  ? 'Quét mã QR PayOS hoặc mở trang thanh toán PayOS. Hệ thống tự động cập nhật khi thanh toán thành công.'
                  : 'Thanh toán mô phỏng (mock) · Hoàn tất để xác nhận yêu cầu cấp thẻ.'}
              </span>
            </div>
            {qrDataUrl && (
              <div style={{ display: 'flex', justifyContent: 'center', padding: '4px 0' }}>
                <img
                  src={qrDataUrl}
                  width={220}
                  height={220}
                  alt={isPayos ? 'Mã QR thanh toán PayOS' : 'Mã QR thanh toán mô phỏng'}
                  style={{ borderRadius: 8, background: '#fff', padding: 6 }}
                />
              </div>
            )}
            {request.checkoutUrl && /^https:\/\//.test(request.checkoutUrl) && (
              <div style={{ display: 'flex', justifyContent: 'center' }}>
                <Button
                  size="sm"
                  icon={<ExternalLink size={14} />}
                  onClick={() => void openCheckout(request.checkoutUrl!)}
                >
                  Mở trang thanh toán PayOS
                </Button>
              </div>
            )}
            <dl className="ws-kv">
              <dt>Biển số xe</dt>
              <dd className="ws-mono">{request.licensePlates.join(', ')}</dd>
              <dt>Gói đăng ký</dt>
              <dd>{request.packageCode}</dd>
              <dt>Số tiền</dt>
              <dd className="ws-mono">{formatMoney(request.amountVnd, request.currency)}</dd>
              <dt>Chế độ</dt>
              <dd>{isPayos ? 'PayOS (thật)' : 'Mock (mô phỏng)'}</dd>
              <dt>Trạng thái</dt>
              <dd>
                <Badge tone="warning">{request.status}</Badge>
              </dd>
              {request.qrPayload && (
                <>
                  <dt>Chuỗi QR</dt>
                  <dd style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <code className="ws-mono">{request.qrPayload}</code>
                    <Button
                      size="sm"
                      variant="outline"
                      icon={<Copy size={13} />}
                      onClick={() => void copyQr()}
                    >
                      Sao chép
                    </Button>
                  </dd>
                </>
              )}
            </dl>
          </>
        ) : (
          <>
            {hasExistingPlates ? (
              <div className="ds-banner" data-tone="info">
                <span>
                  Bạn đã có biển số xe đã đăng ký:{' '}
                  <strong className="ws-mono">{existingPlates.join(', ')}</strong>. Bạn không cần
                  nhập lại biển số xe khi yêu cầu cấp thẻ.
                </span>
              </div>
            ) : (
              <>
                <p className="ds-hint" style={{ margin: 0 }}>
                  Nhập ít nhất 1 biển số xe của bạn và tiến hành thanh toán để hoàn tất yêu cầu cấp
                  thẻ RFID.
                </p>
                {plateInputs.map((plate, index) => (
                  <div
                    key={index}
                    style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}
                  >
                    <div style={{ flex: 1 }}>
                      <Input
                        label={index === 0 ? 'Biển số xe 1 (bắt buộc)' : `Biển số xe ${index + 1}`}
                        required={index === 0}
                        value={plate}
                        maxLength={20}
                        placeholder="VD: 30A-256.34"
                        error={
                          plate.trim().length > 0 && !isLicensePlate(plate)
                            ? 'Biển số xe phải đúng định dạng ví dụ: 30A-256.34'
                            : undefined
                        }
                        onChange={(e) => {
                          const next = [...plateInputs]
                          next[index] = e.target.value
                          setPlateInputs(next)
                          if (error) setError('')
                        }}
                      />
                    </div>
                    {plateInputs.length > 1 && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        aria-label={`Xóa biển số ${index + 1}`}
                        icon={<Trash2 size={14} />}
                        onClick={() => setPlateInputs(plateInputs.filter((_, i) => i !== index))}
                      >
                        Xóa
                      </Button>
                    )}
                  </div>
                ))}
                <div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={plateInputs.length >= 20}
                    icon={<Plus size={14} />}
                    onClick={() => setPlateInputs([...plateInputs, ''])}
                  >
                    Thêm biển số xe
                  </Button>
                </div>
              </>
            )}
            {packages.length > 0 && (
              <Select
                label="Gói đăng ký & thanh toán"
                value={activePackageId}
                onChange={(e) => setPackageId(e.target.value)}
                options={packages.map((p) => ({
                  value: p.id,
                  label: `${p.code} — ${p.name} (${p.durationDays} ngày · ${formatMoney(p.priceVnd, p.currency)})`
                }))}
              />
            )}
          </>
        )}
      </div>
    </Modal>
  )
}
