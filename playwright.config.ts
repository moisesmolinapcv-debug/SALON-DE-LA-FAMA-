import { defineConfig, devices } from "@playwright/test";

// Tamaños de la sección 6.1 del PLAN DE TRABAJO.
export default defineConfig({
  testDir: "tests/e2e",
  // Sin service worker salvo en su propia prueba: así las pruebas con respuestas simuladas no cambian
  use: { baseURL: "http://localhost:3100", serviceWorkers: "block" },
  webServer: { command: "npm run start -- -p 3100", port: 3100, reuseExistingServer: true },
  projects: [
    { name: "android-360", use: { ...devices["Galaxy S9+"], viewport: { width: 360, height: 740 }, browserName: "chromium" } },
    { name: "phone-390-chromium", use: { ...devices["iPhone 13"], browserName: "chromium" } },
    // Safari de iOS real (WebKit). Se ejecuta en CI; requiere `npx playwright install webkit`.
    { name: "iphone-390-webkit", use: { ...devices["iPhone 13"] } },
    { name: "android-412", use: { ...devices["Pixel 7"], browserName: "chromium" } },
    { name: "tablet-768", use: { viewport: { width: 768, height: 1024 }, hasTouch: true } },
    { name: "desktop-1280", use: { viewport: { width: 1280, height: 800 } } },
  ],
});
