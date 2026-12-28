# Numina: rules for agents

Numina is a static website about the gods of Greek, Roman, Norse and Egyptian mythology, in English and Polish. Every statement about mythology is tied to a passage in a public-domain book.

Read these before you work:

- [`docs/PRD.md`](docs/PRD.md): what the site is. The owner's decisions.
- [`docs/SOURCES.md`](docs/SOURCES.md): the only books the site may use, in order of authority.
- [`docs/PLAN.md`](docs/PLAN.md): how the site is built. Section 6 lists the tasks and their status; the next task is the first one that is not `done`.
- [`docs/CONTENT-GUIDE.md`](docs/CONTENT-GUIDE.md): how pages are written.
- [`docs/CONTENT-FORMAT.md`](docs/CONTENT-FORMAT.md): the format of the content files.
- [`sources/README.md`](sources/README.md): the source library and its tools.

## Rules you must not break

1. **Sources only.** Statements about mythology come from the source library in `sources/`, never from your memory. If the library does not support a claim, leave the claim out.
2. **Who approves what.** Pages, glossary entries, plain pages and images are approved by the checks: once a separate checker, a fresh agent and never the drafter, has found every statement supported and all checks pass (the owner, 2026-12-24). The checker reads everything a reader sees, and its last act is `node tools/content/stamp.ts`: only a checker runs it, never the drafter, the translator or the session. Record an approval only with `node tools/content/approve.ts`, which refuses while a condition does not hold. It is written `by: checks` and is never called a review by the owner. Write `by: owner` only when the owner has approved that text in plain words in the session. The owner still decides on the design, on `docs/PRD.md` and on the list in `docs/SOURCES.md`, approves the pull requests on GitHub, and alone switches the release.
3. **Nothing is public before the release.** Until the owner has given the final yes to phase 1, the public site is the "coming soon" page. Unapproved text never appears on the public site, before the release or after it.
4. **Protected files.** Do not change `docs/PRD.md` or the list in `docs/SOURCES.md` without the owner. Change an approved text only for a reason you name in the report: its approval is then stale, and the change is checked and approved again.
5. **Honest checks.** Fix a failing check at its cause. Do not weaken, skip or delete a check to get a pass.
6. **No outside requests.** A built page loads nothing from other servers: no trackers, analytics, outside fonts or script hosts.
7. **Named dependencies.** Name every new tool or library, with its licence, in the task report and in `docs/DEPENDENCIES.md`.
8. **Git.** Commit with the repository's identity. Never put a session link in a commit, a pull request or anywhere else. Work on the milestone's branch; never push to `main`. One pull request per milestone, opened only when the owner asks or the plan's gate is reached, set to squash merge with the branch deleted on merge, with auto-merge on (the owner, 2026-12-25): `gh pr merge <number> --auto --squash --delete-branch`. GitHub merges once `ci` is green and the owner has approved. The site is released, so a merge publishes: finish every check before the pull request is opened, and say in it what goes public.
9. **Blocked network.** When the sandbox blocks a host, give the owner one `sbx policy allow network` command and wait. Do not work around the block.
10. **Stop and ask** when a source seems to fail the copyright rule, or when a task needs something outside its scope. Questions about the gods, the texts and the images do not go to the owner: take the recommended option and write it into the flag as `answer: "… (standing rule of the owner, 2026-12-24)"`. A claim that seems essential and cannot be supported is left out, and the report says so.

## The loop for every task

1. Read this file, the task in `docs/PLAN.md`, and the files the task names.
2. Say in a few lines how you will do the task. If it is unclear or conflicts with the PRD, stop and ask the owner; questions of content are settled by rule 10.
3. Work in small commits on the milestone's branch.
4. Run `npm run check`. It must pass.
5. For code, have a fresh agent review the change, and fix its findings.
6. Update the task's status in section 6 of the plan.
7. Push the branch. The `ci` check on GitHub must pass too.
8. Report: what changed, what was verified and how, what was assumed, which questions of content were settled by the recommended option, what comes next.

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
| `node tools/content/check.ts` | The content checks (`--release` for the full audit before the release, `--after-release` for a public site with drafts, `--status` for a table of pages) |
| `node tools/content/stamp.ts <file key> <language>` | The last act of a checker: stamps the text of a file as read and checked, or refuses |
| `node tools/content/approve.ts <file key> <language>` | Records an approval by the checks, or refuses and names what is missing (`--dry-run` writes nothing) |
| `node tools/content/review-sheet.ts <page>` | Writes the review sheet, the readable record of what was checked; `--all --check` finds sheets that no longer say what the content says |
| `node tools/evidence/check.ts` | The check of the evidence files: format, quotes, passage addresses (`<pantheon>/<god>` or a path to limit it; `--index <pantheon>/<god>` writes the overview `index.md`, with `--check` verifies it) |

In the sandbox the browser tests use Debian's Chromium: `PW_CHROMIUM_PATH=/usr/bin/chromium`. On GitHub they use Playwright's own browser.

## Layout

```
CLAUDE.md            this file
docs/                PRD, sources list, plan, content guide, content format, design, dependencies
sources/             the listed printings as text, page by page, with origin records
evidence/            per god: the passages found in the sources
content/             one file per page; images with their records; `data/people.yaml` for relatives without a page
review/              review sheets: the record of what was checked (generated, not part of the site)
src/                 the site: page templates, styles, interface texts per language
tools/               scripts: fetch sources, run checks, record approvals, make review sheets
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
