import { useState, type KeyboardEvent } from 'react'
import { Activity, Info, Palette, RotateCcw, Server, Shield } from 'lucide-react'
import { useOutletContext } from 'react-router'
import { useAuth } from '../auth/authStore'
import { Button, Select } from '../components/ui/Controls'
import { Badge, Card } from '../components/ui/Display'
import { PageHeader, Toast } from '../components/ui/Extras'
import { ThemeToggle } from '../components/ui/ThemeToggle'
import type { LayoutContext } from '../layout/layoutPreferences'
import { routes } from '../routes/routeConfig'
import {
  useMonitoringStore,
  type ParkingIntervalMs,
  type SecondaryIntervalMs
} from '../stores/monitoringStore'
import { BackendConnectionCard } from './BackendConnectionCard'

type SettingsTab = 'appearance' | 'monitoring' | 'connection' | 'account' | 'about'

const tabs: Array<{ id: SettingsTab; label: string; icon: typeof Palette }> = [
  { id: 'appearance', label: 'Giao diện', icon: Palette },
  { id: 'monitoring', label: 'Giám sát trực tiếp', icon: Activity },
  { id: 'connection', label: 'Kết nối backend', icon: Server },
  { id: 'account', label: 'Tài khoản & Phiên', icon: Shield },
  { id: 'about', label: 'Giới thiệu', icon: Info }
]

export function SettingsPage(): React.JSX.Element {
  const layout = useOutletContext<LayoutContext>()
  const { session, logout } = useAuth()
  const [activeTab, setActiveTab] = useState<SettingsTab>('appearance')
  function moveTab(event: KeyboardEvent<HTMLButtonElement>, index: number): void {
    const targetByKey: Partial<Record<string, number>> = {
      ArrowRight: (index + 1) % tabs.length,
      ArrowLeft: (index + tabs.length - 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1
    }
    const next = targetByKey[event.key]
    if (next === undefined) return
    event.preventDefault()
    const target = tabs[next].id
    setActiveTab(target)
    document.getElementById('tab-' + target)?.focus()
  }

  const [toast, setToast] = useState<string | null>(null)

  const autoRefresh = useMonitoringStore((state) => state.autoRefresh)
  const parkingIntervalMs = useMonitoringStore((state) => state.parkingIntervalMs)
  const deviceIntervalMs = useMonitoringStore((state) => state.deviceIntervalMs)
  const activityIntervalMs = useMonitoringStore((state) => state.activityIntervalMs)
  const setAutoRefresh = useMonitoringStore((state) => state.setAutoRefresh)
  const setParkingIntervalMs = useMonitoringStore((state) => state.setParkingIntervalMs)
  const setDeviceIntervalMs = useMonitoringStore((state) => state.setDeviceIntervalMs)
  const setActivityIntervalMs = useMonitoringStore((state) => state.setActivityIntervalMs)
  const restoreDefaults = useMonitoringStore((state) => state.restoreDefaults)

  return (
    <div className="shell-page">
      <PageHeader title={routes.settings.title} description={routes.settings.description} />
      {toast && <Toast message={toast} onDismiss={() => setToast(null)} />}

      <div className="shell-settings-tabs" role="tablist" aria-label="Danh mục cài đặt">
        {tabs.map(({ id, label, icon: Icon }, index) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`tab-${id}`}
            aria-selected={activeTab === id}
            tabIndex={activeTab === id ? 0 : -1}
            onKeyDown={(event) => moveTab(event, index)}
            aria-controls={`panel-${id}`}
            className="shell-settings-tab"
            onClick={() => setActiveTab(id)}
          >
            <Icon size={16} aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {activeTab === 'appearance' && (
        <div role="tabpanel" id="panel-appearance" aria-labelledby="tab-appearance">
          <Card title="Giao diện" description="Tùy chọn được lưu cục bộ trên thiết bị này.">
            <div className="shell-settings-row">
              <div>
                <strong>Màu giao diện</strong>
                <p>Chọn chế độ sáng, tối hoặc theo hệ thống.</p>
              </div>
              <ThemeToggle
                idPrefix="settings-theme"
                value={layout.theme}
                onChange={layout.setTheme}
              />
            </div>
            <div className="shell-settings-row">
              <label htmlFor="settings-sidebar">
                <strong>Thu gọn thanh bên</strong>
                <p>Chỉ hiển thị biểu tượng trong menu điều hướng.</p>
              </label>
              <input
                type="checkbox"
                id="settings-sidebar"
                checked={layout.collapsed}
                onChange={(event) => layout.setCollapsed(event.currentTarget.checked)}
              />
            </div>
          </Card>
        </div>
      )}

      {activeTab === 'monitoring' && (
        <div role="tabpanel" id="panel-monitoring" aria-labelledby="tab-monitoring">
          <Card
            title="Giám sát trực tiếp (Live Monitoring)"
            description="Cấu hình chu kỳ HTTP polling tuần tự và tự tạm dừng khi ẩn cửa sổ hoặc đăng xuất."
          >
            <div className="shell-settings-row">
              <label htmlFor="settings-autorefresh">
                <strong>Tự động làm mới dữ liệu</strong>
                <p>Cập nhật tự động bãi đỗ xe, thiết bị và hoạt động gần đây.</p>
              </label>
              <input
                type="checkbox"
                id="settings-autorefresh"
                checked={autoRefresh}
                onChange={(event) => setAutoRefresh(event.currentTarget.checked)}
              />
            </div>
            <div className="shell-settings-row">
              <div>
                <strong>Chu kỳ cập nhật bãi đỗ xe</strong>
                <p>Áp dụng cho Dashboard và Parking Monitor (dùng chung cache).</p>
              </div>
              <Select
                label="Chu kỳ bãi đỗ"
                value={String(parkingIntervalMs)}
                disabled={!autoRefresh}
                onChange={(event) =>
                  setParkingIntervalMs(Number(event.currentTarget.value) as ParkingIntervalMs)
                }
                options={[
                  { value: '2000', label: '2 giây' },
                  { value: '3000', label: '3 giây (Mặc định)' },
                  { value: '5000', label: '5 giây' },
                  { value: '10000', label: '10 giây' },
                  { value: '30000', label: '30 giây' },
                  { value: '60000', label: '60 giây' }
                ]}
              />
            </div>
            <div className="shell-settings-row">
              <div>
                <strong>Chu kỳ cập nhật thiết bị IoT</strong>
                <p>Áp dụng cho tóm tắt thiết bị trên Dashboard và màn IoT Devices.</p>
              </div>
              <Select
                label="Chu kỳ thiết bị"
                value={String(deviceIntervalMs)}
                disabled={!autoRefresh}
                onChange={(event) =>
                  setDeviceIntervalMs(Number(event.currentTarget.value) as SecondaryIntervalMs)
                }
                options={[
                  { value: '10000', label: '10 giây (Mặc định)' },
                  { value: '15000', label: '15 giây' },
                  { value: '30000', label: '30 giây' },
                  { value: '60000', label: '60 giây' }
                ]}
              />
            </div>
            <div className="shell-settings-row">
              <div>
                <strong>Chu kỳ hoạt động gần đây</strong>
                <p>Áp dụng cho bảng lượt quét / phiên đỗ xe gần đây trên Dashboard.</p>
              </div>
              <Select
                label="Chu kỳ hoạt động"
                value={String(activityIntervalMs)}
                disabled={!autoRefresh}
                onChange={(event) =>
                  setActivityIntervalMs(Number(event.currentTarget.value) as SecondaryIntervalMs)
                }
                options={[
                  { value: '10000', label: '10 giây (Mặc định)' },
                  { value: '15000', label: '15 giây' },
                  { value: '30000', label: '30 giây' },
                  { value: '60000', label: '60 giây' }
                ]}
              />
            </div>
            <div className="shell-settings-actions">
              <span className="shell-connection">
                Dữ liệu vẫn có thể làm mới thủ công bất kỳ lúc nào.
              </span>
              <Button
                variant="outline"
                size="sm"
                icon={<RotateCcw size={15} />}
                onClick={() => {
                  restoreDefaults()
                  setToast('Đã khôi phục cấu hình giám sát mặc định.')
                }}
              >
                Khôi phục mặc định
              </Button>
            </div>
          </Card>
        </div>
      )}

      {activeTab === 'connection' && (
        <div role="tabpanel" id="panel-connection" aria-labelledby="tab-connection">
          <BackendConnectionCard connection={layout.backend} />
        </div>
      )}

      {activeTab === 'account' && (
        <div role="tabpanel" id="panel-account" aria-labelledby="tab-account">
          <Card
            title="Tài khoản & Phiên làm việc"
            description="Phiên xác thực qua cookie bảo mật trong Main Process."
          >
            {session.status === 'authenticated' ? (
              <>
                <dl className="shell-settings-info">
                  <div>
                    <dt>Họ và tên</dt>
                    <dd>{session.user.fullName}</dd>
                  </div>
                  <div>
                    <dt>Tên đăng nhập</dt>
                    <dd>{session.user.username}</dd>
                  </div>
                  <div>
                    <dt>Vai trò</dt>
                    <dd>
                      <Badge tone={session.user.role === 'ADMIN' ? 'info' : 'neutral'}>
                        {session.user.role}
                      </Badge>
                    </dd>
                  </div>
                </dl>
                <div className="shell-settings-actions">
                  <span className="shell-connection">
                    Đăng xuất sẽ xóa cookie phiên và toàn bộ cache dữ liệu bảo vệ.
                  </span>
                  <Button variant="danger" size="sm" onClick={() => void logout()}>
                    Đăng xuất
                  </Button>
                </div>
              </>
            ) : (
              <p>Chưa có phiên đăng nhập.</p>
            )}
          </Card>
        </div>
      )}

      {activeTab === 'about' && (
        <div role="tabpanel" id="panel-about" aria-labelledby="tab-about">
          <Card title="Thông tin ứng dụng">
            <dl className="shell-settings-info">
              <div>
                <dt>Tên ứng dụng</dt>
                <dd>MAIN Smart Parking Desktop</dd>
              </div>
              <div>
                <dt>Phiên bản</dt>
                <dd>{layout.version ?? 'Chưa rõ'}</dd>
              </div>
              <div>
                <dt>Nền tảng</dt>
                <dd>{navigator.platform}</dd>
              </div>
              <div>
                <dt>Môi trường</dt>
                <dd>{import.meta.env.DEV ? 'Phát triển (Dev)' : 'Ứng dụng cục bộ'}</dd>
              </div>
              <div>
                <dt>Thông báo & System Tray</dt>
                <dd>Thuộc phạm vi Day 14 (chưa bật)</dd>
              </div>
            </dl>
          </Card>
        </div>
      )}
    </div>
  )
}
