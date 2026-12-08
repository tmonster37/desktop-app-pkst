import { useEffect, useState } from 'react'
import type { BackendConnection } from '../api/useBackendConnection'
import type { useTheme } from '../components/ui/useTheme'

const sidebarKey = 'main-parking-sidebar'

type SidebarPreference = { collapsed: boolean; setCollapsed: (collapsed: boolean) => void }
export type LayoutContext = ReturnType<typeof useTheme> &
  SidebarPreference & { version: string | null; backend: BackendConnection }

export function useSidebar(): SidebarPreference {
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(sidebarKey) === 'collapsed'
    } catch {
      return false
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem(sidebarKey, collapsed ? 'collapsed' : 'expanded')
    } catch {
      // Restricted storage still allows the current layout.
    }
  }, [collapsed])

  return { collapsed, setCollapsed }
}
