import { contextBridge, ipcRenderer } from 'electron'

const parkingDesktop = {
  getAppVersion: (): Promise<string> => ipcRenderer.invoke('app:get-version')
}

export type ParkingDesktop = typeof parkingDesktop

contextBridge.exposeInMainWorld('parkingDesktop', parkingDesktop)
