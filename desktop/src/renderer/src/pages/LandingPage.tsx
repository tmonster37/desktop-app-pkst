import { useNavigate } from 'react-router'
import { LandingFooter } from '../components/landing/LandingFooter'
import { LandingHeader } from '../components/landing/LandingHeader'
import { LandingHero } from '../components/landing/LandingHero'
import type { useTheme } from '../components/ui/useTheme'
import { routes } from '../routes/routeConfig'
import '../styles/landing.css'

export function LandingPage({
  theme
}: {
  theme: ReturnType<typeof useTheme>
}): React.JSX.Element {
  const navigate = useNavigate()

  const goToLogin = (): void => {
    void navigate(routes.login.path)
  }

  const goToRegister = (): void => {
    void navigate(routes.register.path)
  }

  return (
    <div className="landing-shell">
      <LandingHeader theme={theme} onLogin={goToLogin} />
      <main className="landing-main">
        <LandingHero onLogin={goToLogin} onRegister={goToRegister} />
      </main>
      <LandingFooter />
    </div>
  )
}
