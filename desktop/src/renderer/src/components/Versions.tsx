import { useEffect, useState } from 'react'

function Versions(): React.JSX.Element {
  const [status, setStatus] = useState('Đang đọc phiên bản…')

  useEffect(() => {
    void window.parkingDesktop.getAppVersion().then(
      (version) => setStatus(`Phiên bản ${version}`),
      () => setStatus('Không đọc được phiên bản')
    )
  }, [])

  return <p role="status">{status}</p>
}

export default Versions
