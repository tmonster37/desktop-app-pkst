import { useState } from 'react'
import { Button, Input, LoadingSpinner, Select, type ButtonVariant } from './components/ui/Controls'
import { DataTable, type Column, type TableState } from './components/ui/DataTable'
import { Card, StatCard, StatusIndicator, type DisplayStatus } from './components/ui/Display'
import {
  ConfirmDialog,
  PageHeader,
  Pagination,
  SearchInput,
  Skeleton,
  Toast,
  Tooltip
} from './components/ui/Extras'
import { ThemeToggle } from './components/ui/ThemeToggle'
import type { useTheme } from './components/ui/useTheme'
import './styles/showcase.css'

type Slot = { code: string; area: string; status: DisplayStatus }

const slots: Slot[] = [
  { code: 'A-01', area: 'Khu A', status: 'available' },
  { code: 'A-02', area: 'Khu A', status: 'occupied' },
  { code: 'B-01', area: 'Khu B', status: 'unknown' },
  { code: 'B-02', area: 'Khu B', status: 'available' },
  { code: 'C-01', area: 'Khu C', status: 'occupied' },
  { code: 'C-02', area: 'Khu C', status: 'unknown' }
]

const columns: Column<Slot>[] = [
  {
    id: 'code',
    header: 'Vị trí',
    cell: (slot) => <strong className="demo-code">{slot.code}</strong>
  },
  { id: 'area', header: 'Khu vực', cell: (slot) => slot.area },
  { id: 'status', header: 'Trạng thái', cell: (slot) => <StatusIndicator status={slot.status} /> }
]
const views = [
  ['data', 'Dữ liệu'],
  ['loading', 'Đang tải'],
  ['empty', 'Trống'],
  ['error', 'Lỗi']
] as const
type View = (typeof views)[number][0]

const actions: [ButtonVariant, string][] = [
  ['primary', 'Chính'],
  ['secondary', 'Phụ'],
  ['outline', 'Viền'],
  ['ghost', 'Gọn'],
  ['danger', 'Xóa']
]
const samples = [
  ['primary', 'Chính', '#4F46E5'],
  ['success', 'Thành công', '#16A34A'],
  ['warning', 'Cảnh báo', '#D97706'],
  ['danger', 'Nguy hiểm', '#DC2626'],
  ['info', 'Thông tin', '#2563EB']
] as const
const statusSamples: DisplayStatus[] = [
  'available',
  'occupied',
  'online',
  'offline',
  'active',
  'expired',
  'locked',
  'unknown'
]

export default function ComponentShowcase({
  theme,
  setTheme
}: ReturnType<typeof useTheme>): React.JSX.Element {
  const [view, setView] = useState<View>('data')
  const [dialog, setDialog] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const filtered = slots.filter(({ code }) =>
    code.toLowerCase().includes(query.trim().toLowerCase())
  )
  const pageSize = 3
  const state: TableState =
    view === 'loading'
      ? { kind: 'loading' }
      : view === 'error'
        ? {
            kind: 'error',
            message: 'Lỗi được mô phỏng cho bản xem thử.',
            retry: () => setView('data')
          }
        : { kind: 'ready' }

  return (
    <div className="demo-shell">
      <aside className="demo-sidebar">
        <div className="demo-brand">
          <span className="demo-mark" aria-hidden="true">
            P
          </span>
          <div>
            <strong>MAIN</strong>
            <span>SMART PARKING</span>
          </div>
        </div>
        <nav aria-label="Mục trình diễn">
          <a href="#overview">
            <span className="demo-nav-icon" aria-hidden="true">
              ▦
            </span>
            Tổng quan
          </a>
          <a href="#examples">
            <span className="demo-nav-icon" aria-hidden="true">
              ⊞
            </span>
            Thành phần
          </a>
          <a href="#foundations">
            <span className="demo-nav-icon" aria-hidden="true">
              ◫
            </span>
            Kiểu giao diện
          </a>
        </nav>
        <div className="demo-sidebar-note">
          <span className="ds-dot" />
          Dữ liệu minh họa
        </div>
      </aside>
      <main className="demo-workspace" id="overview">
        <header className="demo-topbar">
          <span>
            MAIN Smart Parking{' '}
            <span className="demo-slash" aria-hidden="true">
              /
            </span>{' '}
            Desktop
          </span>
          <ThemeToggle idPrefix="theme" value={theme} onChange={setTheme} />
        </header>

        <div className="demo-body">
          <PageHeader
            title="Bộ giao diện"
            description="Thử màu sắc, trạng thái và thành phần dùng chung cho ứng dụng quản lý bãi đỗ."
            actions={
              <Button
                id="open-dialog"
                variant="outline"
                icon={<span className="demo-outline-icon" />}
                onClick={() => setDialog(true)}
              >
                Thử hộp thoại
              </Button>
            }
          />
          <div className="demo-stats">
            <StatCard
              title="Còn chỗ"
              value="02"
              icon="○"
              tone="success"
              description="Vị trí có thể nhận xe"
            />
            <StatCard
              title="Đã đỗ"
              value="02"
              icon="▣"
              tone="info"
              description="Vị trí đang có xe"
            />
            <StatCard
              title="Chưa xác định"
              value="02"
              icon="—"
              tone="warning"
              description="Vị trí chưa có tín hiệu"
            />
          </div>

          <section className="demo-grid" id="examples" aria-label="Thành phần dùng chung">
            <Card
              title="Vị trí đỗ xe"
              description="Bảng mẫu với bốn trạng thái."
              className="demo-table-card"
              header={<Tooltip label="Thông tin bảng" text="Tìm theo mã vị trí, ví dụ A-01." />}
              footer={
                <>
                  <span>
                    {view === 'data' ? `${filtered.length} vị trí mẫu` : 'Trạng thái mẫu'}
                  </span>
                  {view === 'data' && (
                    <Pagination
                      page={page}
                      pageCount={Math.ceil(filtered.length / pageSize)}
                      onChange={setPage}
                    />
                  )}
                </>
              }
            >
              <div className="demo-table-controls" aria-label="Trạng thái bảng" role="group">
                {views.map(([key, label]) => (
                  <Button
                    key={key}
                    id={`view-${key}`}
                    size="sm"
                    variant={view === key ? 'secondary' : 'ghost'}
                    aria-pressed={view === key}
                    onClick={() => setView(key)}
                  >
                    {label}
                  </Button>
                ))}
              </div>
              {view === 'data' && (
                <SearchInput
                  label="Tìm theo mã vị trí"
                  id="slot-search"
                  value={query}
                  placeholder="Ví dụ A-01"
                  onChange={(event) => {
                    setQuery(event.target.value)
                    setPage(1)
                  }}
                />
              )}
              <div id="slot-table">
                <DataTable
                  caption="Vị trí đỗ xe mẫu"
                  columns={columns}
                  rows={
                    view === 'empty' ? [] : filtered.slice((page - 1) * pageSize, page * pageSize)
                  }
                  rowKey={(slot) => slot.code}
                  state={state}
                />
              </div>
            </Card>
            <Card
              title="Điều khiển"
              description="Thử trường nhập và các kiểu nút."
              className="demo-controls"
            >
              <Input
                label="Mã vị trí"
                defaultValue="A-01"
                placeholder="Nhập mã"
                prefix="#"
                required
              />
              <Select
                label="Khu vực"
                placeholder="Chọn khu vực"
                options={[
                  { value: 'a', label: 'Khu A' },
                  { value: 'b', label: 'Khu B' },
                  { value: 'c', label: 'Khu C', disabled: true }
                ]}
              />
              <Input
                label="Biển số xe"
                required
                error="Vui lòng nhập biển số."
                placeholder="30A-123.45"
                id="plate-example"
              />
              <div className="demo-tags">
                {actions.map(([variant, label]) => (
                  <Button
                    key={variant}
                    size="sm"
                    variant={variant}
                    onClick={() => setFeedback(`Đã thử nút ${label.toLowerCase()}.`)}
                  >
                    {label}
                  </Button>
                ))}
                <Button size="sm" variant="outline" disabled>
                  Vô hiệu
                </Button>
                <Button size="sm" loading>
                  Đang xử lý
                </Button>
              </div>
              <Toast message={feedback} onDismiss={() => setFeedback('')} />
            </Card>
          </section>

          <section className="demo-grid" id="foundations" aria-label="Kiểu giao diện">
            <Card title="Màu và kiểu chữ" description="Biến CSS dùng chung cho giao diện.">
              <div className="demo-swatches">
                {samples.map(([name, label, hex]) => (
                  <div key={name} className="demo-swatch">
                    <span className="demo-swatch-color" data-sample={name} />
                    <strong>{label}</strong>
                    <code>{hex}</code>
                  </div>
                ))}
              </div>
              <div className="demo-type">
                <span>Tiêu đề</span>
                <strong>Vị trí đỗ xe</strong>
                <span>Nội dung</span>
                <p>Đọc rõ thông tin trong bảng và biểu mẫu.</p>
              </div>
            </Card>
            <Card title="Trạng thái và khoảng cách">
              <div className="demo-tags">
                {statusSamples.map((status) => (
                  <StatusIndicator key={status} status={status} />
                ))}
              </div>
              <div className="demo-space" aria-label="Thang khoảng cách pixel">
                {[4, 8, 12, 16, 24, 32, 48, 64].map((space) => (
                  <span key={space} data-space={space}>
                    <i aria-hidden="true" />
                    {space}
                  </span>
                ))}
              </div>
              <div className="demo-inline">
                <LoadingSpinner />
                Đang tải <StatCard title="Đang đồng bộ" value="0" loading />
                <Skeleton />
              </div>
            </Card>
          </section>
        </div>
      </main>
      <ConfirmDialog
        open={dialog}
        title="Xác nhận thao tác"
        description="Ví dụ hộp thoại xác nhận."
        onClose={() => setDialog(false)}
        onConfirm={() => {
          setFeedback('Đã xác nhận thao tác minh họa.')
          setDialog(false)
        }}
      >
        <p>Thao tác thử chỉ thay đổi phản hồi trên màn hình này.</p>
      </ConfirmDialog>
    </div>
  )
}
