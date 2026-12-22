import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import type { BackendBridge, RealtimeMessage } from '../shared/apiTypes'
import type { NativeBridge } from '../shared/nativeTypes'

const backend: BackendBridge = {
  onRealtime: (handler) => subscribe<RealtimeMessage>('backend:realtime', handler),
  getConfig: () => ipcRenderer.invoke('backend:get-config'),
  saveServerConfig: (url, timeout) => ipcRenderer.invoke('backend:save-server-config', url, timeout),
  restore: (requestId) => ipcRenderer.invoke('backend:restore', requestId),
  logout: () => ipcRenderer.invoke('backend:logout'),
  read: (operation, requestId) => ipcRenderer.invoke('backend:read', operation, requestId),
  getOrder: (id, requestId) => ipcRenderer.invoke('backend:get-order', id, requestId),
  managementRead: (resource, query, requestId) =>
    ipcRenderer.invoke('backend:management-read', resource, query, requestId),
  managementWrite: (action, payload, requestId) =>
    ipcRenderer.invoke('backend:management-write', action, payload, requestId),
  login: (credentials, requestId) => ipcRenderer.invoke('backend:login', credentials, requestId),
  register: (payload, requestId) => ipcRenderer.invoke('backend:register', payload, requestId),
  cancel: (requestId) => ipcRenderer.send('backend:cancel', requestId)
}

function subscribe<T>(channel: string, handler: (value: T) => void): () => void {
  const listener = (_event: IpcRendererEvent, value: T): void => handler(value)
  ipcRenderer.on(channel, listener)
  return () => {
    ipcRenderer.removeListener(channel, listener)
  }
}

const native: NativeBridge = {
  getPreferences: () => ipcRenderer.invoke('native:get-preferences'),
  setPreferences: (patch) => ipcRenderer.invoke('native:set-preferences', patch),
  getSystemInfo: () => ipcRenderer.invoke('native:get-system-info'),
  notify: (request) => ipcRenderer.invoke('native:notify', request),
  exportCsv: (request) => ipcRenderer.invoke('native:export-csv', request),
  setSessionState: (state) => ipcRenderer.invoke('native:set-session-state', state),
  quit: () => ipcRenderer.invoke('native:quit'),
  openExternalUrl: (url) => ipcRenderer.invoke('native:open-external-url', url),
  getCameraPreview: () => ipcRenderer.invoke('native:get-camera-preview'),
  onNavigate: (handler) => subscribe<string>('native:navigate', handler),
  onRefresh: (handler) => subscribe<void>('native:refresh', handler),
  onWindowVisibility: (handler) => subscribe<boolean>('native:window-visibility', handler)
}

const parkingDesktop = {
  backend,
  native,
  getAppVersion: (): Promise<string> => ipcRenderer.invoke('app:get-version')
}

export type ParkingDesktop = typeof parkingDesktop

contextBridge.exposeInMainWorld('parkingDesktop', parkingDesktop)
