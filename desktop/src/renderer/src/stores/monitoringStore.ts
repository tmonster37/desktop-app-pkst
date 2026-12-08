import { create } from 'zustand'

export type ParkingIntervalMs = 3000 | 5000 | 10000 | 15000
export type SecondaryIntervalMs = 10000 | 15000 | 30000

export interface MonitoringPreferences {
  autoRefresh: boolean
  parkingIntervalMs: ParkingIntervalMs
  deviceIntervalMs: SecondaryIntervalMs
  activityIntervalMs: SecondaryIntervalMs
}

interface MonitoringState extends MonitoringPreferences {
  lastUpdatedAt: number | null
  setAutoRefresh: (enabled: boolean) => void
  setParkingIntervalMs: (ms: ParkingIntervalMs) => void
  setDeviceIntervalMs: (ms: SecondaryIntervalMs) => void
  setActivityIntervalMs: (ms: SecondaryIntervalMs) => void
  markUpdated: (timestamp: number) => void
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
  return value === 3000 || value === 5000 || value === 10000 || value === 15000
}

function isSecondaryInterval(value: unknown): value is SecondaryIntervalMs {
  return value === 10000 || value === 15000 || value === 30000
}

function loadPreferences(): MonitoringPreferences {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return DEFAULT_MONITORING
    const parsed = JSON.parse(raw) as Partial<MonitoringPreferences>
    return {
      autoRefresh:
        typeof parsed.autoRefresh === 'boolean'
          ? parsed.autoRefresh
          : DEFAULT_MONITORING.autoRefresh,
      parkingIntervalMs: isParkingInterval(parsed.parkingIntervalMs)
        ? parsed.parkingIntervalMs
        : DEFAULT_MONITORING.parkingIntervalMs,
      deviceIntervalMs: isSecondaryInterval(parsed.deviceIntervalMs)
        ? parsed.deviceIntervalMs
        : DEFAULT_MONITORING.deviceIntervalMs,
      activityIntervalMs: isSecondaryInterval(parsed.activityIntervalMs)
        ? parsed.activityIntervalMs
        : DEFAULT_MONITORING.activityIntervalMs
    }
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
  lastUpdatedAt: null,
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
    const next: MonitoringPreferences = {
      autoRefresh: get().autoRefresh,
      parkingIntervalMs,
      deviceIntervalMs: get().deviceIntervalMs,
      activityIntervalMs: get().activityIntervalMs
    }
    savePreferences(next)
    set({ parkingIntervalMs })
  },
  setDeviceIntervalMs: (deviceIntervalMs) => {
    const next: MonitoringPreferences = {
      autoRefresh: get().autoRefresh,
      parkingIntervalMs: get().parkingIntervalMs,
      deviceIntervalMs,
      activityIntervalMs: get().activityIntervalMs
    }
    savePreferences(next)
    set({ deviceIntervalMs })
  },
  setActivityIntervalMs: (activityIntervalMs) => {
    const next: MonitoringPreferences = {
      autoRefresh: get().autoRefresh,
      parkingIntervalMs: get().parkingIntervalMs,
      deviceIntervalMs: get().deviceIntervalMs,
      activityIntervalMs
    }
    savePreferences(next)
    set({ activityIntervalMs })
  },
  markUpdated: (timestamp) => {
    const current = get().lastUpdatedAt
    if (current === null || timestamp > current) {
      set({ lastUpdatedAt: timestamp })
    }
  },
  restoreDefaults: () => {
    savePreferences(DEFAULT_MONITORING)
    set({ ...DEFAULT_MONITORING })
  }
}))
