import { useOutletContext } from 'react-router'
import { Card } from '../components/ui/Display'
import { PageHeader } from '../components/ui/Extras'
import { ThemeToggle } from '../components/ui/ThemeToggle'
import type { LayoutContext } from '../layout/layoutPreferences'
import { routes } from '../routes/routeConfig'
import { BackendConnectionCard } from './BackendConnectionCard'

export function SettingsPage(): React.JSX.Element {
  const layout = useOutletContext<LayoutContext>()

  return (
    <div className="shell-page">
      <PageHeader title={routes.settings.title} description={routes.settings.description} />
      <Card title="Giao diện" description="Tùy chọn được lưu trên thiết bị này.">
        <div className="shell-settings-row">
          <div>
            <strong>Màu giao diện</strong>
            <p>Chọn chế độ sáng, tối hoặc theo hệ thống.</p>
          </div>
          <ThemeToggle idPrefix="settings-theme" value={layout.theme} onChange={layout.setTheme} />
        </div>
        <div className="shell-settings-row">
          <label htmlFor="settings-sidebar">
            <strong>Thu gọn thanh bên</strong>
            <p>Chỉ hiển thị biểu tượng trong menu.</p>
          </label>
          <input
            type="checkbox"
            id="settings-sidebar"
            checked={layout.collapsed}
            onChange={(event) => layout.setCollapsed(event.currentTarget.checked)}
          />
        </div>
      </Card>
      <BackendConnectionCard connection={layout.backend} />
      <Card
        title="Giám sát và tính năng Windows"
        description="Các tính năng dự kiến trong roadmap; chưa có tùy chọn runtime để lưu."
      >
        <dl className="shell-settings-info">
          <div>
            <dt>Tự làm mới dữ liệu</dt>
            <dd>Day 13 · Chưa bật</dd>
          </div>
          <div>
            <dt>Thông báo và system tray</dt>
            <dd>Day 14 · Chưa bật</dd>
          </div>
        </dl>
      </Card>
      <Card title="Thông tin ứng dụng">
        <dl className="shell-settings-info">
          <div>
            <dt>Phiên bản</dt>
            <dd>{layout.version ?? 'Chưa rõ'}</dd>
          </div>
          <div>
            <dt>Tên ứng dụng</dt>
            <dd>MAIN Smart Parking</dd>
          </div>
          <div>
            <dt>Nền tảng</dt>
            <dd>{navigator.platform}</dd>
          </div>
          <div>
            <dt>Môi trường</dt>
            <dd>{import.meta.env.DEV ? 'Phát triển' : 'Ứng dụng cục bộ'}</dd>
          </div>
        </dl>
      </Card>
    </div>
  )
}
