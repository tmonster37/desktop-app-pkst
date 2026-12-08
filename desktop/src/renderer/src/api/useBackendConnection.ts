import { useQuery } from '@tanstack/react-query'
import type { ApiConfig, ApiErrorInfo, BackendCheck } from '../../../shared/apiTypes'
import type { Tone } from '../components/ui/Display'
import { HEALTH_DEGRADED_MS, HEALTH_HEALTHY_MS } from './pollingPolicy'
import { checkConnection } from './services'

const feedback = {
  configuration: 'Kiểm tra cấu hình địa chỉ và thời gian chờ của backend.',
  network: 'Kiểm tra mạng và xác nhận backend đang chạy.',
  timeout: 'Backend chưa phản hồi trong thời gian chờ. Kiểm tra mạng hoặc thử lại.',
  cancelled: 'Yêu cầu đã được hủy.',
  'invalid-request': 'Backend đã từ chối yêu cầu kiểm tra.',
  unauthorized: 'Máy chủ đã phản hồi nhưng yêu cầu cần xác thực.',
  forbidden: 'Máy chủ đã phản hồi nhưng từ chối quyền truy cập.',
  'not-found': 'Không tìm thấy API kiểm tra. Kiểm tra địa chỉ backend.',
  conflict: 'Backend báo xung đột khi xử lý yêu cầu.',
  'rate-limited': 'Backend giới hạn yêu cầu. Hãy thử lại sau.',
  server: 'Backend gặp lỗi. Thử lại hoặc kiểm tra dịch vụ.',
  unavailable: 'Dịch vụ tạm thời chưa sẵn sàng.',
  'invalid-response': 'Phản hồi không khớp API của MAIN Smart Parking.',
  unknown: 'Không đọc được kết quả kiểm tra. Hãy thử lại.'
} satisfies Record<ApiErrorInfo['kind'], string>

function errorLabel(kind: ApiErrorInfo['kind']): { label: string; tone: Tone } {
  switch (kind) {
    case 'network':
    case 'timeout':
      return { label: 'Mất kết nối', tone: 'danger' }
    case 'unauthorized':
      return { label: 'Cần xác thực', tone: 'warning' }
    case 'forbidden':
      return { label: 'Bị từ chối', tone: 'warning' }
    case 'server':
    case 'unavailable':
      return { label: 'Lỗi máy chủ', tone: 'danger' }
    default:
      return { label: 'Chưa xác minh', tone: 'warning' }
  }
}

type Status = { label: string; tone: Tone }

export type BackendConnection = {
  config: ApiConfig | undefined
  status: Status
  checking: boolean
  result: BackendCheck | undefined
  message: string | undefined
  test(): void
}

function connectionStatus(checking: boolean, config?: ApiConfig, result?: BackendCheck): Status {
  if (checking) return { label: 'Đang kiểm tra', tone: 'info' }
  if (config?.state === 'missing') return { label: 'Chưa cấu hình', tone: 'neutral' }
  if (config?.state === 'invalid') return { label: 'Cấu hình không hợp lệ', tone: 'warning' }
  if (!result) return { label: 'Chưa rõ', tone: 'neutral' }
  return result.ok ? { label: 'Đã kết nối', tone: 'success' } : errorLabel(result.error.kind)
}

export function useBackendConnection(monitor = true): BackendConnection {
  const configQuery = useQuery({
    queryKey: ['api', 'config'],
    queryFn: () => window.parkingDesktop.backend.getConfig(),
    staleTime: Infinity,
    networkMode: 'always',
    retry: false
  })
  const config = configQuery.data
  const probe = useQuery({
    queryKey: ['api', config?.baseUrl, 'connection'],
    queryFn: ({ signal }) => checkConnection(signal),
    enabled: config?.state === 'configured',
    networkMode: 'always',
    retry: false,
    refetchOnReconnect: 'always',
    refetchInterval: (current) => {
      if (!monitor) return false
      const latest = current.state.data
      if (latest && !latest.ok) return HEALTH_DEGRADED_MS
      return HEALTH_HEALTHY_MS
    },
    refetchIntervalInBackground: false
  })
  const checking = configQuery.isFetching || probe.isFetching
  const result = probe.data
  const error = result && !result.ok ? result.error : undefined

  return {
    config,
    status: connectionStatus(checking, config, result),
    checking,
    result,
    message: error ? feedback[error.kind] : configQuery.isError ? feedback.unknown : undefined,
    test: () => void probe.refetch({ cancelRefetch: false })
  }
}
