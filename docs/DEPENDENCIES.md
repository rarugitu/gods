# Dependencies

Every tool and library the project uses, with the version installed and its licence. The rule is in [`CLAUDE.md`](../CLAUDE.md): a new dependency is named here, with its licence, in the same change that adds it.

Last updated: 2026-12-25 (the Egyptian letters). The versions are the ones `package-lock.json` pins; licences are read from each package's own `package.json`.

Nothing in these tables is sent to a visitor's browser, except the pages, styles, fonts and small scripts that Astro builds from this repository. The built site loads nothing from other servers.

## Libraries used by the site and the tools

| Package | Version | Licence | What it is for |
|---|---|---|---|
| [`astro`](https://astro.build) | 7.5.3 | MIT | The site generator: builds the static pages in `dist/` from `src/`, and serves them locally (`dev`, `preview`) |
| [`sharp`](https://sharp.pixelplumbing.com) | 0.35.6 | Apache-2.0 | Makes the smaller versions of the images (`tools/lib/images.ts`). Astro brings the same version in for its own image service, which the site does not use |
| [`yaml`](https://eemeli.org/yaml/) | 2.9.1 | ISC | Reads the YAML files: the list of languages, the interface texts, the content files |
| [`zod`](https://zod.dev) | 4.6.7 | MIT | Checks that data read from files has the expected shape, and says what is wrong when it does not |

`sharp` does its work with **libvips** 8.18.8, which comes prebuilt in a package per system (`@img/sharp-libvips-linux-x64`, `@img/sharp-libvips-linux-arm64` and so on, 1.3.5, LGPL-3.0-or-later). That package also holds the libraries libvips uses, libwebp 1.6.0 (New BSD License) among them; its `README.md` lists the licence of each. They run during the build only: no part of them is in the site.

`sharp` is pinned to one exact version in `package.json`, because another version may write other bytes for the same picture.

## Fonts

Stored in `src/fonts/` with the licence of each family beside its files; not installed as packages. Origin, versions and changes: [`src/fonts/README.md`](../src/fonts/README.md).

| Font | Version | Licence | What it is for |
|---|---|---|---|
| [Noto Serif Display](https://github.com/notofonts/latin-greek-cyrillic) | Fontsource 5.3.1 | OFL-1.1 | Headings and quotes |
| [Source Sans 3](https://github.com/adobe-fonts/source-sans) | Fontsource 5.3.2 | OFL-1.1, reserved name "Source" | Text |
| Numina Letters | Cut out of Source Sans 3 above | OFL-1.1 | The Polish, Latin, Old Norse and Egyptian letters of the text |

`subset-font` 2.10.0 (BSD-3-Clause) was run to cut Noto Serif Display down and to make Numina Letters; `wawoff2` (MIT), which it brings, unpacked the files to change the names in them. Neither is a dependency.

## Tools for development and checks

| Package | Version | Licence | What it is for |
|---|---|---|---|
| [`typescript`](https://www.typescriptlang.org) | 6.0.3 | Apache-2.0 | Type checking of the site, the tools and the tests (nothing is compiled: Node runs the `.ts` files as written) |
| [`@astrojs/check`](https://docs.astro.build/en/reference/cli-reference/#astro-check) | 0.9.12 | MIT | `astro check`: type checking of the `.astro` page templates |
| [`@types/node`](https://github.com/DefinitelyTyped/DefinitelyTyped) | 24.19.5 | MIT | Type descriptions of Node's built-in modules, for the type check |
| [`prettier`](https://prettier.io) | 3.10.3 | MIT | The formatter |
| [`prettier-plugin-astro`](https://github.com/withastro/prettier-plugin-astro) | 1.1.2 | MIT | Lets the formatter read `.astro` files |
| [`eslint`](https://eslint.org) | 10.17.0 | MIT | The linter |
| [`@eslint/js`](https://eslint.org) | 10.0.1 | MIT | ESLint's recommended rules for JavaScript |
| [`typescript-eslint`](https://typescript-eslint.io) | 8.77.0 | MIT | Lets the linter read TypeScript, with its recommended rules |
| [`eslint-plugin-astro`](https://ota-meshi.github.io/eslint-plugin-astro/) | 3.2.3 | MIT | Lets the linter read `.astro` files, with its recommended rules |
| [`@playwright/test`](https://playwright.dev) | 1.66.1 | Apache-2.0 | Browser tests: opens the built site in Chromium |
| [`@axe-core/playwright`](https://github.com/dequelabs/axe-core-npm) | 4.14.1 | MPL-2.0 | The accessibility test: runs the axe-core rules (also MPL-2.0) on a page inside the browser test |

These packages bring further packages of their own (several hundred in all). `package-lock.json` pins every one of them, and `npm ci` installs exactly those.

## Not installed by npm

| Tool | Version | Licence | What it is for |
|---|---|---|---|
| [Node.js](https://nodejs.org) | 24 (`.nvmrc`; 24.24.0 when recorded) | MIT | Runs the build, the tools and the tests. Its built-in test runner runs the unit tests, so no test library is installed |
| [npm](https://www.npmjs.com) | 11.21.3 when recorded | Artistic-2.0 | Installs the packages above |
| Chromium | The build Playwright downloads for its version (`npx playwright install chromium`) | BSD-3-Clause and others | The browser of the browser tests. Where that download is not possible, `PW_CHROMIUM_PATH` names an installed Chromium instead |

ImageMagick (its own licence, compatible with Apache-2.0) was installed in the build sandbox once, to put page images of Lelewel's *Edda* side by side while its index was made by hand. No file, tool or check of the repository uses it.

## GitHub Actions (`.github/workflows/ci.yml`)

| Action | Version | Licence | What it is for |
|---|---|---|---|
| [`actions/checkout`](https://github.com/actions/checkout) | v7 | MIT | Gets the repository into the job |
| [`actions/setup-node`](https://github.com/actions/setup-node) | v7 | MIT | Installs Node.js as `.nvmrc` says, and caches npm's downloads |
| [`actions/upload-artifact`](https://github.com/actions/upload-artifact) | v7 | MIT | Keeps the browser test report when a check fails |
| [`actions/configure-pages`](https://github.com/actions/configure-pages) | v6 | MIT | Prepares the deployment to GitHub Pages |
| [`actions/upload-pages-artifact`](https://github.com/actions/upload-pages-artifact) | v5 | MIT | Hands the built site to GitHub Pages |
| [`actions/deploy-pages`](https://github.com/actions/deploy-pages) | v5 | MIT | Publishes the site |

## Notes on versions

- **TypeScript is 6.0, not 7.** TypeScript 7.1 is the newest release, but `@astrojs/check` 0.9.12 accepts TypeScript 5 and 6 only, and `typescript-eslint` 8.77 accepts versions below 6.1. `package.json` therefore holds `~6.0.3`. Move to 7 when both tools support it.
- **`@types/node` follows Node.** It stays on major version 24 while `.nvmrc` says 24.
- **`npm audit`** reports findings in `svgo`'s dependencies (`css-select`, `css-what`, `domutils`), which Astro brings in to process SVG files. They concern very deeply nested input given to those libraries. The build reads only this repository's own files and nothing of them reaches a visitor, so no action was taken; the fix npm offers is a downgrade of Astro to version 5.
- **No usage statistics.** Astro can send anonymous usage statistics to its makers. This is switched off (`ASTRO_TELEMETRY_DISABLED=1`) in every npm script that runs Astro, in the check runner, in the browser test server and on GitHub.
