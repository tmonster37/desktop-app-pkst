import { useEffect, useRef } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import type { BackendData } from '../../../shared/apiContracts'
import type { BackendConnection } from '../api/useBackendConnection'
import { deviceService, managementRead } from '../api/services'
import { useParkingOccupancy } from '../api/useParkingOccupancy'
import { useAuth } from '../auth/authStore'
import { occupancyMetrics } from '../pages/dashboardMetrics'
import { canAccessRoute } from '../routes/routeConfig'
import { useMonitoringStore } from '../stores/monitoringStore'
import { useNativeStore } from '../stores/nativeStore'
import { readVoiceEnabled, speakVietnamese } from '../utils/voiceGuide'
import { diffDenyScanAlerts, diffDeviceAlerts } from './globalAlerts'

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  const tag = target.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable
}

export function useNativeFeatures(
  backend: BackendConnection,
  options?: { onToggleCommandPalette?: () => void }
): void {
  const { session } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const user = session.status === 'authenticated' ? session.user : null
  const userId = user?.id ?? null
  const role = user?.role ?? null
  const isAdmin = role === 'ADMIN'
  const origin = backend.config?.baseUrl

  const initialize = useNativeStore((s) => s.initialize)
  const setWindowHidden = useNativeStore((s) => s.setWindowHidden)
  const sendNotification = useNativeStore((s) => s.sendNotification)
  const backgroundMonitoring = useNativeStore((s) => s.prefs.backgroundMonitoring)
  const autoRefresh = useMonitoringStore((s) => s.autoRefresh)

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

  // Notify + speak when verified parking capacity transitions from available (>0) to full (0)
  const occupancy = useParkingOccupancy(origin)
  const prevFreeCount = useRef<number | null>(null)
  const prevCapacityUser = useRef<string | null>(null)
  useEffect(() => {
    if (prevCapacityUser.current !== userId) {
      prevCapacityUser.current = userId
      prevFreeCount.current = null
    }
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
      if (readVoiceEnabled()) {
        speakVietnamese('Cảnh báo, bãi đỗ xe đã hết chỗ trống.', {
          dedupeKey: 'capacity:full',
          cooldownMs: 120_000
        })
      }
    }
    prevFreeCount.current = free
  }, [user, userId, occupancy.data, occupancy.snapshotExpired, occupancy.isError, sendNotification])

  // Global device ONLINE <-> OFFLINE monitoring (ADMIN only, active across all tabs & tray)
  const deviceAlertQuery = useQuery({
    queryKey: ['api', origin, 'devices-alert', userId],
    queryFn: ({ signal }) => deviceService.list(signal),
    enabled: Boolean(origin && isAdmin && userId),
    refetchInterval: autoRefresh ? 10_000 : false,
    refetchIntervalInBackground: backgroundMonitoring,
    staleTime: 5_000
  })
  const prevDeviceMapRef = useRef<Map<string, string>>(new Map())
  const deviceSeededUserRef = useRef<string | null>(null)
  useEffect(() => {
    if (deviceSeededUserRef.current !== userId) {
      prevDeviceMapRef.current = new Map()
      deviceSeededUserRef.current = null
    }
    if (!isAdmin || !userId || !deviceAlertQuery.data) return
    const wasSeeded = deviceSeededUserRef.current === userId
    const alerts = diffDeviceAlerts(prevDeviceMapRef.current, deviceAlertQuery.data, wasSeeded)
    if (!wasSeeded) {
      deviceSeededUserRef.current = userId
      return
    }
    for (const alert of alerts) {
      void sendNotification({
        category: 'device',
        title: alert.title,
        body: alert.body,
        route: '/devices',
        dedupeKey: alert.dedupeKey,
        cooldownMs: alert.cooldownMs
      })
      if (readVoiceEnabled()) {
        speakVietnamese(alert.speech, {
          dedupeKey: alert.dedupeKey,
          cooldownMs: alert.cooldownMs
        })
      }
    }
  }, [isAdmin, userId, deviceAlertQuery.data, sendNotification])

  // Global gate DENY scan monitoring (ADMIN only, invalidated instantly via WebSocket)
  const denyScanQuery = useQuery({
    queryKey: ['management', 'scans-deny-alert', userId],
    queryFn: ({ signal }) =>
      managementRead<BackendData['scanLogs']>(
        'scans',
        { page: 0, size: 10, decision: 'DENY' },
        signal
      ),
    enabled: Boolean(origin && isAdmin && userId),
    refetchInterval: autoRefresh ? 5_000 : false,
    refetchIntervalInBackground: backgroundMonitoring,
    staleTime: 3_000
  })
  const seenDenyIdsRef = useRef<Set<string>>(new Set())
  const scanSeededUserRef = useRef<string | null>(null)
  useEffect(() => {
    if (scanSeededUserRef.current !== userId) {
      seenDenyIdsRef.current = new Set()
      scanSeededUserRef.current = null
    }
    if (!isAdmin || !userId || !denyScanQuery.data) return
    const wasSeeded = scanSeededUserRef.current === userId
    const alerts = diffDenyScanAlerts(seenDenyIdsRef.current, denyScanQuery.data.items, wasSeeded)
    if (!wasSeeded) {
      scanSeededUserRef.current = userId
      return
    }
    for (const alert of alerts) {
      void sendNotification({
        category: 'rfid',
        title: alert.title,
        body: alert.body,
        route: '/parking-sessions?tab=scans&decision=DENY',
        dedupeKey: alert.dedupeKey,
        cooldownMs: alert.cooldownMs
      })
      if (readVoiceEnabled()) {
        speakVietnamese(alert.speech, {
          dedupeKey: alert.dedupeKey,
          cooldownMs: alert.cooldownMs
        })
      }
    }
  }, [isAdmin, userId, denyScanQuery.data, sendNotification])

  // In-app keyboard shortcuts (safe inside inputs except Ctrl+K, RBAC-guarded)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'F5' && !event.altKey && !event.ctrlKey && !event.metaKey) {
        if (isEditableTarget(event.target)) return
        event.preventDefault()
        void queryClient.invalidateQueries({ queryKey: ['api'] })
        void queryClient.invalidateQueries({ queryKey: ['management'] })
        return
      }

      if (event.altKey || (!event.ctrlKey && !event.metaKey)) return
      const key = event.key.toLowerCase()

      if (key === 'k' && options?.onToggleCommandPalette) {
        event.preventDefault()
        options.onToggleCommandPalette()
        return
      }

      if (isEditableTarget(event.target)) return

      const routeShortcuts: Record<string, string> = {
        '1': '/dashboard',
        '2': '/parking',
        '3': '/parking-sessions',
        '4': '/cards',
        '5': '/bookings',
        '6': user?.role === 'ADMIN' ? '/devices' : '/transactions',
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
  }, [user, navigate, queryClient, options])
}
