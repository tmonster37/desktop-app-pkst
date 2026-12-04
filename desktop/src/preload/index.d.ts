import type { ParkingDesktop } from './index'

declare global {
  interface Window {
    parkingDesktop: ParkingDesktop
  }
}
