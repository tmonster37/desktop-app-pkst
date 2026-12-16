import {
  Activity,
  ArrowLeftRight,
  CalendarCheck,
  CarFront,
  ChartNoAxesColumn,
  CreditCard,
  LayoutDashboard,
  LayoutTemplate,
  List,
  Radio,
  Settings,
  Users,
  type LucideIcon
} from 'lucide-react'
import { routes } from './routeConfig'

type MenuRoute = Pick<(typeof routes)[keyof typeof routes], 'path' | 'title'>
type NavigationItem = { route: MenuRoute; icon: LucideIcon }
type NavigationGroup = { title: string; items: NavigationItem[] }

export const navigationGroups: NavigationGroup[] = [
  {
    title: 'Tổng quan',
    items: [
      { route: routes.dashboard, icon: LayoutDashboard },
      { route: routes.parking, icon: CarFront },
      { route: routes.bookings, icon: CalendarCheck },
      { route: routes.sessions, icon: ArrowLeftRight }
    ]
  },
  {
    title: 'Quản lý',
    items: [
      { route: routes.cards, icon: CreditCard },
      { route: routes.users, icon: Users },
      { route: routes.devices, icon: Radio }
    ]
  },
  {
    title: 'Phân tích',
    items: [
      { route: routes.transactions, icon: Activity },
      { route: routes.reports, icon: ChartNoAxesColumn },
      { route: routes.logs, icon: List }
    ]
  },
  { title: 'Hệ thống', items: [{ route: routes.settings, icon: Settings }] },
  ...(import.meta.env.DEV
    ? [{ title: 'Phát triển', items: [{ route: routes.showcase, icon: LayoutTemplate }] }]
    : [])
]
