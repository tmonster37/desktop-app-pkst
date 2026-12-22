import { useCallback, useEffect, useRef, useState } from 'react'
import { Camera, Copy, Pause, Play, RefreshCw, X } from 'lucide-react'
import type { CameraPreviewError, CameraPreviewSuccess } from '../../../shared/nativeTypes'
import { useNativeStore } from '../stores/nativeStore'
import { Badge } from './ui/Display'
import { Button } from './ui/Controls'

const POLL_DELAY_MS = 450

function describeStatus(
  frame: CameraPreviewSuccess | null,
  error: CameraPreviewError | null
): { label: string; tone: 'success' | 'warning' | 'danger' | 'neutral' } {
  if (error) return { label: 'Chưa kết nối camera', tone: 'danger' }
  if (!frame) return { label: 'Đang khởi tạo...', tone: 'neutral' }
  if (frame.busy) return { label: 'Camera đang quét cổng', tone: 'warning' }
  if (frame.plate) return { label: 'Đã nhận diện', tone: 'success' }
  if (frame.result === 'PLATE_AMBIGUOUS') return { label: 'Có nhiều biển số', tone: 'warning' }
  if (frame.result === 'CAMERA_UNAVAILABLE') return { label: 'Không có tín hiệu hình', tone: 'danger' }
  return { label: 'Không đọc được biển số', tone: 'neutral' }
}

function formatClock(iso: string | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return new Intl.DateTimeFormat('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
    timeZone: 'Asia/Ho_Chi_Minh'
  }).format(d)
}

export function CameraPreviewPanel({
  onClose,
  onNotify
}: {
  onClose: () => void
  onNotify: (message: string) => void
}): React.JSX.Element {
  const windowHidden = useNativeStore((s) => s.windowHidden)
  const [streaming, setStreaming] = useState(true)
  const [documentHidden, setDocumentHidden] = useState(
    () => typeof document !== 'undefined' && document.hidden
  )
  const [frame, setFrame] = useState<CameraPreviewSuccess | null>(null)
  const [error, setError] = useState<CameraPreviewError | null>(null)
  const [loading, setLoading] = useState(false)
  const inFlightRef = useRef(false)
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  useEffect(() => {
    if (typeof document === 'undefined') return
    const handleVisibility = (): void => setDocumentHidden(document.hidden)
    document.addEventListener('visibilitychange', handleVisibility)
    return () => document.removeEventListener('visibilitychange', handleVisibility)
  }, [])

  const pullFrame = useCallback(async (manual = false): Promise<void> => {
    if (inFlightRef.current) return
    const getPreview = window.parkingDesktop?.native?.getCameraPreview
    if (!getPreview) {
      if (mountedRef.current) {
        setError({
          ok: false,
          reason: 'not-configured',
          message: 'Ứng dụng chưa hỗ trợ xem trước Camera AI.'
        })
      }
      return
    }
    inFlightRef.current = true
    if (manual && mountedRef.current) setLoading(true)
    try {
      const res = await getPreview()
      if (!mountedRef.current) return
      if (res.ok) {
        setFrame(res)
        setError(null)
      } else {
        setError(res)
      }
    } catch {
      if (mountedRef.current) {
        setError({
          ok: false,
          reason: 'offline',
          message: 'Không đọc được khung hình từ Camera AI.'
        })
      }
    } finally {
      inFlightRef.current = false
      if (manual && mountedRef.current) setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!streaming || windowHidden || documentHidden) return
    let cancelled = false
    let timer: number | undefined

    const tick = async (): Promise<void> => {
      await pullFrame(false)
      if (!cancelled) {
        timer = window.setTimeout(() => {
          void tick()
        }, POLL_DELAY_MS)
      }
    }

    void tick()
    return () => {
      cancelled = true
      if (timer !== undefined) window.clearTimeout(timer)
    }
  }, [streaming, windowHidden, documentHidden, pullFrame])

  const status = describeStatus(frame, error)
  const maxConfidence =
    frame && frame.boxes.length > 0
      ? Math.round(Math.max(...frame.boxes.map((b) => b.confidence)) * 100)
      : null

  async function copyPlate(): Promise<void> {
    if (!frame?.plate) return
    try {
      await navigator.clipboard.writeText(frame.plate)
      onNotify(`Đã sao chép biển số ${frame.plate}.`)
    } catch {
      onNotify('Không sao chép được biển số.')
    }
  }

  return (
    <section className="ws-panel camera-preview-card" aria-label="Xem trước Camera AI">
      <div className="camera-preview-header">
        <div className="camera-preview-title">
          <Camera size={16} aria-hidden="true" />
          <strong>Camera AI nhận diện biển số</strong>
          <Badge tone={streaming && !windowHidden && !documentHidden ? 'success' : 'neutral'}>
            {streaming && !windowHidden && !documentHidden ? 'LIVE' : 'TẠM DỪNG'}
          </Badge>
        </div>
        <div className="management-actions">
          <Button
            size="sm"
            variant="outline"
            icon={streaming ? <Pause size={14} /> : <Play size={14} />}
            onClick={() => setStreaming((prev) => !prev)}
          >
            {streaming ? 'Tạm dừng' : 'Tiếp tục'}
          </Button>
          <Button
            size="sm"
            variant="outline"
            icon={<RefreshCw size={14} />}
            loading={loading}
            onClick={() => void pullFrame(true)}
          >
            Quét 1 khung
          </Button>
          <Button
            size="sm"
            variant="outline"
            icon={<Copy size={14} />}
            disabled={!frame?.plate}
            onClick={() => void copyPlate()}
          >
            Sao chép biển số
          </Button>
          <Button size="sm" variant="ghost" icon={<X size={14} />} onClick={onClose}>
            Đóng
          </Button>
        </div>
      </div>

      <div className="camera-preview-grid">
        <div className="camera-preview-stage">
          {frame?.imageDataUrl && !error ? (
            <>
              <img
                src={frame.imageDataUrl}
                alt="Khung hình Camera AI kèm vùng nhận diện biển số"
                className="camera-preview-video"
              />
              <div className="camera-preview-hud">
                <span className="camera-preview-chip ws-mono">
                  {frame.busy ? 'Đang quét cổng' : `${frame.inferenceMs} ms`}
                </span>
                {frame.width > 0 && frame.height > 0 && (
                  <span className="camera-preview-chip ws-mono">
                    {frame.width}×{frame.height}
                  </span>
                )}
              </div>
            </>
          ) : (
            <div className="camera-preview-empty">
              <Camera size={28} aria-hidden="true" />
              <strong>{error ? 'Chưa kết nối được Camera AI' : 'Đang chờ khung hình...'}</strong>
              <p>
                {error
                  ? error.message
                  : frame?.result === 'CAMERA_UNAVAILABLE'
                    ? 'Webcam chưa trả khung hình mới. Kiểm tra kết nối camera.'
                    : 'Đang lấy hình ảnh từ worker AI cục bộ (127.0.0.1:18357).'}
              </p>
            </div>
          )}
        </div>

        <aside className="camera-preview-sidebar">
          <div className="camera-preview-readout">
            <span className="camera-preview-label">Biển số đọc được</span>
            <div className={`camera-preview-plate ws-mono${frame?.plate ? ' is-detected' : ''}`}>
              {frame?.plate ?? '—'}
            </div>
            <Badge tone={status.tone}>{status.label}</Badge>
          </div>

          <dl className="camera-preview-meta">
            <div>
              <dt>Vùng phát hiện</dt>
              <dd className="ws-mono">{frame ? frame.boxes.length : '—'}</dd>
            </div>
            <div>
              <dt>Độ tin cậy cao nhất</dt>
              <dd className="ws-mono">{maxConfidence !== null ? `${maxConfidence}%` : '—'}</dd>
            </div>
            <div>
              <dt>Độ trễ suy luận</dt>
              <dd className="ws-mono">{frame ? `${frame.inferenceMs} ms` : '—'}</dd>
            </div>
            <div>
              <dt>Cập nhật lúc</dt>
              <dd className="ws-mono">{formatClock(frame?.capturedAt)}</dd>
            </div>
          </dl>

          <p className="ds-hint">
            Đặt 1 biển số rõ nét, thẳng khung và đủ sáng để dễ canh góc khi demo. Khung hình chỉ xử
            lý trên RAM, không lưu xuống đĩa.
          </p>
        </aside>
      </div>
    </section>
  )
}
