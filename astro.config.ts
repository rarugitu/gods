import { defineConfig } from "astro/config";
import type { AstroIntegration } from "astro";

import { join, sep } from "node:path";

import {
  describeBuild,
  loadSiteConfig,
  resolveBuild,
} from "./tools/lib/site.ts";
import { resolveDesign } from "./src/lib/design.ts";

// The address and its prefix are set in site.config.json and nowhere else.
const siteConfig = loadSiteConfig();

// A draft build never lands in `dist/`, the folder that is deployed: it has
// a folder of its own unless `--outDir` names another.
const DRAFT_ENV =
  resolveBuild({
    released: siteConfig.released,
    env: process.env,
    dev: false,
  }).mode === "draft";

/**
 * Says in the log which site is being built, and names every override taken
 * from the environment, so that no build is a draft or a released build by
 * surprise. The templates decide the same way (src/lib/site.ts).
 */
function buildNotice(): AstroIntegration {
  return {
    name: "numina-build-notice",
    hooks: {
      "astro:config:setup": ({ command, logger }) => {
        if (command !== "dev" && command !== "build") return;
        const settings = resolveBuild({
          released: siteConfig.released,
          env: process.env,
          dev: command === "dev",
        });
        logger.info(describeBuild(settings));
        for (const override of settings.overrides) {
          logger.warn(`override in force: ${override}`);
        }
      },
    },
  };
}

/**
 * The styles behind "@design/": one of the two proposed designs in a draft
 * build and the preview, none in a public build (src/lib/design.ts).
 */
function designStyles(): AstroIntegration {
  return {
    name: "numina-design",
    hooks: {
      "astro:config:setup": ({ command, updateConfig }) => {
        const { state } = resolveBuild({
          released: siteConfig.released,
          env: process.env,
          dev: command === "dev",
        });
        const design = resolveDesign(state === "draft", process.env) ?? "none";
        updateConfig({
          vite: {
            resolve: {
              alias: {
                "@design": join(import.meta.dirname, "src", "designs", design),
              },
            },
          },
        });
      },
    },
  };
}

/**
 * Two things the development server needs, because the templates read the
 * content and the interface texts from files and not through imports:
 *
 * - When such a file changes, the modules that read it are forgotten and
 *   the open page is loaded again, so an edit shows without a restart.
 * - An image of the content is asked for as `/images/<file>`, the address
 *   it has in a built site. The development server knows the route only
 *   with a closing "/" (`trailingSlash: "always"`), so the address gets one.
 *
 * Neither is part of a build.
 */
function contentInDev(): AstroIntegration {
  return {
    name: "numina-content-in-dev",
    hooks: {
      "astro:server:setup": ({ server }) => {
        const settings = resolveBuild({
          released: siteConfig.released,
          env: process.env,
          dev: true,
        });
        const root = process.cwd();
        const watched = [
          join(settings.contentRoot, "content") + sep,
          join(settings.contentRoot, "docs", "SOURCES.md"),
          join(root, "src", "i18n") + sep,
          join(root, "site.config.json"),
        ];
        server.watcher.add(watched);
        server.watcher.on("all", (_event, file) => {
          if (!watched.some((path) => file.startsWith(path))) return;
          for (const environment of Object.values(server.environments)) {
            environment.moduleGraph.invalidateAll();
            environment.hot.send({ type: "full-reload" });
          }
        });

        // The address prefix is already taken off when a request gets here.
        const image = /^\/images\/[^/?#]+\.[a-z0-9]+$/;
        server.middlewares.use((request, _response, next) => {
          const [path = "", query] = (request.url ?? "").split("?");
          if (image.test(path)) {
            request.url = `${path}/${query === undefined ? "" : `?${query}`}`;
          }
          next();
        });
      },
    },
  };
}

export default defineConfig({
  site: siteConfig.site,
  base: siteConfig.base,
  output: "static",
  outDir: DRAFT_ENV ? "./dist-draft" : "./dist",
  trailingSlash: "always",
  build: {
    format: "directory",
    // Styles stay in files of their own: no inline styles or scripts.
    inlineStylesheets: "never",
  },
  devToolbar: { enabled: false },
  integrations: [buildNotice(), designStyles(), contentInDev()],
});
