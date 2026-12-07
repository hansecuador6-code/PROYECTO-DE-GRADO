// Pruebas de extremo a extremo con Playwright.
// Levanta el servidor estático y verifica el arranque de la interfaz.
const { defineConfig, devices } = require("@playwright/test");

module.exports = defineConfig({
  testDir: "./tests/e2e",
  timeout: 30000,
  fullyParallel: false,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: "http://127.0.0.1:8080",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "movil", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: "node scripts/servir.mjs",
    url: "http://127.0.0.1:8080",
    reuseExistingServer: true,
    timeout: 20000,
    env: { PORT: "8080" },
  },
});
