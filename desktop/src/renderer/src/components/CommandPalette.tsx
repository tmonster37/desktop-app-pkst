import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Activity,
  BarChart3,
  CalendarCheck,
  Car,
  CreditCard,
  LayoutDashboard,
  Moon,
  RefreshCw,
  ScrollText,
  Search,
  Settings,
  Sun,
  Users,
  Volume2,
  VolumeX,
  Wallet
} from 'lucide-react'
import { useNavigate } from 'react-router'
import type { BackendData } from '../../../shared/apiContracts'
import { managementRead } from '../api/services'
import { useAuth } from '../auth/authStore'
import type { LayoutContext } from '../layout/layoutPreferences'
import { canAccessRoute, routes } from '../routes/routeConfig'
import { readVoiceEnabled, speakVietnamese, stopVoice, writeVoiceEnabled } from '../utils/voiceGuide'

interface PaletteItem {
  id: string
  group: 'Điều hướng' | 'Thao tác nhanh' | 'Xe đang gửi'
  label: string
  hint?: string
  shortcut?: string
  icon: React.JSX.Element
  keywords: string
  action: () => void
}

export function CommandPalette({
  open,
  onClose,
  layout
}: {
  open: boolean
  onClose: () => void
  layout: LayoutContext
}): React.JSX.Element | null {
  const { session } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [query, setQuery] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const [voiceOn, setVoiceOn] = useState(() => readVoiceEnabled())
  const inputRef = useRef<HTMLInputElement>(null)
  const role = session.status === 'authenticated' ? session.user.role : null

  useEffect(() => {
    if (!open) return
    queueMicrotask(() => {
      setQuery('')
      setDebouncedQuery('')
      setActiveIndex(0)
      setVoiceOn(readVoiceEnabled())
      inputRef.current?.focus()
    })
  }, [open])

  useEffect(() => {
    if (!open) return
    const timer = window.setTimeout(() => setDebouncedQuery(query.trim()), 200)
    return () => window.clearTimeout(timer)
  }, [open, query])

  const liveSearch = useQuery({
    queryKey: ['management', 'palette-open-sessions', session.status === 'authenticated' ? session.user.id : null, debouncedQuery],
    enabled: open && session.status === 'authenticated' && debouncedQuery.length >= 2,
    staleTime: 5_000,
    queryFn: ({ signal }) =>
      managementRead<BackendData['parkingSessions']>(
        'sessions',
        { status: 'OPEN', search: debouncedQuery, size: 5 },
        signal
      )
  })

  const items = useMemo<PaletteItem[]>(() => {
    if (!role) return []
    const go = (path: string) => () => {
      void navigate(path)
      onClose()
    }
    const navDefs: Array<{
      path: string
      label: string
      hint: string
      shortcut?: string
      keywords: string
      icon: React.JSX.Element
    }> = [
      {
        path: routes.dashboard.path,
        label: routes.dashboard.title,
        hint: 'Trang chủ và chỉ số vận hành',
        shortcut: 'Ctrl+1',
        keywords: 'dashboard tong quan home',
        icon: <LayoutDashboard size={16} aria-hidden="true" />
      },
      {
        path: routes.parking.path,
        label: routes.parking.title,
        hint: 'Sơ đồ bãi xe, 3D Digital Twin & Dijkstra',
        shortcut: 'Ctrl+2',
        keywords: 'parking bai do xe 3d dijkstra digital twin',
        icon: <Car size={16} aria-hidden="true" />
      },
      {
        path: routes.sessions.path,
        label: routes.sessions.title,
        hint: 'Phiên gửi xe, lượt quét RFID & Camera AI',
        shortcut: 'Ctrl+3',
        keywords: 'sessions xe vao ra rfid camera ai',
        icon: <Activity size={16} aria-hidden="true" />
      },
      {
        path: routes.cards.path,
        label: routes.cards.title,
        hint: 'Danh sách thẻ & yêu cầu cấp thẻ',
        shortcut: 'Ctrl+4',
        keywords: 'cards the rfid cap the',
        icon: <CreditCard size={16} aria-hidden="true" />
      },
      {
        path: routes.bookings.path,
        label: routes.bookings.title,
        hint: 'Đặt chỗ và giữ vị trí trước',
        shortcut: 'Ctrl+5',
        keywords: 'bookings dat cho giu cho',
        icon: <CalendarCheck size={16} aria-hidden="true" />
      },
      {
        path: routes.devices.path,
        label: routes.devices.title,
        hint: 'Giám sát ESP32 & cảm biến',
        shortcut: role === 'ADMIN' ? 'Ctrl+6' : undefined,
        keywords: 'devices thiet bi iot esp32',
        icon: <Activity size={16} aria-hidden="true" />
      },
      {
        path: routes.users.path,
        label: routes.users.title,
        hint: 'Quản lý tài khoản và biển số xe',
        keywords: 'users nguoi dung tai khoan',
        icon: <Users size={16} aria-hidden="true" />
      },
      {
        path: routes.transactions.path,
        label: routes.transactions.title,
        hint: 'Đơn gia hạn & thanh toán PayOS',
        shortcut: role === 'USER' ? 'Ctrl+6' : undefined,
        keywords: 'transactions giao dich thanh toan payos',
        icon: <Wallet size={16} aria-hidden="true" />
      },
      {
        path: routes.reports.path,
        label: routes.reports.title,
        hint: role === 'ADMIN' ? 'Báo cáo, thu phí & biểu giá' : 'Báo cáo hoạt động',
        keywords: 'reports bao cao bieu gia tariff tien mat',
        icon: <BarChart3 size={16} aria-hidden="true" />
      },
      {
        path: routes.logs.path,
        label: routes.logs.title,
        hint: 'Nhật ký thao tác quản trị',
        keywords: 'logs nhat ky audit',
        icon: <ScrollText size={16} aria-hidden="true" />
      },
      {
        path: routes.settings.path,
        label: routes.settings.title,
        hint: 'Cấu hình thông báo, máy chủ & giao diện',
        shortcut: 'Ctrl+,',
        keywords: 'settings cai dat theme notification',
        icon: <Settings size={16} aria-hidden="true" />
      }
    ]

    const navItems: PaletteItem[] = navDefs
      .filter((def) => canAccessRoute(def.path, role))
      .map((def) => ({
        id: `nav:${def.path}`,
        group: 'Điều hướng',
        label: def.label,
        hint: def.hint,
        shortcut: def.shortcut,
        icon: def.icon,
        keywords: `${def.label} ${def.hint} ${def.keywords}`.toLowerCase(),
        action: go(def.path)
      }))

    const quickItems: PaletteItem[] = [
      {
        id: 'act:refresh',
        group: 'Thao tác nhanh',
        label: 'Làm mới toàn bộ dữ liệu',
        hint: 'Tải lại API và bảng quản lý',
        shortcut: 'F5',
        icon: <RefreshCw size={16} aria-hidden="true" />,
        keywords: 'refresh lam moi reload f5',
        action: () => {
          void queryClient.invalidateQueries({ queryKey: ['api'] })
          void queryClient.invalidateQueries({ queryKey: ['management'] })
          onClose()
        }
      },
      {
        id: 'act:voice',
        group: 'Thao tác nhanh',
        label: voiceOn ? 'Tắt giọng nói tiếng Việt' : 'Bật giọng nói tiếng Việt',
        hint: 'Cảnh báo cổng, thiết bị và bãi đầy bằng giọng nói',
        icon: voiceOn ? <VolumeX size={16} aria-hidden="true" /> : <Volume2 size={16} aria-hidden="true" />,
        keywords: 'voice giong noi am thanh speaker',
        action: () => {
          const next = !readVoiceEnabled()
          writeVoiceEnabled(next)
          setVoiceOn(next)
          if (next) speakVietnamese('Đã bật thông báo giọng nói tiếng Việt.')
          else stopVoice()
          onClose()
        }
      },
      {
        id: 'act:theme',
        group: 'Thao tác nhanh',
        label:
          (typeof document !== 'undefined' ? document.documentElement.dataset.theme : layout.theme) === 'dark'
            ? 'Chuyển sang giao diện Sáng'
            : 'Chuyển sang giao diện Tối',
        hint: 'Đổi chế độ màu ngay lập tức',
        icon:
          (typeof document !== 'undefined' ? document.documentElement.dataset.theme : layout.theme) === 'dark' ? (
            <Sun size={16} aria-hidden="true" />
          ) : (
            <Moon size={16} aria-hidden="true" />
          ),
        keywords: 'theme giao dien sang toi dark light',
        action: () => {
          const isDark =
            (typeof document !== 'undefined' ? document.documentElement.dataset.theme : layout.theme) === 'dark'
          layout.setTheme(isDark ? 'light' : 'dark')
          onClose()
        }
      }
    ]

    const needle = query.trim().toLowerCase()
    const filteredStatic = [...navItems, ...quickItems].filter(
      (item) => !needle || item.keywords.includes(needle)
    )

    const sessionItems: PaletteItem[] = (liveSearch.data?.items ?? []).map((item) => {
      const targetSearch = item.entryPlate || item.cardUid
      return {
        id: `session:${item.id}`,
        group: 'Xe đang gửi',
        label: `${item.entryPlate ? `${item.entryPlate} · ` : ''}${item.cardUid}`,
        hint: `${item.slotCode ? `Ô ${item.slotCode} · ` : ''}${item.ownerName}`,
        icon: <Car size={16} aria-hidden="true" />,
        keywords: targetSearch.toLowerCase(),
        action: go(`${routes.sessions.path}?search=${encodeURIComponent(targetSearch)}`)
      }
    })

    return [...sessionItems, ...filteredStatic]
  }, [role, query, liveSearch.data?.items, voiceOn, layout, navigate, onClose, queryClient])

  const clampedIndex = items.length === 0 ? 0 : Math.min(activeIndex, items.length - 1)

  if (!open) return null

  const handleKeyDown = (event: React.KeyboardEvent): void => {
    if (event.key === 'Escape') {
      event.preventDefault()
      onClose()
    } else if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActiveIndex((prev) => (items.length === 0 ? 0 : (prev + 1) % items.length))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveIndex((prev) =>
        items.length === 0 ? 0 : (prev - 1 + items.length) % items.length
      )
    } else if (event.key === 'Enter' && items[clampedIndex]) {
      event.preventDefault()
      items[clampedIndex].action()
    }
  }

  let lastGroup = ''
  return (
    <div
      className="cmd-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        className="cmd-dialog"
        role="dialog"
        aria-modal="true"
        aria-label="Bảng lệnh nhanh"
        onKeyDown={handleKeyDown}
      >
        <div className="cmd-input-wrap">
          <Search size={18} aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            className="cmd-input"
            placeholder="Tìm trang, thao tác hoặc biển số/UID xe đang gửi…"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setActiveIndex(0)
            }}
          />
          <kbd className="cmd-kbd">Esc</kbd>
        </div>

        <div className="cmd-list" role="listbox" aria-label="Kết quả lệnh nhanh">
          {items.length === 0 ? (
            <p className="cmd-empty">Không tìm thấy lệnh hoặc xe đang gửi khớp từ khóa.</p>
          ) : (
            items.map((item, idx) => {
              const showGroup = item.group !== lastGroup
              lastGroup = item.group
              return (
                <div key={item.id}>
                  {showGroup && <div className="cmd-group">{item.group}</div>}
                  <button
                    type="button"
                    role="option"
                    aria-selected={idx === clampedIndex}
                    className={`cmd-item ${idx === clampedIndex ? 'is-active' : ''}`}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={item.action}
                  >
                    <span className="cmd-item-icon">{item.icon}</span>
                    <span className="cmd-item-text">
                      <strong>{item.label}</strong>
                      {item.hint && <small>{item.hint}</small>}
                    </span>
                    {item.shortcut && <kbd className="cmd-kbd">{item.shortcut}</kbd>}
                  </button>
                </div>
              )
            })
          )}
          {debouncedQuery.length >= 2 && liveSearch.isFetching && (
            <p className="cmd-hint">Đang tìm xe đang gửi khớp “{debouncedQuery}”…</p>
          )}
        </div>
      </div>
    </div>
  )
}
