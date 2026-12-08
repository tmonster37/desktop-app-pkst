import { create } from 'zustand'
import {
  DEFAULT_NATIVE_PREFERENCES,
  type NativeNotificationRequest,
  type NativePreferences,
  type NativeSystemInfo
} from '../../../shared/nativeTypes'

interface NativeState {
  prefs: NativePreferences
  systemInfo: NativeSystemInfo | null
  loaded: boolean
  windowHidden: boolean
  initialize: () => Promise<void>
  updatePreferences: (patch: Partial<NativePreferences>) => Promise<void>
  setWindowHidden: (hidden: boolean) => void
  sendNotification: (request: NativeNotificationRequest) => Promise<boolean>
  quitApp: () => Promise<void>
}

export const useNativeStore = create<NativeState>((set, get) => ({
  prefs: DEFAULT_NATIVE_PREFERENCES,
  systemInfo: null,
  loaded: false,
  windowHidden: false,
  initialize: async () => {
    const bridge = window.parkingDesktop?.native
    if (!bridge || get().loaded) return
    try {
      const [prefs, systemInfo] = await Promise.all([
        bridge.getPreferences(),
        bridge.getSystemInfo()
      ])
      set({ prefs, systemInfo, loaded: true })
    } catch {
      set({ loaded: true })
    }
  },
  updatePreferences: async (patch) => {
    const optimistic = { ...get().prefs, ...patch }
    set({ prefs: optimistic })
    const bridge = window.parkingDesktop?.native
    if (!bridge) return
    try {
      const updated = await bridge.setPreferences(patch)
      set({ prefs: updated })
    } catch {
      // Keep optimistic state if bridge temporarily rejects
    }
  },
  setWindowHidden: (windowHidden) => set({ windowHidden }),
  sendNotification: async (request) => {
    const bridge = window.parkingDesktop?.native
    if (!bridge) return false
    try {
      return await bridge.notify(request)
    } catch {
      return false
    }
  },
  quitApp: async () => {
    await window.parkingDesktop?.native?.quit()
  }
}))
