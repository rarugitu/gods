// Browser tests run against built sites, served by Astro's preview server
// under the address prefix of site.config.json, as on the public host:
//
//   chromium   tests/browser/*.spec.ts           the public build in `dist/`
//   preview    tests/browser/preview/*.spec.ts   the draft build of the
//                                                fixture site in
//                                                `dist-check/draft/`
//   design-a, design-b   tests/browser/design/*.spec.ts   the draft build of
//                                                the repository's own pages
//                                                in each proposed design, in
//                                                `dist-design/`
//
// Build first: `npm run build`, `node tools/check/release-switch.ts` and
// `npm run build:designs`, or run everything with `npm run check`.
import { defineConfig, devices } from "@playwright/test";

import { DESIGNS } from "./src/lib/design.ts";
import { baseDirectory, loadSiteConfig } from "./tools/lib/site.ts";

const PORT = 4321;
const PREVIEW_PORT = 4322;
/** The draft build of the fixture site, made by tools/check/release-switch.ts. */
const PREVIEW_DIRECTORY = "dist-check/draft";

/** The proposed designs, each built by `npm run build:designs`. */
const DESIGN_SITES = DESIGNS.map((design, index) => ({
  name: `design-${design}`,
  port: 4323 + index,
  directory: `dist-design/${design}`,
}));

const base = baseDirectory(loadSiteConfig().base);
const siteRoot = `http://127.0.0.1:${PORT}${base}`;
const previewRoot = `http://127.0.0.1:${PREVIEW_PORT}${base}`;
const rootAt = (port: number) => `http://127.0.0.1:${port}${base}`;

// On GitHub the tests use the browser that Playwright installs. Where that
// download is not possible, PW_CHROMIUM_PATH names an installed Chromium.
const chromiumPath = process.env["PW_CHROMIUM_PATH"];
const browser = {
  ...devices["Desktop Chrome"],
  ...(chromiumPath ? { launchOptions: { executablePath: chromiumPath } } : {}),
};

// `--ignore-lock`: a plain server in the foreground that ends with the
// tests. Without it Astro starts a background server when an AI agent runs
// the command, and the tests would find no server process. It also lets the
// two servers run side by side.
const server = (port: number, directory?: string) => ({
  command:
    `npx astro preview --ignore-lock --host 127.0.0.1 --port ${port}` +
    (directory === undefined ? "" : ` --outDir ${directory}`),
  env: { ASTRO_TELEMETRY_DISABLED: "1" },
  // Never test against a server left over from an earlier build.
  reuseExistingServer: false,
  timeout: 60_000,
});

export default defineConfig({
  testDir: "tests/browser",
  fullyParallel: true,
  forbidOnly: !!process.env["CI"],
  retries: 0,
  reporter: process.env["CI"]
    ? [["list"], ["html", { open: "never" }]]
    : [["list"]],
  use: { trace: "retain-on-failure" },
  projects: [
    {
      name: "chromium",
      testIgnore: ["preview/**", "design/**"],
      // Tests open pages by paths relative to the site's root: `en/`, not `/en/`.
      use: { ...browser, baseURL: siteRoot },
    },
    {
      name: "preview",
      testMatch: "preview/**/*.spec.ts",
      use: { ...browser, baseURL: previewRoot },
    },
    ...DESIGN_SITES.map(({ name, port }) => ({
      name,
      testMatch: "design/**/*.spec.ts",
      use: { ...browser, baseURL: rootAt(port) },
    })),
  ],
  webServer: [
    { ...server(PORT), url: siteRoot },
    { ...server(PREVIEW_PORT, PREVIEW_DIRECTORY), url: previewRoot },
    ...DESIGN_SITES.map(({ port, directory }) => ({
      ...server(port, directory),
      url: rootAt(port),
    })),
  ],
});
