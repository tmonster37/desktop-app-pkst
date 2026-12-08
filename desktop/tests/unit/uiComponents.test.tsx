import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Button, Input, Select } from '../../src/renderer/src/components/ui/Controls'
import { DataTable } from '../../src/renderer/src/components/ui/DataTable'
import {
  EmptyState,
  ErrorState,
  StatCard,
  StatusIndicator
} from '../../src/renderer/src/components/ui/Display'
import {
  ConfirmDialog,
  Pagination,
  SearchInput
} from '../../src/renderer/src/components/ui/Extras'
import {
  LastUpdatedText,
  LiveStatusBadge,
  StaleDataWarning
} from '../../src/renderer/src/components/MonitoringStatus'
import { ParkingMap, SlotStatus, type Slot } from '../../src/renderer/src/pages/parking/ParkingMap'

describe('UI Design System & Domain Components', () => {
  it('handles Button disabled and loading states safely', () => {
    const onClick = vi.fn()
    const { rerender } = render(<Button onClick={onClick}>Lưu thay đổi</Button>)
    fireEvent.click(screen.getByRole('button', { name: 'Lưu thay đổi' }))
    expect(onClick).toHaveBeenCalledTimes(1)

    rerender(
      <Button loading onClick={onClick}>
        Lưu thay đổi
      </Button>
    )
    const busyButton = screen.getByRole('button', { name: /Lưu thay đổi/i })
    expect(busyButton).toBeDisabled()
    expect(busyButton).toHaveAttribute('aria-busy', 'true')
    fireEvent.click(busyButton)
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('binds labels, hints, and error states on Input, Select, and SearchInput', () => {
    const onSelectChange = vi.fn()
    render(
      <>
        <Input label="Tên đăng nhập" hint="3–50 ký tự" error="Không được để trống" />
        <SearchInput label="Tìm UID" placeholder="Nhập UID" />
        <Select
          label="Trạng thái"
          value="ACTIVE"
          onChange={(e) => onSelectChange(e.currentTarget.value)}
          options={[
            { value: 'ACTIVE', label: 'Hoạt động' },
            { value: 'BLOCKED', label: 'Bị khóa' }
          ]}
        />
      </>
    )

    const input = screen.getByLabelText('Tên đăng nhập')
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByText('Không được để trống')).toBeInTheDocument()
    expect(screen.getByLabelText('Tìm UID')).toHaveAttribute('type', 'search')

    fireEvent.change(screen.getByLabelText('Trạng thái'), { target: { value: 'BLOCKED' } })
    expect(onSelectChange).toHaveBeenCalledWith('BLOCKED')
  })

  it('renders DataTable ready, loading, error retry, empty, and Pagination states', () => {
    const onRetry = vi.fn()
    const onPageChange = vi.fn()
    const cols = [{ id: 'code', header: 'Mã', cell: (r: { id: string; name: string }) => r.name }]

    const { rerender } = render(
      <DataTable
        caption="Bảng thiết bị"
        columns={cols}
        rows={[]}
        rowKey={(r) => r.id}
        state={{ kind: 'error', message: 'Mất kết nối', retry: onRetry }}
      />
    )
    expect(screen.getByRole('alert')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
    expect(onRetry).toHaveBeenCalledTimes(1)

    rerender(
      <DataTable
        caption="Bảng thiết bị"
        columns={cols}
        rows={[]}
        rowKey={(r) => r.id}
        state={{ kind: 'ready' }}
        empty={<EmptyState title="Không có bản ghi" />}
      />
    )
    expect(screen.getByText('Không có bản ghi')).toBeInTheDocument()

    rerender(<Pagination page={2} pageCount={4} onChange={onPageChange} />)
    expect(screen.getByText('Trang 2/4')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Sau' }))
    expect(onPageChange).toHaveBeenCalledWith(3)
  })

  it('renders ConfirmDialog modal actions and Display primitives cleanly', () => {
    HTMLDialogElement.prototype.showModal = vi.fn(function mockShowModal(this: HTMLDialogElement) {
      this.setAttribute('open', '')
    })
    HTMLDialogElement.prototype.close = vi.fn(function mockClose(this: HTMLDialogElement) {
      this.removeAttribute('open')
    })

    const onConfirm = vi.fn()
    const onClose = vi.fn()
    render(
      <>
        <StatCard title="Tổng vị trí" value={3} />
        <StatusIndicator status="online" />
        <ErrorState title="Lỗi kiểm tra" />
        <ConfirmDialog open title="Xác nhận khóa" onClose={onClose} onConfirm={onConfirm}>
          <p>Bạn có chắc chắn muốn khóa thẻ?</p>
        </ConfirmDialog>
      </>
    )

    expect(screen.getByText('Tổng vị trí')).toBeInTheDocument()
    expect(screen.getByText('Trực tuyến')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Xác nhận' }))
    expect(onConfirm).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: 'Hủy' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('renders ParkingMap slots, selection state, and MonitoringStatus indicators', () => {
    const onSelect = vi.fn()
    const slots: Slot[] = [
      { slotId: 'S1', state: 'FREE', reportedState: 'FREE', reportedAt: '2026-12-08T10:00:00Z' },
      { slotId: 'S2', state: 'OCCUPIED', reportedState: 'OCCUPIED', reportedAt: '2026-12-08T10:00:00Z' },
      { slotId: 'S3', state: 'UNKNOWN', reportedState: 'FREE', reportedAt: null }
    ]

    render(
      <>
        <ParkingMap
          slots={slots}
          visibleIds={new Set(['S1', 'S2', 'S3'])}
          selectedId="S2"
          onSelect={onSelect}
        />
        <SlotStatus state="UNKNOWN" />
        <LiveStatusBadge state="live" intervalMs={3000} />
        <LiveStatusBadge state="denied" />
        <LastUpdatedText fetchedAt={Date.UTC(2026, 11, 8, 10, 0, 0)} sensorAt={null} />
        <StaleDataWarning isError={true} isStale={true} hasSnapshot={true} />
        <StaleDataWarning isError={false} isStale={false} recentlyRestored={true} hasSnapshot={true} />
      </>
    )

    const s1Button = screen.getByRole('button', { name: /S1/i })
    const s2Button = screen.getByRole('button', { name: /S2/i })
    expect(s2Button).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(s1Button)
    expect(onSelect).toHaveBeenCalledWith('S1')

    expect(screen.getByText('Đang giám sát · 3s')).toBeInTheDocument()
    expect(screen.getByText('Không có quyền')).toBeInTheDocument()
    expect(
      screen.getByText(
        /Không thể cập nhật\. Trạng thái hiện tại chưa được xác minh\. Đang giữ dữ liệu thành công gần nhất\./i
      )
    ).toBeInTheDocument()
    expect(screen.getByText(/Đã khôi phục kết nối máy chủ/i)).toBeInTheDocument()
  })
})
