/// <reference types="vite/client" />
import type { ElectronAPI } from '@shared/electron-api'

// Allow importing image assets as URL strings.
declare module '*.png' {
  const src: string
  export default src
}

declare global {
  interface Window {
    electronAPI: ElectronAPI
  }
}
