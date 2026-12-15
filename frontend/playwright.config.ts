import { createHash, X509Certificate } from "node:crypto";
import { readFileSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";
const staging = process.env.E2E_BASE_URL === "https://localhost:18443";
const pin = staging ? createHash("sha256")
  .update(new X509Certificate(readFileSync("../.runtime/iot/server.crt"))
    .publicKey.export({type: "spki", format: "der"})).digest("base64") : "";
export default defineConfig({
  testDir: "./tests",
  workers: 1,
  fullyParallel: false,
  timeout: 45000,
  retries: 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: process.env.E2E_BASE_URL || "http://127.0.0.1:3000",
    trace: staging ? "off" : "retain-on-failure",
    launchOptions: staging ? { args: ["--ignore-certificate-errors-spki-list=" + pin] } : {},
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        ...(process.env.CI ? {} : { channel: "chrome" }),
      },
    },
  ],
});
