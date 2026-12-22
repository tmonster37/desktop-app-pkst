import { ArrowLeft } from 'lucide-react'
import { Link, Outlet } from 'react-router'
import { ThemeToggle } from '../components/ui/ThemeToggle'
import type { useTheme } from '../components/ui/useTheme'
import { routes } from '../routes/routeConfig'
import { useAppVersion } from './useAppVersion'
import '../styles/auth.css'

function ParkingSchematic(): React.JSX.Element {
  return (
    <svg
      className="auth-schematic"
      viewBox="0 0 460 220"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      {/* Asphalt road deck */}
      <rect x="0" y="0" width="460" height="220" rx="14" fill="#131F24" />
      <rect x="8" y="8" width="444" height="204" rx="10" stroke="#26383B" strokeWidth="1.5" />

      {/* Top parking bays (3 stalls) */}
      <g stroke="#F0F7F7" strokeOpacity="0.82" strokeWidth="2.2" strokeLinecap="round">
        <line x1="92" y1="22" x2="92" y2="96" />
        <line x1="176" y1="22" x2="176" y2="96" />
        <line x1="260" y1="22" x2="260" y2="96" />
        <line x1="344" y1="22" x2="344" y2="96" />
        <line x1="92" y1="22" x2="344" y2="22" />
      </g>

      {/* Highlighted Deep Teal bay (selected concept, no real data) */}
      <rect x="180" y="26" width="76" height="68" rx="6" fill="#0F766E" fillOpacity="0.92" />
      <rect x="188" y="34" width="60" height="52" rx="4" stroke="#2DD4BF" strokeWidth="1.4" strokeDasharray="4 4" />

      {/* Stylized top-down vehicle silhouettes */}
      <g transform="translate(114, 34)">
        <rect x="0" y="0" width="40" height="54" rx="10" fill="#1E293B" stroke="#94A8AA" strokeWidth="1.4" />
        <rect x="6" y="10" width="28" height="12" rx="3" fill="#2DD4BF" fillOpacity="0.35" />
        <rect x="6" y="36" width="28" height="9" rx="2.5" fill="#94A8AA" fillOpacity="0.3" />
      </g>
      <g transform="translate(282, 34)">
        <rect x="0" y="0" width="40" height="54" rx="10" fill="#1E293B" stroke="#94A8AA" strokeWidth="1.4" />
        <rect x="6" y="10" width="28" height="12" rx="3" fill="#94A8AA" fillOpacity="0.32" />
        <rect x="6" y="36" width="28" height="9" rx="2.5" fill="#94A8AA" fillOpacity="0.25" />
      </g>

      {/* Main drive lane guidance line (Turquoise) */}
      <line
        x1="36"
        y1="142"
        x2="424"
        y2="142"
        stroke="#2DD4BF"
        strokeWidth="2.5"
        strokeDasharray="12 10"
        strokeLinecap="round"
        strokeOpacity="0.85"
      />

      {/* Directional lane chevron */}
      <path
        d="M126 132 L140 142 L126 152"
        stroke="#2DD4BF"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M312 132 L326 142 L312 152"
        stroke="#2DD4BF"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Guide path curve into center Deep Teal bay */}
      <path
        d="M150 142 C196 142 218 130 218 98"
        stroke="#2DD4BF"
        strokeWidth="2"
        strokeDasharray="5 5"
        strokeLinecap="round"
      />
      <path
        d="M212 105 L218 96 L224 105"
        stroke="#2DD4BF"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Bottom curb markings */}
      <line x1="92" y1="184" x2="368" y2="184" stroke="#F0F7F7" strokeOpacity="0.45" strokeWidth="2" />
      <rect x="92" y="190" width="276" height="8" rx="4" fill="#1E293B" />

      {/* Entry barrier island (left) */}
      <rect x="26" y="108" width="26" height="14" rx="4" fill="#0F766E" />
      <circle cx="39" cy="115" r="3" fill="#2DD4BF" />
      <line x1="39" y1="122" x2="39" y2="168" stroke="#2DD4BF" strokeWidth="3.5" strokeLinecap="round" />

      {/* Exit barrier island (right) */}
      <rect x="408" y="108" width="26" height="14" rx="4" fill="#0F766E" />
      <circle cx="421" cy="115" r="3" fill="#F0F7F7" />
      <line x1="421" y1="122" x2="386" y2="152" stroke="#F0F7F7" strokeWidth="3" strokeLinecap="round" strokeOpacity="0.8" />
    </svg>
  )
}

export function AuthLayout({ theme }: { theme: ReturnType<typeof useTheme> }): React.JSX.Element {
  const version = useAppVersion()
  return (
    <main className="shell-auth">
      <aside className="auth-brand-panel" aria-label="MAIN Smart Parking">
        <div className="shell-auth-brand">
          <span className="auth-brand-kicker">MAIN Smart Parking</span>
        </div>
        <div className="auth-brand-content">
          <h2 className="auth-brand-title">Điều hành bãi đỗ xe</h2>
          <p className="auth-brand-subtitle">
            Theo dõi chỗ trống, quản lý xe ra vào và kiểm tra thiết bị.
          </p>
          <ParkingSchematic />
        </div>
        <p className="auth-brand-meta">Ứng dụng Windows{version ? ` · v${version}` : ''}</p>
      </aside>
      <section className="auth-workspace" aria-labelledby="login-title">
        <div className="auth-workspace-tools">
          <Link to={routes.landing.path} className="auth-back-link">
            <ArrowLeft size={16} aria-hidden="true" />
            <span>Quay lại</span>
          </Link>
          <ThemeToggle idPrefix="login-theme" value={theme.theme} onChange={theme.setTheme} />
        </div>
        <Outlet />
      </section>
    </main>
  )
}
