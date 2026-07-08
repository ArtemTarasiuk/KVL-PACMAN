import { describe, expect, it, vi } from 'vitest'
import { isValidUuid, resolveDeviceId, type DeviceIdStorage } from '../src/main/DeviceIdService'

/** In-memory storage double standing in for the userData file. */
function memoryStorage(initial: string | null = null): DeviceIdStorage & { value: string | null } {
  return {
    value: initial,
    read() {
      return this.value
    },
    write(id: string) {
      this.value = id
    }
  }
}

const SAMPLE_UUID = '123e4567-e89b-42d3-a456-426614174000'

describe('resolveDeviceId', () => {
  it('generates and persists a new id on first launch', () => {
    const storage = memoryStorage(null)
    const generate = vi.fn(() => SAMPLE_UUID)
    const id = resolveDeviceId(storage, generate)
    expect(id).toBe(SAMPLE_UUID)
    expect(storage.value).toBe(SAMPLE_UUID)
    expect(generate).toHaveBeenCalledTimes(1)
  })

  it('reuses the persisted id on subsequent launches', () => {
    const storage = memoryStorage(SAMPLE_UUID)
    const generate = vi.fn(() => 'should-not-be-used')
    const id = resolveDeviceId(storage, generate)
    expect(id).toBe(SAMPLE_UUID)
    expect(generate).not.toHaveBeenCalled()
  })

  it('regenerates when the stored value is missing or corrupt', () => {
    const storage = memoryStorage('not-a-uuid')
    const generate = vi.fn(() => SAMPLE_UUID)
    const id = resolveDeviceId(storage, generate)
    expect(id).toBe(SAMPLE_UUID)
    expect(storage.value).toBe(SAMPLE_UUID)
    expect(generate).toHaveBeenCalledTimes(1)
  })
})

describe('isValidUuid', () => {
  it('accepts canonical UUIDs and rejects junk', () => {
    expect(isValidUuid(SAMPLE_UUID)).toBe(true)
    expect(isValidUuid('nope')).toBe(false)
    expect(isValidUuid(null)).toBe(false)
    expect(isValidUuid('')).toBe(false)
  })
})
