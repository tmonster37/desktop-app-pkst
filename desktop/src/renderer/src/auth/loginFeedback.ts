import type { ApiErrorInfo } from '../../../shared/apiTypes'

export function loginFeedback(error: ApiErrorInfo): string {
  if (error.code === 'INVALID_CREDENTIALS') return 'Tên đăng nhập hoặc mật khẩu không đúng.'
  if (error.code === 'CSRF_INVALID') return 'Phiên bảo mật không hợp lệ. Hãy thử đăng nhập lại.'
  switch (error.kind) {
    case 'configuration':
      return 'Kiểm tra địa chỉ backend. Máy chủ từ xa cần dùng HTTPS.'
    case 'unauthorized':
      return 'Không xác minh được phiên đăng nhập. Hãy thử lại hoặc kiểm tra cấu hình cookie của backend.'
    case 'forbidden':
      return 'Máy chủ từ chối đăng nhập. Liên hệ quản trị viên nếu lỗi tiếp tục.'
    case 'rate-limited':
      return 'Bạn đã thử quá nhiều lần. Hãy đợi một lúc rồi thử lại.'
    case 'network':
      return 'Không kết nối được máy chủ. Kiểm tra mạng và địa chỉ backend.'
    case 'timeout':
      return 'Máy chủ phản hồi quá chậm. Hãy kiểm tra kết nối và thử lại.'
    case 'server':
    case 'unavailable':
      return 'Máy chủ đang gặp lỗi. Hãy thử lại sau.'
    case 'invalid-response':
      return 'Phản hồi đăng nhập không hợp lệ. Hãy kiểm tra địa chỉ backend.'
    case 'invalid-request':
      return 'Thông tin đăng nhập không hợp lệ. Hãy kiểm tra lại các trường.'
    case 'conflict':
      return 'Có một phiên đăng nhập đang được xử lý.'
    default:
      return 'Đăng nhập chưa hoàn tất. Hãy thử lại.'
  }
}
