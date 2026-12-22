import { matchRoutes } from 'react-router'
export { canAccessRoute } from '../../../shared/routePermissions'

export const routes = {
  landing: {
    path: '/',
    title: 'MAIN Smart Parking',
    description: 'Hệ thống quản lý bãi đỗ xe thông minh.',
    pending: ''
  },
  dashboard: {
    path: '/dashboard',
    title: 'Tổng quan',
    description: 'Truy cập các khu vực vận hành của bãi xe.',
    pending: ''
  },
  parking: {
    path: '/parking',
    title: 'Bãi đỗ xe',
    description: 'Theo dõi vị trí đỗ và trạng thái tại bãi.',
    pending: 'Sơ đồ vị trí đỗ sẽ được bổ sung ở Day 09.'
  },
  bookings: {
    path: '/bookings',
    title: 'Đặt chỗ đỗ xe',
    description: 'Kiểm tra chỗ trống và giữ chỗ trước khi đến bãi.',
    pending: ''
  },
  sessions: {
    path: '/parking-sessions',
    title: 'Xe vào / ra',
    description: 'Tra cứu phiên gửi xe và lượt quét tại cổng.',
    pending: 'Danh sách phiên và lượt quét sẽ được bổ sung ở Day 11.'
  },
  cards: {
    path: '/cards',
    title: 'Thẻ RFID',
    description: 'Tra cứu thẻ, chủ thẻ và hạn sử dụng.',
    pending: 'Quản lý thẻ sẽ được bổ sung ở Day 12.'
  },
  users: {
    path: '/users',
    title: 'Người dùng',
    description: 'Tra cứu tài khoản và trạng thái người dùng.',
    pending: 'Quản lý tài khoản sẽ được bổ sung ở Day 13.'
  },
  devices: {
    path: '/devices',
    title: 'Thiết bị IoT',
    description: 'Theo dõi thiết bị và thời điểm báo cáo cuối.',
    pending: 'Giám sát thiết bị sẽ được bổ sung ở Day 14.'
  },
  transactions: {
    path: '/transactions',
    title: 'Giao dịch',
    description: 'Tra cứu đơn gia hạn và biên nhận.',
    pending: 'Danh sách giao dịch sẽ được bổ sung ở Day 15.'
  },
  reports: {
    path: '/reports',
    title: 'Báo cáo',
    description: 'Xem báo cáo vận hành và dữ liệu tổng hợp.',
    pending: 'Báo cáo sẽ được bổ sung ở Day 15.'
  },
  logs: {
    path: '/logs',
    title: 'Nhật ký hệ thống',
    description: 'Tra cứu lịch sử thao tác quản trị.',
    pending: 'Chưa có màn hình đọc nhật ký từ máy chủ.'
  },
  settings: {
    path: '/settings',
    title: 'Cài đặt',
    description: 'Điều chỉnh giao diện trên máy này.',
    pending: ''
  },
  login: {
    path: '/login',
    title: 'Đăng nhập',
    description: 'Dùng tài khoản MAIN Smart Parking để vào ứng dụng.',
    pending: ''
  },
  register: {
    path: '/register',
    title: 'Đăng ký tài khoản',
    description: 'Tạo tài khoản người dùng mới cho MAIN Smart Parking.',
    pending: ''
  },
  forbidden: {
    path: '/403',
    title: 'Không có quyền truy cập',
    description: 'Màn hình dành cho trường hợp quyền truy cập bị từ chối.',
    pending: ''
  },
  showcase: {
    path: '/dev/components',
    title: 'Bộ giao diện',
    description: 'Thử component và trạng thái trực quan.',
    pending: ''
  },
  notFound: {
    path: '*',
    title: 'Không tìm thấy trang',
    description: 'Đường dẫn này không có trong ứng dụng.',
    pending: ''
  }
} as const

export const featurePages = [
  routes.parking,
  routes.bookings,
  routes.sessions,
  routes.cards,
  routes.users,
  routes.devices,
  routes.transactions,
  routes.reports,
  routes.logs
]

const matchableRoutes = Object.values(routes).filter(
  (route) => import.meta.env.DEV || route !== routes.showcase
)

export function getRoute(pathname: string): (typeof routes)[keyof typeof routes] {
  if (pathname === '/') return routes.dashboard
  return matchRoutes(matchableRoutes, pathname)?.[0]?.route ?? routes.notFound
}
