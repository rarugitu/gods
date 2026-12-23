// Browser tests run against the built site (`dist/`), served by Astro's
// preview server under the address prefix of site.config.json, as on the
// public host. Build first: `npm run build`, or run everything with
// `npm run check`.
import { defineConfig, devices } from "@playwright/test";

import { baseDirectory, loadSiteConfig } from "./tools/lib/site.ts";

const PORT = 4321;
const origin = `http://127.0.0.1:${PORT}`;
const siteRoot = `${origin}${baseDirectory(loadSiteConfig().base)}`;

// On GitHub the tests use the browser that Playwright installs. Where that
// download is not possible, PW_CHROMIUM_PATH names an installed Chromium.
const chromiumPath = process.env["PW_CHROMIUM_PATH"];

export default defineConfig({
  testDir: "tests/browser",
  fullyParallel: true,
  forbidOnly: !!process.env["CI"],
  retries: 0,
  reporter: process.env["CI"]
    ? [["list"], ["html", { open: "never" }]]
    : [["list"]],
  use: {
    // Tests open pages by paths relative to the site's root: `en/`, not `/en/`.
    baseURL: siteRoot,
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        ...(chromiumPath
          ? { launchOptions: { executablePath: chromiumPath } }
          : {}),
      },
    },
  ],
  webServer: {
    // `--ignore-lock`: a plain server in the foreground that ends with the
    // tests. Without it Astro starts a background server when an AI agent
    // runs the command, and the tests would find no server process.
    command: `npx astro preview --ignore-lock --host 127.0.0.1 --port ${PORT}`,
    env: { ASTRO_TELEMETRY_DISABLED: "1" },
    url: siteRoot,
    // Never test against a server left over from an earlier build.
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
