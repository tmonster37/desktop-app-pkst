import type { BackendConnection } from '../api/useBackendConnection'
import { Badge, Card, ErrorState } from '../components/ui/Display'
import { Button } from '../components/ui/Controls'

export function BackendConnectionCard({
  connection
}: {
  connection: BackendConnection
}): React.JSX.Element {
  const { config, status, checking, result, message, test } = connection
  const httpStatus = result?.ok ? result.httpStatus : result?.error.httpStatus

  return (
    <Card title="Kết nối backend">
      <dl className="shell-settings-info">
        <div>
          <dt>Địa chỉ API</dt>
          <dd className="shell-api-address">{config?.baseUrl ?? '—'}</dd>
        </div>
        <div>
          <dt>Thời gian chờ</dt>
          <dd>{config ? `${config.timeoutMs.toLocaleString('vi-VN')} ms` : '—'}</dd>
        </div>
        <div>
          <dt>Trạng thái</dt>
          <dd>
            <Badge tone={status.tone}>{status.label}</Badge>
          </dd>
        </div>
        <div>
          <dt>Lần kiểm tra cuối</dt>
          <dd>{result ? new Date(result.checkedAt).toLocaleString('vi-VN') : '—'}</dd>
        </div>
        <div>
          <dt>Kết quả thành công hiện tại</dt>
          <dd>{result?.ok ? new Date(result.checkedAt).toLocaleString('vi-VN') : 'Chưa có'}</dd>
        </div>
        <div>
          <dt>Mã HTTP</dt>
          <dd>{httpStatus ?? '—'}</dd>
        </div>
        <div>
          <dt>Thời gian phản hồi</dt>
          <dd>{result ? `${result.durationMs} ms` : '—'}</dd>
        </div>
      </dl>
      <div className="shell-settings-row">
        {config?.state !== 'configured' && (
          <p>Đặt địa chỉ API bằng biến PARKING_API_BASE_URL rồi mở lại ứng dụng.</p>
        )}
        <Button
          variant="outline"
          disabled={config?.state !== 'configured'}
          loading={checking}
          onClick={test}
        >
          Kiểm tra kết nối
        </Button>
      </div>
      {message && !checking && <ErrorState title={status.label} description={message} />}
    </Card>
  )
}
