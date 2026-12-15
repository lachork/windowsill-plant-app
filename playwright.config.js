// Dev-only. Run: npm test   (serves the repo on :8765 with Python, like the manual test notes in CLAUDE.md)
const { defineConfig, devices } = require('@playwright/test');
const iphone = { ...devices['iPhone 13'] };
module.exports = defineConfig({
  testDir: 'tests',
  testIgnore: ['**/perf/**', '**/.out/**'],
  timeout: 60_000,
  workers: 4,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:8765/', serviceWorkers: 'block' },
  webServer: { command: 'node tests/server.js 8765', url: 'http://localhost:8765/', reuseExistingServer: true },
  projects: [
    // Chromium with iPhone 13 size/UA/touch (fast, has every CDP tool) ...
    { name: 'iphone-chromium', use: { ...iphone, browserName: 'chromium' } },
    // ... and real WebKit (closest to iPhone Safari) for the specs tagged @webkit.
    { name: 'iphone-webkit', use: { ...iphone, browserName: 'webkit' }, grep: /@webkit/ }
  ]
});
