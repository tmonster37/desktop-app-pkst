import { ArrowRight, Cable, CarFront, ArrowLeftRight, Radio } from 'lucide-react'
import { Link } from 'react-router'
import { Badge, Card, EmptyState } from '../components/ui/Display'
import { PageHeader } from '../components/ui/Extras'
import { routes, type featurePages } from '../routes/routeConfig'
import { backendStatus } from '../layout/layoutPreferences'

const shortcuts = [
  { route: routes.parking, icon: CarFront },
  { route: routes.sessions, icon: ArrowLeftRight },
  { route: routes.devices, icon: Radio }
]

export function DashboardPage(): React.JSX.Element {
  return (
    <div className="shell-page">
      <PageHeader title={routes.dashboard.title} description={routes.dashboard.description} />
      <Card
        title="Kết nối máy chủ"
        description="Dữ liệu vận hành sẽ xuất hiện sau khi kết nối backend."
        header={<Badge tone="neutral">{backendStatus}</Badge>}
        className="shell-connection-card"
      >
        <div className="shell-connection-detail">
          <span className="shell-feature-icon">
            <Cable size={22} aria-hidden="true" />
          </span>
          <p>Bạn có thể mở các khu vực bên dưới để xem bố cục ứng dụng.</p>
        </div>
      </Card>
      <section className="shell-shortcuts" aria-labelledby="workspace-shortcuts">
        <h2 id="workspace-shortcuts">Khu vực vận hành</h2>
        <div className="shell-shortcut-grid">
          {shortcuts.map(({ route, icon: Icon }) => (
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
