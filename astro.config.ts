import { defineConfig } from "astro/config";

import { loadSiteConfig } from "./tools/lib/site.ts";

// The address and its prefix are set in site.config.json and nowhere else.
const siteConfig = loadSiteConfig();

export default defineConfig({
  site: siteConfig.site,
  base: siteConfig.base,
  output: "static",
  trailingSlash: "always",
  build: {
    format: "directory",
    // Styles stay in files of their own: no inline styles or scripts.
    inlineStylesheets: "never",
  },
  devToolbar: { enabled: false },
});
