import { contextBridge, ipcRenderer } from 'electron'
import type { BackendBridge } from '../shared/apiTypes'

const backend: BackendBridge = {
  getConfig: () => ipcRenderer.invoke('backend:get-config'),
  read: (operation, requestId) => ipcRenderer.invoke('backend:read', operation, requestId),
  cancel: (requestId) => ipcRenderer.send('backend:cancel', requestId)
}

const parkingDesktop = {
  backend,
  getAppVersion: (): Promise<string> => ipcRenderer.invoke('app:get-version')
}

export type ParkingDesktop = typeof parkingDesktop

contextBridge.exposeInMainWorld('parkingDesktop', parkingDesktop)
