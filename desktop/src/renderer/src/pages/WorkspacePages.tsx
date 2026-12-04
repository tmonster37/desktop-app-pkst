import { ArrowRight, Cable, CarFront, ArrowLeftRight, Radio } from 'lucide-react'
import { Link, useOutletContext } from 'react-router'
import { useAuth } from '../auth/authStore'
import { Badge, Card, EmptyState } from '../components/ui/Display'
import { PageHeader } from '../components/ui/Extras'
import { canAccessRoute, routes, type featurePages } from '../routes/routeConfig'
import type { LayoutContext } from '../layout/layoutPreferences'

const shortcuts = [
  { route: routes.parking, icon: CarFront },
  { route: routes.sessions, icon: ArrowLeftRight },
  { route: routes.devices, icon: Radio }
]

export function DashboardPage(): React.JSX.Element {
  const { backend } = useOutletContext<LayoutContext>()
  const { session } = useAuth()
  const visibleShortcuts = shortcuts.filter(
    ({ route }) =>
      session.status === 'authenticated' && canAccessRoute(route.path, session.user.role)
  )
  return (
    <div className="shell-page">
      <PageHeader title={routes.dashboard.title} description={routes.dashboard.description} />
      <Card
        title="Kết nối máy chủ"
        header={<Badge tone={backend.status.tone}>{backend.status.label}</Badge>}
        className="shell-connection-card"
      >
        <div className="shell-connection-detail">
          <span className="shell-feature-icon">
            <Cable size={22} aria-hidden="true" />
          </span>
          <Link to={routes.settings.path}>Mở cài đặt kết nối</Link>
        </div>
      </Card>
      <section className="shell-shortcuts" aria-labelledby="workspace-shortcuts">
        <h2 id="workspace-shortcuts">Khu vực vận hành</h2>
        <div className="shell-shortcut-grid">
          {visibleShortcuts.map(({ route, icon: Icon }) => (
            <Link key={route.path} to={route.path} className="shell-shortcut">
              <div className="shell-shortcut-top">
                <span className="shell-feature-icon">
                  <Icon size={22} aria-hidden="true" />
                </span>
                <ArrowRight size={18} aria-hidden="true" />
              </div>
              <h3>{route.title}</h3>
              <p>{route.description}</p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  )
}

export function FeaturePage({
  route
}: {
  route: (typeof featurePages)[number]
}): React.JSX.Element {
  return (
    <div className="shell-page">
      <PageHeader title={route.title} description={route.description} />
      <Card>
        <EmptyState title="Chưa có dữ liệu" description={route.pending} />
      </Card>
    </div>
  )
}
