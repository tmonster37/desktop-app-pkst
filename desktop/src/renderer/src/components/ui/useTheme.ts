import { useEffect, useLayoutEffect, useState } from 'react'

export type Theme = 'light' | 'dark' | 'system'
const storageKey = 'main-parking-theme'
const preference = '(prefers-color-scheme: dark)'

function readTheme(): Theme {
  try {
    const saved = localStorage.getItem(storageKey)
    if (saved === 'light' || saved === 'dark') return saved
  } catch {
    // Restricted storage still allows a theme for this session.
  }
  return 'system'
}

export function useTheme(): { theme: Theme; setTheme: (theme: Theme) => void } {
  const [theme, setTheme] = useState<Theme>(readTheme)
  useLayoutEffect(() => {
    const media = window.matchMedia(preference)
    const update = (): void => {
      document.documentElement.dataset.theme =
        theme === 'system' ? (media.matches ? 'dark' : 'light') : theme
    }
    update()
    if (theme !== 'system') return
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [theme])

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, theme)
    } catch {
      // The selected theme still applies for this session.
    }
  }, [theme])

  return { theme, setTheme }
}
