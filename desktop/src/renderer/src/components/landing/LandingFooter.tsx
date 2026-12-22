import { useAppVersion } from '../../layout/useAppVersion'

export function LandingFooter(): React.JSX.Element {
  const version = useAppVersion()
  return (
    <footer className="landing-footer">
      <div className="landing-container landing-footer-inner">
        <span className="landing-footer-brand">
          MAIN Smart Parking{version ? ` · v${version}` : ''}
        </span>
        <span className="landing-footer-copy">© 2026 MAIN Smart Parking</span>
      </div>
    </footer>
  )
}
