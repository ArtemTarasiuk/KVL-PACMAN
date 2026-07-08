import type { PlatformProvider } from './PlatformProvider'
import { ElectronPlatform } from './ElectronPlatform'
import { WebPlatform } from './WebPlatform'

export type { PlatformProvider, PlatformAppInfo } from './PlatformProvider'

/**
 * Selects the platform implementation at runtime. When the Electron preload
 * bridge is present we use it; otherwise we fall back to the browser/PWA
 * implementation. This lets one renderer bundle serve both targets.
 */
export function createPlatform(): PlatformProvider {
  if (typeof window !== 'undefined' && typeof window.electronAPI !== 'undefined') {
    return new ElectronPlatform()
  }
  return new WebPlatform()
}
