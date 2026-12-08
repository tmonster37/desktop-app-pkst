import { Link } from 'react-router'
import { navigationGroups } from '../routes/navigationConfig'
import { routes } from '../routes/routeConfig'
import { canAccessRoute } from '../routes/routeConfig'
import { useAuth } from '../auth/authStore'

export function Sidebar({
  collapsed,
  version,
  activePath
}: {
  collapsed: boolean
  version: string | null
  activePath: string
}): React.JSX.Element {
  const { session } = useAuth()
  const profile = session.status === 'authenticated' ? session.user : null
  const role = session.status === 'authenticated' ? session.user.role : null
  return (
    <aside className="shell-sidebar" id="app-sidebar">
      <Link
        to={routes.dashboard.path}
        className="shell-brand"
        aria-label="MAIN Smart Parking, tổng quan"
      >
        <span className="shell-brand-mark" aria-hidden="true">
          P
        </span>
        {!collapsed && (
          <span className="shell-brand-name">
            <strong>MAIN</strong>
            <small>SMART PARKING</small>
          </span>
        )}
      </Link>
      <nav className="shell-navigation" aria-label="Điều hướng chính">
        {navigationGroups
          .map((group) => ({
            ...group,
            items: group.items.filter(({ route }) => role && canAccessRoute(route.path, role))
          }))
          .filter((group) => group.items.length > 0)
          .map((group) => (
            <section className="shell-nav-group" key={group.title} aria-label={group.title}>
              {!collapsed && <p>{group.title}</p>}
              <ul>
                {group.items.map(({ route, icon: Icon }) => (
                  <li key={route.path}>
                    <Link
                      to={route.path}
                      className="shell-nav-link"
                      title={collapsed ? route.title : undefined}
                      data-tooltip={collapsed ? route.title : undefined}
                      aria-label={collapsed ? route.title : undefined}
                      aria-current={activePath === route.path ? 'page' : undefined}
                    >
                      <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
                      {!collapsed && <span>{route.title}</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
      </nav>
      <div className="shell-sidebar-bottom">
        {profile && (
          <Link
            to={routes.settings.path}
            className="shell-sidebar-profile"
            aria-label={'Cài đặt tài khoản · ' + profile.fullName}
            title={profile.fullName + ' · ' + profile.role}
          >
            <span aria-hidden="true">{profile.fullName.trim().slice(0, 1).toUpperCase()}</span>
            {!collapsed && (
              <span>
                <strong>{profile.fullName}</strong>
                <small>{profile.role}</small>
              </span>
            )}
          </Link>
        )}
        <div
          className="shell-sidebar-footer"
          data-app-version
          title={version ? `Phiên bản ${version}` : undefined}
        >
          {collapsed
            ? version
              ? `v${version}`
              : '—'
            : version
              ? `Desktop · v${version}`
              : 'MAIN Desktop'}
        </div>
      </div>
    </aside>
  )
}
