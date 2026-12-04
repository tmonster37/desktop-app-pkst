import { lazy, Suspense } from 'react'
import { HashRouter, Navigate, Outlet, Route, Routes } from 'react-router'
import { useAuth } from '../auth/authStore'
import { LoadingSpinner } from '../components/ui/Controls'
import type { useTheme } from '../components/ui/useTheme'
import { AuthLayout } from '../layout/AuthLayout'
import { MainLayout } from '../layout/MainLayout'
import { SettingsPage } from '../pages/SettingsPage'
import { LoginPage } from '../pages/LoginPage'
import { ErrorPage } from '../pages/UtilityPages'
import { DashboardPage, FeaturePage } from '../pages/WorkspacePages'
import { featurePages, routes } from './routeConfig'

const Showcase = import.meta.env.DEV ? lazy(() => import('../ComponentShowcase')) : null

function RequireSession(): React.JSX.Element {
  const { session } = useAuth()
  return session.status === 'authenticated' ? (
    <Outlet />
  ) : (
    <Navigate to={routes.login.path} replace />
  )
}

export function AppRouter({ theme }: { theme: ReturnType<typeof useTheme> }): React.JSX.Element {
  return (
    <HashRouter>
      <Routes>
        <Route element={<AuthLayout theme={theme} />}>
          <Route path={routes.login.path} element={<LoginPage />} />
        </Route>
        <Route element={<RequireSession />}>
          <Route element={<MainLayout theme={theme} />}>
            <Route index element={<Navigate to={routes.dashboard.path} replace />} />
            <Route path={routes.dashboard.path} element={<DashboardPage />} />
            {featurePages.map((route) => (
              <Route key={route.path} path={route.path} element={<FeaturePage route={route} />} />
            ))}
            <Route path={routes.settings.path} element={<SettingsPage />} />
            <Route path={routes.forbidden.path} element={<ErrorPage forbidden />} />
            {Showcase && (
              <Route
                path={routes.showcase.path}
                element={
                  <Suspense fallback={<LoadingSpinner label="Đang tải bộ giao diện" />}>
                    <Showcase />
                  </Suspense>
                }
              />
            )}
            <Route path={routes.notFound.path} element={<ErrorPage />} />
          </Route>
        </Route>
      </Routes>
    </HashRouter>
  )
}
