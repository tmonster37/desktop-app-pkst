import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { resolvePreviewUrl } from '../../src/main/native/cameraPreview'
import { CameraPreviewPanel } from '../../src/renderer/src/components/CameraPreviewPanel'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('CameraPreview helper & panel', () => {
  it('resolves loopback preview URLs and rejects remote hosts', () => {
    expect(resolvePreviewUrl()).toBe('http://127.0.0.1:18357/preview')
    expect(resolvePreviewUrl('http://localhost:18357/scan')).toBe('http://localhost:18357/preview')
    expect(resolvePreviewUrl('http://127.0.0.1:19999/scan')).toBe('http://127.0.0.1:19999/preview')
    expect(resolvePreviewUrl('http://example.com:18357/scan')).toBe('http://127.0.0.1:18357/preview')
    expect(resolvePreviewUrl('https://127.0.0.1:18357/scan')).toBe('http://127.0.0.1:18357/preview')
    expect(resolvePreviewUrl('http://host.docker.internal:18357/scan')).toBe(
      'http://127.0.0.1:18357/preview'
    )
  })

  it('renders recognized plate, copies it, and toggles pause/resume', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText }
    })
    const getCameraPreview = vi.fn().mockResolvedValue({
      ok: true,
      imageDataUrl: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
      result: '30F71578',
      plate: '30F71578',
      boxes: [{ x1: 10, y1: 20, x2: 180, y2: 90, confidence: 0.92 }],
      width: 640,
      height: 360,
      inferenceMs: 210,
      capturedAt: '2026-12-23T01:40:00Z',
      busy: false
    })
    vi.stubGlobal('parkingDesktop', {
      native: { getCameraPreview }
    })

    const onNotify = vi.fn()
    const onClose = vi.fn()
    render(<CameraPreviewPanel onClose={onClose} onNotify={onNotify} />)

    await waitFor(() => expect(screen.getByText('30F71578')).toBeInTheDocument())
    expect(screen.getByText('Đã nhận diện')).toBeInTheDocument()
    expect(screen.getByText('92%')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Sao chép biển số/i }))
    await waitFor(() => expect(writeText).toHaveBeenCalledWith('30F71578'))
    expect(onNotify).toHaveBeenCalledWith('Đã sao chép biển số 30F71578.')

    fireEvent.click(screen.getByRole('button', { name: /Tạm dừng/i }))
    expect(screen.getByRole('button', { name: /Tiếp tục/i })).toBeInTheDocument()
    expect(screen.getByText('TẠM DỪNG')).toBeInTheDocument()
  })

  it('shows a clean offline state when worker is unreachable', async () => {
    const getCameraPreview = vi.fn().mockResolvedValue({
      ok: false,
      reason: 'offline',
      message: 'Không kết nối được worker Camera AI tại 127.0.0.1:18357.'
    })
    vi.stubGlobal('parkingDesktop', {
      native: { getCameraPreview }
    })

    render(<CameraPreviewPanel onClose={vi.fn()} onNotify={vi.fn()} />)

    await waitFor(() =>
      expect(screen.getByText('Chưa kết nối được Camera AI')).toBeInTheDocument()
    )
    expect(
      screen.getByText('Không kết nối được worker Camera AI tại 127.0.0.1:18357.')
    ).toBeInTheDocument()
  })
})
