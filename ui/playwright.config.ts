import { defineConfig } from '@playwright/test'

/** Where the harness page is served: Vite on its own port, so it never meets the gallery or an app's dev server. */
const PORT = 5199
const HARNESS_URL = `http://localhost:${PORT}/e2e/harness/`

/** Browser tests of kit behaviour jsdom cannot show, such as the history handling of `Dialog`, against a page in `e2e/harness`. */
export default defineConfig({
  testDir: 'e2e',
  testMatch: '*.spec.ts',
  forbidOnly: !!process.env.CI,
  use: { baseURL: HARNESS_URL, browserName: 'chromium' },
  webServer: {
    command: `vite --port ${PORT} --strict-port`,
    url: HARNESS_URL,
    reuseExistingServer: false,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 10_000 },
    timeout: 60_000,
  },
})
