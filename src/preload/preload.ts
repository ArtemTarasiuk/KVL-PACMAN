import { contextBridge, ipcRenderer } from 'electron'
import { IPC_CHANNELS, type ElectronAPI, type PendingScore } from '../shared/electron-api'

// Whitelisted surface exposed to the renderer via contextBridge. Keep this
// intentionally tiny — the renderer talks to Supabase itself over the network;
// only device-id and the offline queue need main-process (userData) storage.
const api: ElectronAPI = {
  getAppInfo: () => ipcRenderer.invoke(IPC_CHANNELS.getInfo),
  quit: () => ipcRenderer.send(IPC_CHANNELS.quit),
  getDeviceId: () => ipcRenderer.invoke(IPC_CHANNELS.getDeviceId),
  getPendingScores: () => ipcRenderer.invoke(IPC_CHANNELS.getPendingScores),
  setPendingScores: (scores: PendingScore[]) =>
    ipcRenderer.invoke(IPC_CHANNELS.setPendingScores, scores)
}

contextBridge.exposeInMainWorld('electronAPI', api)
