import { useEffect, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import type { BackendConnection } from '../api/useBackendConnection'
import { useParkingOccupancy } from '../api/useParkingOccupancy'
import { useAuth } from '../auth/authStore'
import { occupancyMetrics } from '../pages/dashboardMetrics'
import { canAccessRoute } from '../routes/routeConfig'
import { useNativeStore } from '../stores/nativeStore'

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  const tag = target.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable
}

export function useNativeFeatures(backend: BackendConnection): void {
  const { session } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const user = session.status === 'authenticated' ? session.user : null
  const role = user?.role ?? null
  const origin = backend.config?.baseUrl

  const initialize = useNativeStore((s) => s.initialize)
  const setWindowHidden = useNativeStore((s) => s.setWindowHidden)
  const sendNotification = useNativeStore((s) => s.sendNotification)

  useEffect(() => {
    void initialize()
  }, [initialize])

  useEffect(() => {
    const bridge = window.parkingDesktop?.native
    if (!bridge) return
    void bridge.setSessionState({ authenticated: Boolean(user), role })
  }, [user, role])

  useEffect(() => {
    const bridge = window.parkingDesktop?.native
    if (!bridge) return
    const offNavigate = bridge.onNavigate((route) => {
      if (!user) return
      if (canAccessRoute(route, user.role)) {
        void navigate(route)
      }
    })
    const offRefresh = bridge.onRefresh(() => {
      void queryClient.invalidateQueries({ queryKey: ['api'] })
      void queryClient.invalidateQueries({ queryKey: ['management'] })
    })
    const offVisibility = bridge.onWindowVisibility((hidden) => {
      setWindowHidden(hidden)
    })
    return () => {
      offNavigate()
      offRefresh()
      offVisibility()
    }
  }, [user, navigate, queryClient, setWindowHidden])

  // Notify on verified backend connectivity transitions (never on initial check)
  const prevBackendOk = useRef<boolean | null>(null)
  useEffect(() => {
    if (!user || backend.checking || !backend.result) return
    const currentOk = backend.result.ok
    if (prevBackendOk.current !== null && prevBackendOk.current !== currentOk) {
      if (!currentOk) {
        void sendNotification({
          category: 'backend',
          title: 'Mất kết nối Backend',
          body: 'Không thể liên lạc với máy chủ MAIN Smart Parking. Dữ liệu đang giữ snapshot gần nhất.',
          route: '/settings',
          dedupeKey: 'backend:disconnected',
          cooldownMs: 60_000
        })
      } else {
        void sendNotification({
          category: 'backend',
          title: 'Đã khôi phục kết nối Backend',
          body: 'Kết nối tới máy chủ đã ổn định trở lại.',
          route: '/dashboard',
          dedupeKey: 'backend:restored',
          cooldownMs: 30_000
        })
      }
    }
    prevBackendOk.current = currentOk
  }, [user, backend.checking, backend.result, sendNotification])

  // Notify when verified parking capacity transitions from available (>0) to full (0)
  const occupancy = useParkingOccupancy(origin)
  const prevFreeCount = useRef<number | null>(null)
  useEffect(() => {
    if (!user || !occupancy.data || occupancy.data.stale || occupancy.snapshotExpired || occupancy.isError) return
    const metrics = occupancyMetrics(occupancy.data)
    if (!metrics || metrics.total === 0 || occupancy.data.unknownCount > 0) return
    const free = occupancy.data.freeCount
    if (prevFreeCount.current !== null && prevFreeCount.current > 0 && free === 0) {
      void sendNotification({
        category: 'capacity',
        title: 'Bãi đỗ đã đầy',
        body: `Toàn bộ ${metrics.total} vị trí hiện đang được sử dụng.`,
        route: '/parking',
        dedupeKey: 'capacity:full',
        cooldownMs: 120_000
      })
    }
    prevFreeCount.current = free
  }, [user, occupancy.data, occupancy.snapshotExpired, occupancy.isError, sendNotification])

  // In-app keyboard shortcuts (safe inside inputs and RBAC-guarded)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.altKey || (!event.ctrlKey && !event.metaKey)) return
      if (isEditableTarget(event.target)) return

      const key = event.key.toLowerCase()
      const routeShortcuts: Record<string, string> = {
        '1': '/dashboard',
        '2': '/parking',
        '3': '/sessions',
        '4': '/cards',
        '5': '/users',
        ',': '/settings'
      }

      if (key in routeShortcuts && user) {
        const target = routeShortcuts[key]
        if (canAccessRoute(target, user.role)) {
          event.preventDefault()
          void navigate(target)
        }
        return
      }

      if (key === 'r') {
        event.preventDefault()
        void queryClient.invalidateQueries({ queryKey: ['api'] })
        void queryClient.invalidateQueries({ queryKey: ['management'] })
        return
      }

      if (key === 'f') {
        const searchInput = document.querySelector<HTMLInputElement>(
          '.shell-content input[type="search"], .shell-content input[aria-label*="Tìm"]'
        )
        if (searchInput) {
          event.preventDefault()
          searchInput.focus()
          searchInput.select()
        }
        return
      }

      if (key === 'e') {
        const exportBtn = document.querySelector<HTMLButtonElement>(
          '.shell-content button[data-export-csv="true"]:not(:disabled)'
        )
        if (exportBtn) {
          event.preventDefault()
          exportBtn.click()
        }
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [user, navigate, queryClient])
}
