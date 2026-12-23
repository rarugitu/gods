# Numina: rules for agents

Numina is a static website about the gods of Greek, Roman and Norse mythology, in English and Polish. Every statement about mythology is tied to a passage in a public-domain book.

Read these before you work:

- [`docs/PRD.md`](docs/PRD.md): what the site is. The owner's decisions.
- [`docs/SOURCES.md`](docs/SOURCES.md): the only books the site may use, in order of authority.
- [`docs/PLAN.md`](docs/PLAN.md): how the site is built. Section 6 lists the tasks and their status; the next task is the first one that is not `done`.
- [`docs/CONTENT-GUIDE.md`](docs/CONTENT-GUIDE.md): how pages are written.
- [`docs/CONTENT-FORMAT.md`](docs/CONTENT-FORMAT.md): the format of the content files.
- [`sources/README.md`](sources/README.md): the source library and its tools.

## Rules you must not break

1. **Sources only.** Statements about mythology come from the source library in `sources/`, never from your memory. If the library does not support a claim, leave the claim out.
2. **Only the owner approves.** Record an approval only after the owner has given it in plain words in the session. Never approve a text, a design or an image yourself.
3. **Nothing is public before the release.** Until the owner signs off phase 1, the public site is the "coming soon" page. Unapproved text never appears on the public site, before the release or after it.
4. **Protected files.** Do not change `docs/PRD.md`, the list in `docs/SOURCES.md`, or an approved text without the owner.
5. **Honest checks.** Fix a failing check at its cause. Do not weaken, skip or delete a check to get a pass.
6. **No outside requests.** A built page loads nothing from other servers: no trackers, analytics, outside fonts or script hosts.
7. **Named dependencies.** Name every new tool or library, with its licence, in the task report and in `docs/DEPENDENCIES.md`.
8. **Git.** Commit with the repository's identity. Never put a session link in a commit, a pull request or anywhere else. Work on the milestone's branch; never push to `main`. One pull request per milestone, opened only when the owner asks or the plan's gate is reached, set to squash merge with the branch deleted on merge. The owner merges.
9. **Blocked network.** When the sandbox blocks a host, give the owner one `sbx policy allow network` command and wait. Do not work around the block.
10. **Stop and ask** when a source seems to fail the copyright rule, when a claim that seems essential cannot be supported, or when a task needs something outside its scope.

## The loop for every task

1. Read this file, the task in `docs/PLAN.md`, and the files the task names.
2. Say in a few lines how you will do the task. If it is unclear or conflicts with the PRD, stop and ask the owner.
3. Work in small commits on the milestone's branch.
4. Run `npm run check`. It must pass.
5. For code, have a fresh agent review the change, and fix its findings.
6. Update the task's status in section 6 of the plan.
7. Push the branch. The `ci` check on GitHub must pass too.
8. Report: what changed, what was verified and how, what was assumed, what comes next.

## Commands

| Command | What it does |
|---|---|
| `npm ci` | Installs the dependencies (Node.js 24) |
| `npm run check` | Runs every check, the same as the `ci` job on GitHub. `node tools/check.ts --list` shows the steps; `--only <name>` runs one |
| `npm run dev` | Local draft preview with every page |
| `npm run build` | The public build, into `dist/` |
| `npm run build:draft` | The draft build with every page, into `dist-draft/` (`npm run preview:draft` serves it) |
| `npm run format` | Formats the code |
| `npm run lint`, `npm run typecheck`, `npm run test:unit`, `npm run test:browser` | The single checks (`test:browser` needs a build first) |
| `node tools/sources/list.ts` | Lists the sources with ID and rank |
| `node tools/sources/fetch.ts <volume>` | Fetches a listed scan into the library |
| `node tools/sources/verify.ts --complete` | Verifies the library: checksums, records, every listed scan present |
| `node tools/sources/names.ts verify` | Verifies the name map against the stored text |
| `node tools/sources/find.ts <pantheon>/<id>` | Finds the passages that name a god |
| `node tools/sources/passages.ts resolve <source> "<address>"` | Finds the scan page of a passage |
| `node tools/sources/passages.ts verify --complete` | Verifies the passage indexes: each rebuilds unchanged from the stored text |
| `node tools/content/validate.ts` | The format check of the content files |
| `node tools/content/check.ts` | The content checks (`--release` for the release rules, `--status` for a table of pages) |
| `node tools/content/review-sheet.ts <page>` | Writes the review sheet for the owner |
| `node tools/evidence/check.ts` | The check of the evidence files: format, quotes, passage addresses (`<pantheon>/<god>` or a path to limit it; `--index <pantheon>/<god>` writes the overview `index.md`, with `--check` verifies it) |

In the sandbox the browser tests use Debian's Chromium: `PW_CHROMIUM_PATH=/usr/bin/chromium`. On GitHub they use Playwright's own browser.

## Layout

```
CLAUDE.md            this file
docs/                PRD, sources list, plan, content guide, content format, design, dependencies
sources/             the listed printings as text, page by page, with origin records
evidence/            per god: the passages found in the sources
content/             one file per page; images with their records
review/              review sheets for the owner (generated, not part of the site)
src/                 the site: page templates, styles, interface texts per language
tools/               scripts: fetch sources, run checks, make review sheets
tests/               tests for the site and for the tools
.claude/skills/      checked-in procedures for the content chain (from task 3.6)
.github/workflows/   checks and deployment on GitHub
```

## Conventions

- **Tools and tests are TypeScript run directly by Node.js** (`node tools/x.ts`): only syntax that can be stripped (no enums, namespaces or parameter properties), ES modules, relative imports with the `.ts` ending, `import type` for types.
- **Unit tests** use Node's own test runner and live in `tests/unit/`. They never use the network. **Browser tests** use Playwright and live in `tests/browser/`.
- **The site's address, its address prefix** (`/`: the site has its own domain) **and the release switch** are in `site.config.json`. Templates build every internal address with `href()` from `src/lib/site.ts`.
- **Pantheons, languages, domains and kinds of relation are data** in `content/data/`. Code never names a pantheon or a language.
- **The site reads content through the loader** in `tools/lib/content.ts`, the same code the checks use.
- **Stored book text is never edited by hand.** `sources/library/` is written by `tools/sources/fetch.ts` only.
- **A new check** is one line in `STEPS` in `tools/check.ts`.
- **The required status check on GitHub is the job named `ci`.** Do not rename it.
