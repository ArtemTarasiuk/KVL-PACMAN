import { resolve } from 'node:path'
import { defineConfig } from 'vitest/config'

// Tests target pure game-logic modules (no DOM/canvas), so a node environment
// is sufficient. The @shared alias mirrors the app's build config.
export default defineConfig({
  resolve: {
    alias: {
      '@shared': resolve(__dirname, 'src/shared')
    }
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts']
  }
})
