import { resolve } from 'node:path'
import { readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'

// Standalone browser/PWA build of the shared renderer/game. Outputs a static
// site to ./dist-web. No Electron main/preload here — renderer code only.

const pkg = JSON.parse(readFileSync(resolve(__dirname, 'package.json'), 'utf8'))

// Base path for hosting:
//   root (Azure / Vercel):        WEB_BASE unset → "/"
//   subpath (GitHub Pages):       WEB_BASE="/kvl-arcade/"
const base = process.env.WEB_BASE ?? '/'

const SUPABASE_ORIGIN = 'https://pqrgxhtckahvhkgvrylo.supabase.co'

// Dev CSP: allow Vite HMR (inline styles + websocket).
const DEV_CSP =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; " +
  `img-src 'self' data:; connect-src 'self' ${SUPABASE_ORIGIN} ws://localhost:* http://localhost:*; ` +
  "worker-src 'self'; manifest-src 'self'"

// Prod CSP: no localhost/ws, no 'unsafe-inline'. Hosts may additionally send
// this as a real HTTP header (see README) — a meta tag is the portable baseline.
const PROD_CSP =
  "default-src 'self'; script-src 'self'; style-src 'self'; " +
  `img-src 'self' data:; connect-src 'self' ${SUPABASE_ORIGIN}; worker-src 'self'; manifest-src 'self'`

/** Injects an environment-appropriate CSP <meta> at the top of <head>. */
function cspPlugin(): Plugin {
  return {
    name: 'kvl-web-csp',
    transformIndexHtml(_html, ctx) {
      const csp = ctx.server ? DEV_CSP : PROD_CSP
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
  root: resolve(__dirname, 'web'),
  base,
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  resolve: {
    alias: {
      '@shared': resolve(__dirname, 'src/shared'),
      '@renderer': resolve(__dirname, 'src/renderer')
    }
  },
  plugins: [cspPlugin()],
  build: {
    outDir: resolve(__dirname, 'dist-web'),
    emptyOutDir: true
  }
})
