import { contextBridge, ipcRenderer } from 'electron'
import type { BackendBridge } from '../shared/apiTypes'

const backend: BackendBridge = {
  getConfig: () => ipcRenderer.invoke('backend:get-config'),
  restore: (requestId) => ipcRenderer.invoke('backend:restore', requestId),
  logout: () => ipcRenderer.invoke('backend:logout'),
  read: (operation, requestId) => ipcRenderer.invoke('backend:read', operation, requestId),
  login: (credentials, requestId) => ipcRenderer.invoke('backend:login', credentials, requestId),
  cancel: (requestId) => ipcRenderer.send('backend:cancel', requestId)
}

const parkingDesktop = {
  backend,
  getAppVersion: (): Promise<string> => ipcRenderer.invoke('app:get-version')
}

export type ParkingDesktop = typeof parkingDesktop

contextBridge.exposeInMainWorld('parkingDesktop', parkingDesktop)
