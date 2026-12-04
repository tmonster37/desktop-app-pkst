import { useEffect, useState } from 'react'

export function useAppVersion(): string | null {
  const [version, setVersion] = useState<string | null>(null)
  useEffect(() => {
    void window.parkingDesktop?.getAppVersion().then(setVersion, () => setVersion(null))
  }, [])
  return version
}
