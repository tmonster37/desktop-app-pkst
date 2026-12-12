import { create } from 'zustand'
import {
  PARKING_INTERVAL_OPTIONS,
  SECONDARY_INTERVAL_OPTIONS
} from '../api/pollingPolicy'

export type ParkingIntervalMs = (typeof PARKING_INTERVAL_OPTIONS)[number]
export type SecondaryIntervalMs = (typeof SECONDARY_INTERVAL_OPTIONS)[number]

export interface MonitoringPreferences {
  autoRefresh: boolean
  parkingIntervalMs: ParkingIntervalMs
  deviceIntervalMs: SecondaryIntervalMs
  activityIntervalMs: SecondaryIntervalMs
}

interface MonitoringState extends MonitoringPreferences {
  realtimeConnected: boolean
  setRealtimeConnected(connected: boolean): void
  lastUpdatedAt: number | null
  connectionRestoredAt: number | null
  setAutoRefresh: (enabled: boolean) => void
  setParkingIntervalMs: (ms: ParkingIntervalMs) => void
  setDeviceIntervalMs: (ms: SecondaryIntervalMs) => void
  setActivityIntervalMs: (ms: SecondaryIntervalMs) => void
  markUpdated: (timestamp: number) => void
  markRecovered: (timestamp: number) => void
  clearRecovered: () => void
  resetSessionState: () => void
  restoreDefaults: () => void
}

const STORAGE_KEY = 'main-parking-monitoring'

export const DEFAULT_MONITORING: MonitoringPreferences = {
  autoRefresh: true,
  parkingIntervalMs: 3000,
  deviceIntervalMs: 10000,
  activityIntervalMs: 10000
}

function isParkingInterval(value: unknown): value is ParkingIntervalMs {
  return (
    typeof value === 'number' &&
    (PARKING_INTERVAL_OPTIONS as readonly number[]).includes(value)
  )
}

function isSecondaryInterval(value: unknown): value is SecondaryIntervalMs {
  return (
    typeof value === 'number' &&
    (SECONDARY_INTERVAL_OPTIONS as readonly number[]).includes(value)
  )
}

export function parseMonitoringPreferences(raw: string | null): MonitoringPreferences {
  if (!raw) return DEFAULT_MONITORING
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return DEFAULT_MONITORING
    }
    const candidate = parsed as Partial<MonitoringPreferences>
    return {
      autoRefresh:
        typeof candidate.autoRefresh === 'boolean'
          ? candidate.autoRefresh
          : DEFAULT_MONITORING.autoRefresh,
      parkingIntervalMs: isParkingInterval(candidate.parkingIntervalMs)
        ? candidate.parkingIntervalMs
        : DEFAULT_MONITORING.parkingIntervalMs,
      deviceIntervalMs: isSecondaryInterval(candidate.deviceIntervalMs)
        ? candidate.deviceIntervalMs
        : DEFAULT_MONITORING.deviceIntervalMs,
      activityIntervalMs: isSecondaryInterval(candidate.activityIntervalMs)
        ? candidate.activityIntervalMs
        : DEFAULT_MONITORING.activityIntervalMs
    }
  } catch {
    return DEFAULT_MONITORING
  }
}

function loadPreferences(): MonitoringPreferences {
  try {
    return parseMonitoringPreferences(window.localStorage.getItem(STORAGE_KEY))
  } catch {
    return DEFAULT_MONITORING
  }
}

function savePreferences(prefs: MonitoringPreferences): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs))
  } catch {
    // Ignore storage errors when localStorage is unavailable
  }
}

const initial = loadPreferences()

export const useMonitoringStore = create<MonitoringState>((set, get) => ({
  ...initial,
  realtimeConnected: false,
  setRealtimeConnected: (connected) => set({ realtimeConnected: connected }),
  lastUpdatedAt: null,
  connectionRestoredAt: null,
  setAutoRefresh: (autoRefresh) => {
    const next: MonitoringPreferences = {
      autoRefresh,
      parkingIntervalMs: get().parkingIntervalMs,
      deviceIntervalMs: get().deviceIntervalMs,
      activityIntervalMs: get().activityIntervalMs
    }
    savePreferences(next)
    set({ autoRefresh })
  },
  setParkingIntervalMs: (parkingIntervalMs) => {
    const validated = isParkingInterval(parkingIntervalMs)
      ? parkingIntervalMs
      : DEFAULT_MONITORING.parkingIntervalMs
    const next: MonitoringPreferences = {
      autoRefresh: get().autoRefresh,
      parkingIntervalMs: validated,
      deviceIntervalMs: get().deviceIntervalMs,
      activityIntervalMs: get().activityIntervalMs
    }
    savePreferences(next)
    set({ parkingIntervalMs: validated })
  },
  setDeviceIntervalMs: (deviceIntervalMs) => {
    const validated = isSecondaryInterval(deviceIntervalMs)
      ? deviceIntervalMs
      : DEFAULT_MONITORING.deviceIntervalMs
    const next: MonitoringPreferences = {
      autoRefresh: get().autoRefresh,
      parkingIntervalMs: get().parkingIntervalMs,
      deviceIntervalMs: validated,
      activityIntervalMs: get().activityIntervalMs
    }
    savePreferences(next)
    set({ deviceIntervalMs: validated })
  },
  setActivityIntervalMs: (activityIntervalMs) => {
    const validated = isSecondaryInterval(activityIntervalMs)
      ? activityIntervalMs
      : DEFAULT_MONITORING.activityIntervalMs
    const next: MonitoringPreferences = {
      autoRefresh: get().autoRefresh,
      parkingIntervalMs: get().parkingIntervalMs,
      deviceIntervalMs: get().deviceIntervalMs,
      activityIntervalMs: validated
    }
    savePreferences(next)
    set({ activityIntervalMs: validated })
  },
  markUpdated: (timestamp) => {
    const current = get().lastUpdatedAt
    if (current === null || timestamp > current) {
      set({ lastUpdatedAt: timestamp })
    }
  },
  markRecovered: (timestamp) => {
    set({ connectionRestoredAt: timestamp })
  },
  clearRecovered: () => {
    if (get().connectionRestoredAt !== null) {
      set({ connectionRestoredAt: null })
    }
  },
  resetSessionState: () => {
    set({ lastUpdatedAt: null, connectionRestoredAt: null, realtimeConnected: false })
  },
  restoreDefaults: () => {
    savePreferences(DEFAULT_MONITORING)
    set({ ...DEFAULT_MONITORING })
  }
}))
