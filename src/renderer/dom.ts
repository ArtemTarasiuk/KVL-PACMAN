/**
 * Type-safe element lookup. Throws if the selector matches nothing, so callers
 * get a clear error instead of a silent `null` (and avoid unchecked `as` casts).
 */
export function queryRequired<T extends Element>(root: ParentNode, selector: string): T {
  const el = root.querySelector<T>(selector)
  if (!el) {
    throw new Error(`Required element not found for selector: ${selector}`)
  }
  return el
}
