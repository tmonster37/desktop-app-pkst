import { StartupScreen } from '../components/StartupScreen'
import { lazy, Suspense } from 'react'
import { HashRouter, Navigate, Outlet, Route, Routes, useOutletContext } from 'react-router'
import { useAuth } from '../auth/authStore'
import { LoadingSpinner } from '../components/ui/Controls'
import type { useTheme } from '../components/ui/useTheme'
import { AuthLayout } from '../layout/AuthLayout'
import { MainLayout } from '../layout/MainLayout'
import { LandingPage } from '../pages/LandingPage'
import { SettingsPage } from '../pages/SettingsPage'
import { LoginPage } from '../pages/LoginPage'
import { RegisterPage } from '../pages/RegisterPage'
import { ErrorPage } from '../pages/UtilityPages'
import { FeaturePage } from '../pages/WorkspacePages'
import { canAccessRoute, featurePages, routes } from './routeConfig'

const DashboardPage = lazy(() =>
  import('../pages/DashboardPage').then((module) => ({ default: module.DashboardPage }))
)
const ParkingPage = lazy(() =>
  import('../pages/parking/ParkingPage').then((module) => ({ default: module.ParkingPage }))
)
const BookingsPage = lazy(() =>
  import('../pages/BookingsPage').then((module) => ({ default: module.BookingsPage }))
)
const EntryExitPage = lazy(() =>
  import('../pages/ManagementPages').then((module) => ({ default: module.EntryExitPage }))
)
const RfidPage = lazy(() =>
  import('../pages/ManagementPages').then((module) => ({ default: module.RfidPage }))
)
const UsersPage = lazy(() =>
  import('../pages/ManagementPages').then((module) => ({ default: module.UsersPage }))
)
const DevicesPage = lazy(() =>
  import('../pages/OperationsPages').then((module) => ({ default: module.DevicesPage }))
)
const ReportsPage = lazy(() =>
  import('../pages/OperationsPages').then((module) => ({ default: module.ReportsPage }))
)
const TransactionsPage = lazy(() =>
  import('../pages/OperationsPages').then((module) => ({ default: module.TransactionsPage }))
)
const LogsPage = lazy(() =>
  import('../pages/OperationsPages').then((module) => ({ default: module.LogsPage }))
)
const Showcase = import.meta.env.DEV ? lazy(() => import('../ComponentShowcase')) : null

function PublicLandingRoute({ theme }: { theme: ReturnType<typeof useTheme> }): React.JSX.Element {
  const { session } = useAuth()
  if (session.status === 'initializing') return <StartupScreen />
  if (session.status === 'authenticated') return <Navigate to={routes.dashboard.path} replace />
  return <LandingPage theme={theme} />
}

function PublicAuthRoute({ theme }: { theme: ReturnType<typeof useTheme> }): React.JSX.Element {
  const { session } = useAuth()
  if (session.status === 'initializing') return <StartupScreen />
  if (session.status === 'authenticated') return <Navigate to={routes.dashboard.path} replace />
  return <AuthLayout theme={theme} />
}

function RequireSession(): React.JSX.Element {
  const { session } = useAuth()
  if (session.status === 'initializing') return <StartupScreen />
  if (session.status === 'authenticated') return <Outlet />
  if (session.status === 'expired') return <Navigate to={routes.login.path} replace />
  return <Navigate to={routes.landing.path} replace />
}

function RequireRole({ path }: { path: string }): React.JSX.Element {
  const { session } = useAuth()
  const layout = useOutletContext()
  return session.status === 'authenticated' && canAccessRoute(path, session.user.role) ? (
    <Outlet context={layout} />
  ) : (
    <Navigate to={routes.forbidden.path} replace />
  )
}

export function AppRouter({ theme }: { theme: ReturnType<typeof useTheme> }): React.JSX.Element {
  return (
    <HashRouter>
      <Routes>
        <Route index element={<PublicLandingRoute theme={theme} />} />
        <Route element={<PublicAuthRoute theme={theme} />}>
          <Route path={routes.login.path} element={<LoginPage />} />
          <Route path={routes.register.path} element={<RegisterPage />} />
        </Route>
        <Route element={<RequireSession />}>
          <Route element={<MainLayout theme={theme} />}>
            <Route path={routes.dashboard.path} element={<DashboardPage />} />
            {featurePages.map((route) => (
              <Route key={route.path} element={<RequireRole path={route.path} />}>
                <Route
                  path={route.path}
                  element={
                    route === routes.parking ? (
                      <ParkingPage />
                    ) : route === routes.bookings ? (
                      <BookingsPage />
                    ) : route === routes.sessions ? (
                      <EntryExitPage />
                    ) : route === routes.cards ? (
                      <RfidPage />
                    ) : route === routes.users ? (
                      <UsersPage />
                    ) : route === routes.devices ? (
                      <DevicesPage />
                    ) : route === routes.transactions ? (
                      <TransactionsPage />
                    ) : route === routes.reports ? (
                      <ReportsPage />
                    ) : route === routes.logs ? (
                      <LogsPage />
                    ) : (
                      <FeaturePage route={route} />
                    )
                  }
                />
              </Route>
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
