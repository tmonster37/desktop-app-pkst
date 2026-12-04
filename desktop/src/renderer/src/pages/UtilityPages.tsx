import { Link } from 'react-router'
import { LockKeyhole, MapPinOff } from 'lucide-react'
import { Button } from '../components/ui/Controls'
import { Card } from '../components/ui/Display'
import { PageHeader } from '../components/ui/Extras'
import { routes } from '../routes/routeConfig'

export function LoginPage(): React.JSX.Element {
  return (
    <Card>
      <PageHeader title={routes.login.title} description={routes.login.description} />
      <div className="shell-page-actions">
        <Button disabled>Đăng nhập</Button>
        <Link to={routes.dashboard.path} className="shell-return">
          Về tổng quan
        </Link>
      </div>
    </Card>
  )
}

export function ErrorPage({ forbidden = false }: { forbidden?: boolean }): React.JSX.Element {
  const route = forbidden ? routes.forbidden : routes.notFound
  const Icon = forbidden ? LockKeyhole : MapPinOff

  return (
    <div className="shell-page">
      <Card className="shell-error">
        <span className="shell-feature-icon">
          <Icon size={25} aria-hidden="true" />
        </span>
        <PageHeader title={route.title} description={route.description} />
        <Link to={routes.dashboard.path} replace className="shell-return">
          Về tổng quan
        </Link>
      </Card>
    </div>
  )
}
