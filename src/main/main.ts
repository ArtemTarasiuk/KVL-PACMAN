import { app, BrowserWindow, ipcMain, shell } from 'electron'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { IPC_CHANNELS, type PendingScore } from '../shared/electron-api'
import { resolveDeviceId, type DeviceIdStorage } from './DeviceIdService'
import { readJsonFile, readTextFile, writeJsonFile, writeTextFile } from './fileStore'

// electron-vite exposes the dev server URL via this env var during `dev`.
const RENDERER_DEV_URL = process.env['ELECTRON_RENDERER_URL']

/** Only these protocols may be handed to the OS via shell.openExternal. */
function isAllowedExternalUrl(rawUrl: string): boolean {
  try {
    const url = new URL(rawUrl)
    // https for web links; mailto for support/contact links. Nothing else.
    return url.protocol === 'https:' || url.protocol === 'mailto:'
  } catch {
    return false
  }
}

function createWindow(): void {
  const window = new BrowserWindow({
    width: 900,
    height: 760,
    minWidth: 760,
    minHeight: 660,
    show: false,
    backgroundColor: '#0d1117',
    title: 'KVL Group Arcade',
    autoHideMenuBar: true,
    webPreferences: {
      // Load the isolated bridge; renderer never touches Node directly.
      preload: join(__dirname, '../preload/preload.js'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  // Avoid a white flash: only show once the first paint is ready.
  window.on('ready-to-show', () => window.show())

  // Open only vetted external links in the system browser; deny everything else
  // (and never open a new Electron window).
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (isAllowedExternalUrl(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })

  // Block unexpected top-level navigation. The renderer is a single-page app;
  // the only legitimate navigation target is the Vite dev server during `dev`.
  window.webContents.on('will-navigate', (event, url) => {
    if (RENDERER_DEV_URL && url.startsWith(RENDERER_DEV_URL)) return
    event.preventDefault()
  })

  if (RENDERER_DEV_URL) {
    void window.loadURL(RENDERER_DEV_URL)
  } else {
    void window.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

// ---- userData-backed persistence (never touched by the renderer directly) --

function deviceIdFile(): string {
  return join(app.getPath('userData'), 'device-id')
}

function pendingScoresFile(): string {
  return join(app.getPath('userData'), 'pending-scores.json')
}

const deviceIdStorage: DeviceIdStorage = {
  read: () => readTextFile(deviceIdFile())?.trim() ?? null,
  write: (id) => writeTextFile(deviceIdFile(), id)
}

/** Lazily resolved once per process; stable across launches via userData. */
let cachedDeviceId: string | null = null
function getDeviceId(): string {
  if (!cachedDeviceId) {
    cachedDeviceId = resolveDeviceId(deviceIdStorage, () => randomUUID())
  }
  return cachedDeviceId
}

// ---- Minimal IPC surface ---------------------------------------------------

// Read-only app metadata...
ipcMain.handle(IPC_CHANNELS.getInfo, () => ({
  name: app.getName(),
  version: app.getVersion(),
  platform: process.platform
}))

// ...explicit quit (instead of window.close())...
ipcMain.on(IPC_CHANNELS.quit, () => app.quit())

// ...the stable device id...
ipcMain.handle(IPC_CHANNELS.getDeviceId, () => getDeviceId())

// ...and the offline pending-score queue (persisted in userData).
ipcMain.handle(IPC_CHANNELS.getPendingScores, () =>
  readJsonFile<PendingScore[]>(pendingScoresFile(), [])
)
ipcMain.handle(IPC_CHANNELS.setPendingScores, (_event, scores: PendingScore[]) => {
  // Defensive: only persist a plain array.
  writeJsonFile(pendingScoresFile(), Array.isArray(scores) ? scores : [])
})

void app.whenReady().then(() => {
  createWindow()

  app.on('activate', () => {
    // macOS: re-create a window when the dock icon is clicked and none are open.
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  // Standard behavior: quit on Windows/Linux, stay resident on macOS.
  if (process.platform !== 'darwin') app.quit()
})
