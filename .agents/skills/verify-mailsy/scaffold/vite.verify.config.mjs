// VERIFICATION SCAFFOLDING: serves the real renderer sources over HTTP so a
// headless browser can drive them with a fixture window.api mock. Not shipped,
// not part of the app build (see electron.vite.config.ts for the real config).
//
// For a human walkthrough, set VERIFY_MAILSY_MOCK=1: the fixture mock is
// injected into index.html so the served app opens on seed mail without
// Playwright. Reloading resets the in-memory mailbox.
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'

const here = dirname(fileURLToPath(import.meta.url))
const repoRoot =
  process.env.VERIFY_MAILSY_REPO || resolve(here, '..', '..', '..', '..')

function injectMock() {
  // Prepend the fixture import to the app entry so it runs before App reads
  // window.api, and it reaches the page through Vite's normal module request
  // for main.tsx. A separate <script> tag was fragile: the page CSP or a
  // blocked /@fs request left window.api undefined and the app crashed blank.
  const mockPath = resolve(here, '..', 'fixtures', 'api-mock.js')
  return {
    name: 'verify-mailsy-mock',
    enforce: 'pre',
    transform(code, id) {
      if (!/src[\\/]renderer[\\/]src[\\/]main\.tsx$/.test(id)) return null
      return { code: `import ${JSON.stringify(mockPath)}\n${code}`, map: null }
    }
  }
}

export default defineConfig({
  root: resolve(repoRoot, 'src/renderer'),
  plugins: [react(), ...(process.env.VERIFY_MAILSY_MOCK === '1' ? [injectMock()] : [])],
  resolve: {
    alias: {
      '@renderer': resolve(repoRoot, 'src/renderer/src')
    }
  },
  server: {
    host: '127.0.0.1',
    port: parseInt(process.env.VERIFY_MAILSY_PORT || '4317', 10),
    strictPort: true
  }
})
