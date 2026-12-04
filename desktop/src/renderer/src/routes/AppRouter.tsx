import { lazy, Suspense } from 'react'
import { HashRouter, Navigate, Route, Routes } from 'react-router'
import { LoadingSpinner } from '../components/ui/Controls'
import type { useTheme } from '../components/ui/useTheme'
import { AuthLayout } from '../layout/AuthLayout'
import { MainLayout } from '../layout/MainLayout'
import { SettingsPage } from '../pages/SettingsPage'
import { ErrorPage, LoginPage } from '../pages/UtilityPages'
import { DashboardPage, FeaturePage } from '../pages/WorkspacePages'
import { featurePages, routes } from './routeConfig'

const Showcase = import.meta.env.DEV ? lazy(() => import('../ComponentShowcase')) : null

export function AppRouter({ theme }: { theme: ReturnType<typeof useTheme> }): React.JSX.Element {
  return (
    <HashRouter>
      <Routes>
        <Route element={<AuthLayout />}>
          <Route path={routes.login.path} element={<LoginPage />} />
        </Route>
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
      </Routes>
    </HashRouter>
  )
}
