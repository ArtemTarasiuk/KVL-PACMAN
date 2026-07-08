/**
 * The leaderboard diagnostics screen is developer-only. It is available:
 *   - always in dev (`npm run dev`), and
 *   - in a production build ONLY when explicitly enabled by building with
 *     `VITE_ENABLE_DIAGNOSTICS=true`.
 *
 * In a normal production build it is not reachable from the UI.
 */
export function isDiagnosticsEnabled(): boolean {
  if (import.meta.env.DEV) return true
  return import.meta.env.VITE_ENABLE_DIAGNOSTICS === 'true'
}
