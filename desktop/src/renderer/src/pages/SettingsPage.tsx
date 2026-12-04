import { useOutletContext } from 'react-router'
import { Card, Badge } from '../components/ui/Display'
import { PageHeader } from '../components/ui/Extras'
import { ThemeToggle } from '../components/ui/ThemeToggle'
import { backendStatus, type LayoutContext } from '../layout/layoutPreferences'
import { routes } from '../routes/routeConfig'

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
      <Card title="Thông tin ứng dụng">
        <dl className="shell-settings-info">
          <div>
            <dt>Phiên bản</dt>
            <dd>{layout.version ?? 'Chưa rõ'}</dd>
          </div>
          <div>
            <dt>Môi trường</dt>
            <dd>{import.meta.env.DEV ? 'Phát triển' : 'Ứng dụng cục bộ'}</dd>
          </div>
          <div>
            <dt>Backend</dt>
            <dd>
              <Badge tone="neutral">{backendStatus}</Badge>
            </dd>
          </div>
        </dl>
      </Card>
    </div>
  )
}
