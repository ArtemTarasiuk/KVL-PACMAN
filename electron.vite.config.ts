import { resolve } from 'node:path'
import { readFileSync } from 'node:fs'
import { defineConfig, externalizeDepsPlugin } from 'electron-vite'
import type { Plugin } from 'vite'

// Shared path aliases used across the three Electron processes.
const alias = {
  '@shared': resolve(__dirname, 'src/shared'),
  '@renderer': resolve(__dirname, 'src/renderer')
}

// App version injected at build time (used by the shared WebPlatform code path).
const appVersion = JSON.parse(readFileSync(resolve(__dirname, 'package.json'), 'utf8')).version

// The leaderboard talks to Supabase over HTTPS, so it must be allowed in
// connect-src (both dev and prod).
const SUPABASE_ORIGIN = 'https://pqrgxhtckahvhkgvrylo.supabase.co'

// Development CSP: allow Vite's injected inline styles and HMR websocket.
const DEV_CSP =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; " +
  `img-src 'self' data:; connect-src 'self' ${SUPABASE_ORIGIN} ws://localhost:* http://localhost:*`

// Production CSP: no localhost/ws, no 'unsafe-inline'. Vite extracts CSS to a
// linked stylesheet and the bundle is same-origin, so 'self' is sufficient.
const PROD_CSP =
  "default-src 'self'; script-src 'self'; style-src 'self'; " +
  `img-src 'self'; connect-src 'self' ${SUPABASE_ORIGIN}`

/** Injects an environment-appropriate CSP <meta> into index.html. */
function cspPlugin(): Plugin {
  return {
    name: 'kvl-csp-meta',
    transformIndexHtml(_html, ctx) {
      // ctx.server is defined only during `vite dev`.
      const csp = ctx.server ? DEV_CSP : PROD_CSP
      // Prepend to <head> so the policy precedes (and therefore governs) the
      // injected <script>/<link> tags.
      return [
        {
          tag: 'meta',
          attrs: { 'http-equiv': 'Content-Security-Policy', content: csp },
          injectTo: 'head-prepend'
        }
      ]
    }
  }
}

export default defineConfig({
  // Main process (Node.js context).
  main: {
    resolve: { alias },
    plugins: [externalizeDepsPlugin()],
    build: {
      lib: {
        entry: resolve(__dirname, 'src/main/main.ts')
      }
    }
  },

  // Preload script (isolated bridge between main and renderer).
  preload: {
    resolve: { alias },
    plugins: [externalizeDepsPlugin()],
    build: {
      lib: {
        entry: resolve(__dirname, 'src/preload/preload.ts')
      }
    }
  },

  // Renderer process (Chromium / DOM context).
  renderer: {
    root: 'src/renderer',
    resolve: { alias },
    define: { __APP_VERSION__: JSON.stringify(appVersion) },
    plugins: [cspPlugin()],
    build: {
      rollupOptions: {
        input: resolve(__dirname, 'src/renderer/index.html')
      }
    }
  }
})
