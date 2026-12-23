import { BrandLogo } from '../components/BrandLogo'
import { MyLicensePlatesPanel } from '../components/MyLicensePlatesPanel'
import { useState, type FormEvent, type KeyboardEvent } from 'react'
import { Activity, Bell, Info, Monitor, Palette, RotateCcw, Server, Shield } from 'lucide-react'
import { useOutletContext } from 'react-router'
import { isPasswordLength, type AuthenticatedUser } from '../../../shared/authContract'
import { ApiRequestError, managementWrite } from '../api/services'
import { useAuth } from '../auth/authStore'
import { Button, Input, Select } from '../components/ui/Controls'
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
import { useNativeStore } from '../stores/nativeStore'
import { BackendConnectionCard } from './BackendConnectionCard'

type SettingsTab =
  | 'appearance'
  | 'monitoring'
  | 'notifications'
  | 'desktop'
  | 'connection'
  | 'account'
  | 'about'

const tabs: Array<{ id: SettingsTab; label: string; icon: typeof Palette }> = [
  { id: 'appearance', label: 'Giao diện', icon: Palette },
  { id: 'monitoring', label: 'Giám sát trực tiếp', icon: Activity },
  { id: 'notifications', label: 'Thông báo', icon: Bell },
  { id: 'desktop', label: 'Desktop', icon: Monitor },
  { id: 'connection', label: 'Kết nối backend', icon: Server },
  { id: 'account', label: 'Tài khoản & Phiên', icon: Shield },
  { id: 'about', label: 'Giới thiệu', icon: Info }
]

export function SettingsPage(): React.JSX.Element {
  const layout = useOutletContext<LayoutContext>()
  const { session, updateUser, logout } = useAuth()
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

  const nativePrefs = useNativeStore((state) => state.prefs)
  const systemInfo = useNativeStore((state) => state.systemInfo)
  const updateNativePrefs = useNativeStore((state) => state.updatePreferences)
  const sendNotification = useNativeStore((state) => state.sendNotification)
  const quitApp = useNativeStore((state) => state.quitApp)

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

      {activeTab === 'notifications' && (
        <div role="tabpanel" id="panel-notifications" aria-labelledby="tab-notifications">
          <Card
            title="Thông báo Windows"
            description="Thông báo sự kiện chuyển trạng thái; tự chống lặp (cooldown) và ẩn dữ liệu nhạy cảm."
          >
            <div className="shell-settings-row">
              <label htmlFor="settings-notify-enabled">
                <strong>Bật thông báo Desktop</strong>
                <p>Cho phép hiển thị thông báo native trên Windows.</p>
              </label>
              <input
                type="checkbox"
                id="settings-notify-enabled"
                checked={nativePrefs.notificationsEnabled}
                onChange={(e) =>
                  void updateNativePrefs({ notificationsEnabled: e.currentTarget.checked })
                }
              />
            </div>
            <div className="shell-settings-row">
              <label htmlFor="settings-notify-backend">
                <strong>Kết nối Backend</strong>
                <p>Thông báo khi mất kết nối hoặc khôi phục kết nối máy chủ.</p>
              </label>
              <input
                type="checkbox"
                id="settings-notify-backend"
                disabled={!nativePrefs.notificationsEnabled}
                checked={nativePrefs.notifyBackend}
                onChange={(e) => void updateNativePrefs({ notifyBackend: e.currentTarget.checked })}
              />
            </div>
            <div className="shell-settings-row">
              <label htmlFor="settings-notify-devices">
                <strong>Thiết bị IoT</strong>
                <p>Thông báo khi ESP32 chuyển trạng thái ngoại tuyến / trực tuyến.</p>
              </label>
              <input
                type="checkbox"
                id="settings-notify-devices"
                disabled={!nativePrefs.notificationsEnabled}
                checked={nativePrefs.notifyDevices}
                onChange={(e) => void updateNativePrefs({ notifyDevices: e.currentTarget.checked })}
              />
            </div>
            <div className="shell-settings-row">
              <label htmlFor="settings-notify-capacity">
                <strong>Cảnh báo đầy bãi đỗ</strong>
                <p>Thông báo khi số chỗ trống hợp lệ chuyển về 0.</p>
              </label>
              <input
                type="checkbox"
                id="settings-notify-capacity"
                disabled={!nativePrefs.notificationsEnabled}
                checked={nativePrefs.notifyCapacity}
                onChange={(e) =>
                  void updateNativePrefs({ notifyCapacity: e.currentTarget.checked })
                }
              />
            </div>
            <div className="shell-settings-row">
              <label htmlFor="settings-notify-rfid">
                <strong>Cảnh báo từ chối thẻ RFID</strong>
                <p>Thông báo khi có lượt quét bị từ chối tại cổng (tài khoản ADMIN).</p>
              </label>
              <input
                type="checkbox"
                id="settings-notify-rfid"
                disabled={!nativePrefs.notificationsEnabled}
                checked={nativePrefs.notifyRfid}
                onChange={(e) => void updateNativePrefs({ notifyRfid: e.currentTarget.checked })}
              />
            </div>
            <div className="shell-settings-actions">
              <span className="shell-connection">
                Nhấn vào thông báo sẽ mở cửa sổ và đi tới màn hình tương ứng.
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={!nativePrefs.notificationsEnabled}
                onClick={() => {
                  void sendNotification({
                    category: 'test',
                    title: 'MAIN Smart Parking',
                    body: 'Thông báo Windows native đang hoạt động.',
                    route: '/settings'
                  }).then((shown) =>
                    setToast(
                      shown
                        ? 'Đã gửi thông báo thử tới Windows.'
                        : 'Không thể gửi thông báo (kiểm tra cài đặt OS).'
                    )
                  )
                }}
              >
                Gửi thông báo thử
              </Button>
            </div>
          </Card>
        </div>
      )}

      {activeTab === 'desktop' && (
        <div role="tabpanel" id="panel-desktop" aria-labelledby="tab-desktop">
          <Card
            title="Hành vi Desktop & Khay hệ thống"
            description="Quản lý cửa sổ, System Tray và chính sách giám sát khi ứng dụng chạy ẩn."
          >
            <div className="shell-settings-row">
              <label htmlFor="settings-minimize-tray">
                <strong>Thu nhỏ xuống khay hệ thống</strong>
                <p>Ẩn cửa sổ xuống System Tray thay vì thanh tác vụ khi bấm thu nhỏ.</p>
              </label>
              <input
                type="checkbox"
                id="settings-minimize-tray"
                checked={nativePrefs.minimizeToTray}
                onChange={(e) => void updateNativePrefs({ minimizeToTray: e.currentTarget.checked })}
              />
            </div>
            <div className="shell-settings-row">
              <label htmlFor="settings-close-tray">
                <strong>Đóng cửa sổ ẩn xuống khay</strong>
                <p>Nút X chỉ ẩn cửa sổ; dùng menu Tray hoặc nút bên dưới để thoát hẳn.</p>
              </label>
              <input
                type="checkbox"
                id="settings-close-tray"
                checked={nativePrefs.closeToTray}
                onChange={(e) => void updateNativePrefs({ closeToTray: e.currentTarget.checked })}
              />
            </div>
            <div className="shell-settings-row">
              <label htmlFor="settings-bg-monitoring">
                <strong>Giám sát nền khi ẩn cửa sổ</strong>
                <p>Tự động giảm tần suất polling (tối thiểu 15s) khi cửa sổ ẩn; tắt khi đăng xuất.</p>
              </label>
              <input
                type="checkbox"
                id="settings-bg-monitoring"
                checked={nativePrefs.backgroundMonitoring}
                onChange={(e) =>
                  void updateNativePrefs({ backgroundMonitoring: e.currentTarget.checked })
                }
              />
            </div>
            <div className="shell-settings-row">
              <label htmlFor="settings-remember-size">
                <strong>Ghi nhớ kích thước cửa sổ</strong>
                <p>Khôi phục chiều rộng, chiều cao và trạng thái phóng to khi mở lại.</p>
              </label>
              <input
                type="checkbox"
                id="settings-remember-size"
                checked={nativePrefs.rememberWindowSize}
                onChange={(e) =>
                  void updateNativePrefs({ rememberWindowSize: e.currentTarget.checked })
                }
              />
            </div>
            <div className="shell-settings-row">
              <label htmlFor="settings-remember-pos">
                <strong>Ghi nhớ vị trí cửa sổ</strong>
                <p>Tự căn giữa màn hình chính nếu màn hình phụ bị ngắt kết nối.</p>
              </label>
              <input
                type="checkbox"
                id="settings-remember-pos"
                checked={nativePrefs.rememberWindowPosition}
                onChange={(e) =>
                  void updateNativePrefs({ rememberWindowPosition: e.currentTarget.checked })
                }
              />
            </div>
            <div className="shell-settings-actions">
              <span className="shell-connection">
                Phím tắt: Ctrl+1..5 điều hướng · Ctrl+R làm mới · Ctrl+F tìm · Ctrl+E xuất CSV · Ctrl+, Cài đặt.
              </span>
              <Button variant="danger" size="sm" onClick={() => void quitApp()}>
                Thoát ứng dụng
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
        <div role="tabpanel" id="panel-account" aria-labelledby="tab-account" className="shell-grid">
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
                    <dt>Số điện thoại</dt>
                    <dd>{session.user.phone ?? 'Chưa cập nhật'}</dd>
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
          {session.status === 'authenticated' && (
            <AccountSecurityForms
              key={session.user.id}
              user={session.user}
              updateUser={updateUser}
              logout={logout}
              onNotify={setToast}
            />
          )}
        </div>
      )}

      {activeTab === 'about' && (
        <div role="tabpanel" id="panel-about" aria-labelledby="tab-about">
          <Card title="Thông tin ứng dụng">
            <div className="shell-about-brand">
              <BrandLogo variant="horizontal" size="lg" theme="auto" />
            </div>
            <dl className="shell-settings-info">
              <div>
                <dt>Tên ứng dụng</dt>
                <dd>{systemInfo?.appName ?? 'MAIN Smart Parking'}</dd>
              </div>
              <div>
                <dt>Phiên bản</dt>
                <dd>{systemInfo?.appVersion ?? layout.version ?? 'Chưa rõ'}</dd>
              </div>
              <div>
                <dt>Electron</dt>
                <dd>{systemInfo?.electronVersion ?? '—'}</dd>
              </div>
              <div>
                <dt>Hệ điều hành</dt>
                <dd>
                  {systemInfo
                    ? `${systemInfo.platform} ${systemInfo.osRelease}`
                    : navigator.platform}
                </dd>
              </div>
              <div>
                <dt>Môi trường</dt>
                <dd>{(systemInfo?.isDev ?? import.meta.env.DEV) ? 'Phát triển (Dev)' : 'Ứng dụng cục bộ'}</dd>
              </div>
              <div>
                <dt>System Tray & Thông báo</dt>
                <dd>Đã tích hợp (Day 14 Native Features)</dd>
              </div>
            </dl>
          </Card>
        </div>
      )}
    </div>
  )
}

function AccountSecurityForms({
  user,
  updateUser,
  logout,
  onNotify
}: {
  user: AuthenticatedUser
  updateUser: (user: AuthenticatedUser) => void
  logout: () => Promise<void>
  onNotify: (message: string) => void
}): React.JSX.Element {
  const [profileName, setProfileName] = useState(user.fullName)
  const [profilePhone, setProfilePhone] = useState(user.phone ?? '')
  const [profileBusy, setProfileBusy] = useState(false)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordBusy, setPasswordBusy] = useState(false)

  async function saveProfile(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    if (profileBusy) return
    const trimmedName = profileName.trim()
    const trimmedPhone = profilePhone.trim()
    if (!trimmedName || trimmedName.length > 100) {
      onNotify('Họ và tên phải dài 1–100 ký tự.')
      return
    }
    if (trimmedPhone.length > 20) {
      onNotify('Số điện thoại tối đa 20 ký tự.')
      return
    }
    setProfileBusy(true)
    try {
      const updated = await managementWrite<AuthenticatedUser>('updateProfile', {
        fullName: trimmedName,
        phone: trimmedPhone || null
      })
      updateUser(updated)
      onNotify('Đã cập nhật hồ sơ cá nhân.')
    } catch {
      onNotify('Không cập nhật được hồ sơ. Kiểm tra lại dữ liệu hoặc kết nối.')
    } finally {
      setProfileBusy(false)
    }
  }

  async function submitPasswordChange(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    if (passwordBusy) return
    if (!currentPassword) {
      onNotify('Nhập mật khẩu hiện tại.')
      return
    }
    if (!isPasswordLength(newPassword)) {
      onNotify('Mật khẩu mới phải dài 10–72 byte UTF-8.')
      return
    }
    if (confirmPassword !== newPassword) {
      onNotify('Mật khẩu mới xác nhận không khớp.')
      return
    }
    setPasswordBusy(true)
    try {
      await managementWrite<null>('changePassword', {
        currentPassword,
        newPassword
      })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      await logout()
    } catch (error) {
      const code = error instanceof ApiRequestError ? error.details.code : undefined
      onNotify(
        code === 'CURRENT_PASSWORD_INVALID'
          ? 'Mật khẩu hiện tại không đúng.'
          : 'Không đổi được mật khẩu. Kiểm tra lại thông tin hoặc kết nối.'
      )
    } finally {
      setPasswordBusy(false)
    }
  }

  return (
    <>
      <Card
        title="Chỉnh sửa hồ sơ cá nhân"
        description="Cập nhật họ tên và số điện thoại hiển thị cho tài khoản hiện tại."
      >
        <form className="shell-stack" onSubmit={(e) => void saveProfile(e)}>
          <Input
            id="profile-fullname"
            label="Họ và tên"
            required
            maxLength={100}
            value={profileName}
            onChange={(e) => setProfileName(e.target.value)}
          />
          <Input
            id="profile-phone"
            label="Số điện thoại"
            maxLength={20}
            value={profilePhone}
            onChange={(e) => setProfilePhone(e.target.value)}
          />
          <div className="shell-settings-actions">
            <span className="shell-connection">Áp dụng ngay trên Web và Desktop.</span>
            <Button type="submit" size="sm" loading={profileBusy}>
              Lưu hồ sơ
            </Button>
          </div>
        </form>
      </Card>
      <MyLicensePlatesPanel onNotify={onNotify} />
      <Card
        title="Đổi mật khẩu"
        description="Sau khi đổi mật khẩu thành công, phiên hiện tại sẽ kết thúc để đăng nhập lại."
      >
        <form className="shell-stack" onSubmit={(e) => void submitPasswordChange(e)}>
          <Input
            id="password-current"
            type="password"
            label="Mật khẩu hiện tại"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
          />
          <Input
            id="password-new"
            type="password"
            label="Mật khẩu mới (10–72 byte UTF-8)"
            required
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
          />
          <Input
            id="password-confirm"
            type="password"
            label="Xác nhận mật khẩu mới"
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
          />
          <div className="shell-settings-actions">
            <span className="shell-connection">Mật khẩu mới phải dài từ 10 đến 72 ký tự.</span>
            <Button type="submit" size="sm" loading={passwordBusy}>
              Cập nhật mật khẩu
            </Button>
          </div>
        </form>
      </Card>
    </>
  )
}
