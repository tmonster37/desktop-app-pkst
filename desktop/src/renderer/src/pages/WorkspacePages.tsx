import { Card, EmptyState } from '../components/ui/Display'
import { PageHeader } from '../components/ui/Extras'
import type { featurePages } from '../routes/routeConfig'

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
