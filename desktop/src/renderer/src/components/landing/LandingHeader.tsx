import { BrandLogo } from '../BrandLogo'
import { Button } from '../ui/Controls'
import { ThemeToggle } from '../ui/ThemeToggle'
import type { useTheme } from '../ui/useTheme'

export function LandingHeader({
  theme,
  onLogin
}: {
  theme: ReturnType<typeof useTheme>
  onLogin: () => void
}): React.JSX.Element {
  return (
    <header className="landing-header">
      <div className="landing-container landing-header-inner">
        <BrandLogo variant="horizontal" size="md" theme="auto" />
        <div className="landing-header-actions">
          <ThemeToggle idPrefix="landing-theme" value={theme.theme} onChange={theme.setTheme} />
          <Button variant="outline" size="sm" className="landing-header-login" onClick={onLogin}>
            Đăng nhập
          </Button>
        </div>
      </div>
    </header>
  )
}
