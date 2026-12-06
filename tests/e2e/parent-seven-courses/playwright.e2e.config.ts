import { existsSync } from "node:fs";
import { chromium, defineConfig, devices } from "@playwright/test";

const baseURL = process.env.BASE_URL?.trim().replace(/\/+$/u, "") || undefined;

function resolveChannel(): string | undefined {
  const explicit = process.env.PLAYWRIGHT_CHANNEL?.trim();
  if (explicit) return explicit;
  try {
    if (existsSync(chromium.executablePath())) {
      return undefined;
    }
  } catch {
    // Fall back to system Chrome/Edge when bundled Chromium lookup fails.
  }
  const winChrome = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
  if (process.platform === "win32" && !existsSync(winChrome)) {
    const winEdge = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
    if (existsSync(winEdge)) return "msedge";
  }
  return "chrome";
}

const channel = resolveChannel();

export default defineConfig({
  testDir: ".",
  testMatch: ["tier4-real-world-journeys.spec.ts"],
  timeout: 120_000,
  expect: {
    timeout: 15_000,
  },
  fullyParallel: false,
  workers: 1,
  outputDir: "../../../artifacts/e2e-parent-seven-courses/playwright-output",
  reporter: [["list"]],
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "off",
    locale: "zh-CN",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        browserName: "chromium",
        ...(channel ? { channel } : {}),
      },
    },
  ],
});
