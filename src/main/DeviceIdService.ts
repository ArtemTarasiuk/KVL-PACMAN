// Pure, Electron-free device-id resolution so it can be unit tested with an
// in-memory storage. The Electron/file wiring lives in main.ts.

/** Minimal persistence abstraction for the device id. */
export interface DeviceIdStorage {
  read(): string | null
  write(id: string): void
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function isValidUuid(value: string | null | undefined): value is string {
  return typeof value === 'string' && UUID_RE.test(value)
}

/**
 * Returns the persisted device id, generating and storing a new one on first
 * launch (or if the stored value is missing/corrupt). Deterministic given its
 * inputs — the `generate` factory is injected for testability.
 */
export function resolveDeviceId(storage: DeviceIdStorage, generate: () => string): string {
  const existing = storage.read()
  if (isValidUuid(existing)) return existing
  const id = generate()
  storage.write(id)
  return id
}
