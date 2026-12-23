import type { RouteResult } from '../../utils/parkingNavigation'
import type { Slot } from './ParkingMap'

export interface DigitalTwinSlotModel {
  slotId: string
  state: Slot['state']
  reportedState: Slot['reportedState']
  selected: boolean
  guided: boolean
  carVisible: boolean
}

export function buildDigitalTwinSlots(
  slots: Slot[],
  selectedId: string | null,
  route: RouteResult | null
): DigitalTwinSlotModel[] {
  return slots.map((slot) => ({
    slotId: slot.slotId,
    state: slot.state,
    reportedState: slot.reportedState,
    selected: selectedId === slot.slotId,
    guided: route?.targetSlotId === slot.slotId,
    carVisible: slot.state === 'OCCUPIED'
  }))
}
