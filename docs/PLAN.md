# Build plan: Numina, built by AI agents

Status: draft 0.4, 2026-12-23. M0 to M2 are built on the branch `milestone/m0-m2`; section 6 shows each task's status

This plan says how AI coding agents build the site described in [`PRD.md`](PRD.md), and what the owner does along the way. Phase 1 is planned in detail; phases 2 and 3 are outlined. The plan contains no code.

Everything here is Claude's proposal, except the owner's decisions, which are recorded in section 12.

## 1. The approach in short

1. **Rules and checks first.** Before any feature, the repository gets a rules file for agents, automated checks and automatic deployment. Every later task is judged by those checks.
2. **The books go into the repository.** The listed printings are fetched once and stored as text. Agents write from these files, never from memory, and a script confirms that every quoted passage really is in the book.
3. **One god from start to finish.** Zeus goes through the whole chain (draft, pre-check, owner review, Polish, image) before anything is scaled up. Jupiter and Odin follow, to prove the Roman and Norse cases.
4. **Then scale.** The remaining site features and the other 39 gods proceed side by side, in rounds of four or five pages.
5. **One release.** The public address shows a "coming soon" page until all 42 pages are approved. Then phase 1 goes public at once.
6. **The owner approves at fixed gates.** Agents never approve anything.

## 2. How agents work

### Sessions, tasks and roles

The work is cut into tasks (section 6). A task is sized for one agent session. The owner starts a session and names a task, or says "next task".

| Role | What it does |
|---|---|
| Lead | The session the owner talks to. Plans the task, hands parts to other agents, puts the results together, reports |
| Builder | Writes the code for a task. In small tasks the lead is the builder |
| Reviewer | A fresh agent that reviews a code change. It sees the task and the change, not the builder's reasoning |
| Harvester, Drafter, Checker, Translator, Image scout | The content roles of section 7. The Checker is always a fresh agent |

### The loop for every task

1. Read the rules file, the task, and the files the task names.
2. Say in a few lines how the task will be done. If the task is unclear or conflicts with the PRD, stop and ask the owner.
3. Do the work in small commits on the milestone's branch.
4. Run all checks (section 8). They must pass.
5. For code, a fresh agent reviews the change, and its findings are fixed.
6. Update the task's status in section 6.
7. Push the branch. The checks on GitHub must pass too.
8. Report: what changed, what was verified and how, what was assumed, what comes next.

### Branches and pull requests

- Each milestone has its own branch, cut from `main`.
- When a milestone is ready for its gate, the lead opens one pull request for it, set to squash merge with the branch deleted on merge. The owner merges it. There are no other pull requests.
- A branch is brought up to date with `main` before its pull request.
- M5 is long, so each pantheon gets its own branch and pull request. *(assumed)*
- The site is deployed only from `main`.

### Rules agents must not break

- **Sources only.** Statements about mythology come from the source library, never from the model's memory.
- **Only the owner approves.** An agent records an approval only after the owner has given it in plain words.
- **Nothing is public before the release.** Until the owner signs off phase 1, the public site is a "coming soon" page. Unapproved text never appears on the public site, before the release or after it.
- **Protected files.** No change to `PRD.md`, to the list in `SOURCES.md` or to an approved text without the owner.
- **Honest checks.** A failing check is fixed at its cause. Checks are not weakened, skipped or deleted to get a pass.
- **No outside requests.** A page loads nothing from other servers: no trackers, analytics, outside fonts or script hosts.
- **Named dependencies.** Every new tool or library is named in the task report with its licence.
- **Git.** Commits use the repository's identity and carry no session links. Work stays on the milestone's branch, and nothing is pushed to `main` directly. One pull request per milestone, and no others unless the owner asks.
- **Blocked network.** When the sandbox blocks a host, the agent gives the owner one allow command and waits.
- **Stop and ask** when a source seems to fail the copyright rule, when a claim that seems essential cannot be supported, or when a task needs something outside its scope.

These rules go into `CLAUDE.md` (task 0.1), which every session loads on its own.

## 3. Technical choices

| Area | Choice | Basis |
|---|---|---|
| Site generator | Astro, current stable version, with TypeScript | PRD: static site, "e.g. Astro" |
| Hosting | GitHub Pages at the custom domain `numina.pieszy.dev`, deployed by GitHub Actions from `main` | PRD |
| Content | One structured text file per page, holding both languages; every sentence carries its citations | Claude |
| Styles | Plain CSS with shared design values (colours, type, spacing); no CSS framework | Claude |
| Scripts in the browser | Small plain scripts for search, filters and language choice; no interface framework | Claude |
| Search | Pagefind, with one index per language and filters; confirmed by a trial in task 4.2 | Claude |
| Fonts | Stored in the repository; they must cover Polish, ancient Greek and Old Norse letters | Claude |
| Tools and checks | TypeScript scripts in the repository, run by one `check` command, locally and on GitHub | Claude |
| Tests | Unit tests for the tools; browser tests and accessibility tests on the built site | Claude |

Versions are not fixed here. Task 0.2 records what was installed.

## 4. Repository layout (target)

```
CLAUDE.md            rules for agents
docs/                PRD.md, SOURCES.md, PLAN.md, CONTENT-GUIDE.md, DESIGN.md
sources/             the listed printings as text, page by page, with origin records
evidence/            per god: the passages found in the sources
content/             one file per page; images with their records
review/              review sheets for the owner (generated, not part of the site)
src/                 the site: page templates, styles, interface texts per language
tools/               scripts: fetch sources, run checks, make review sheets
tests/               tests for the site and for the tools
.claude/skills/      checked-in procedures for the content chain
.github/workflows/   checks and deployment on GitHub
```

## 5. Milestones and owner gates

| # | Milestone | Result | Owner gate |
|---|---|---|---|
| M0 | Groundwork | Rules file; a "coming soon" page in two languages is live; checks and deployment run | G1: the site address works |
| M1 | Source library | The listed books are in the repository as text and can be cited by passage | Merge only |
| M2 | Content model and checks | Page format, content checks, content guide, review sheets | G2: the content guide |
| M3 | Pilot | Zeus is approved in both languages, then Jupiter and Odin | G3: the design. G4: each page in each language |
| M4 | Site features | Everything in phase 1 of the PRD besides the god pages | G5: the About and privacy texts |
| M5 | Content at scale | The other 39 gods, the glossary, the introductions | G4 again for each page |
| M6 | Phase 1 release | The full audit passes and the 42 pages go public together | G6: sign-off |

Every milestone ends with one pull request, which the owner merges. A gate names what the owner checks before merging.

M0 and M1 can run side by side. M4 and M5 run side by side once M3 is done.

## 6. Tasks

Size: S is part of a session, M is one session, L is several sessions. Status: todo, doing, done.

### M0 Groundwork

| ID | Task | Done when | Size | Status |
|---|---|---|---|---|
| 0.1 | **Rules file.** `CLAUDE.md` with the rules of section 2, the commands, the layout, and pointers to the PRD, the sources and this plan | A fresh session can state the rules and find the next task unaided | S | done |
| 0.2 | **Project skeleton.** Astro project, strict TypeScript, formatter, linter, one `check` command. The address prefix is one setting (`/` since the site moved to its own domain; `/gods` before). `/en/` and `/pl/` each have a "coming soon" page | The site builds, both pages open, installed versions are recorded | M | done |
| 0.3 | **Checks on GitHub and deployment.** Every push runs `check`; a passing `main` is deployed to GitHub Pages | A failing check blocks the pull request (tried once on purpose); after the merge the "coming soon" page is live at its address | S | doing |
| 0.4 | **Test harness.** Unit tests, browser tests, an accessibility test, a link check and a "no outside requests" check, all inside `check` | Each kind has one real test that passes, and fails when the thing it guards is broken | M | done |

### M1 Source library

| ID | Task | Done when | Size | Status |
|---|---|---|---|---|
| 1.1 | **Source IDs.** A short ID for each row of `SOURCES.md` (one new column; nothing else in the file changes), used by citations. A script reads the table | A check fails on an unknown ID and reports the rank of every source | S | done |
| 1.2 | **Fetch trial.** For one Internet Archive book and one Polona book: get the text page by page and the page images; write the method down | For five random pages of each book, the stored text matches the page image | M | done |
| 1.3 | **Fetch all listed printings.** Text per work and volume with origin address, date and checksum. Scanner notices are removed. In two-language editions the translation is separated from the original | Every row of "Where to read" has text in the library, or a recorded reason why not | L | done |
| 1.4 | **Passage addresses.** For each source: how a passage is cited (book and line, chapter and section, poem and stanza, dictionary entry) and on which scan page it sits | For each source, ten sample citations lead to the right page, checked against the page image | L | done |
| 1.5 | **Name map.** How each of the 42 gods is named in each source (Zeus, Jove, Jupiter, Jowisz, Zews; Odin, Othin) | A search with the map finds known passages for every god in every source that covers them | M | done |

Lelewel's *Edda* has no recognised text at the library. Its passages are read from page images when a quote is needed.

Notes on the status, 2026-12-23:

- **0.3** stays `doing` until its pull request is merged and the "coming soon" page is live at its address.
- **1.3:** 34 volumes are stored. The title pages of four scans differ from `SOURCES.md`, one scan lacks a leaf, and two editions name further translators; these are listed in `sources/FETCH-METHOD.md` and `sources/passages/checks/` and wait for the owner.
- **1.4:** 24 of the 25 address schemes are confirmed against page images. The scheme for row 23 (original texts) is provisional: it is confirmed only where an original is indexed beside its translation.
- **1.5:** every source with stored text has a name map. The original-language pages and Lelewel's *Edda* have none.
- **2.3:** the owner approved the guide on 2026-12-23 (gate G2), with decisions on three points about translators and reprints (section 17 of the guide).

### M2 Content model and checks

| ID | Task | Done when | Size | Status |
|---|---|---|---|---|
| 2.1 | **Page format.** The structure of god pages, group pages, glossary entries, image records and plain pages. Pantheons, languages, domains and kinds of relation are data, not code. A page may name a god who has no page yet: the name shows as plain text until that page exists | The format is documented; a sample file passes; a broken sample fails with a clear message; a test adds a fourth pantheon and a third language without code changes | M | done |
| 2.2 | **Content checks.** Every content check of section 8 | Each check has one passing and one failing test case | L | done |
| 2.3 | **Content guide.** `docs/CONTENT-GUIDE.md`: page template and lengths, tone, sensitive content, variants, Greek and Roman names, quotes and brackets, citation style, and the main names and spellings of the 42 gods in both languages | Gate G2: the owner approves the guide | M | done |
| 2.4 | **Review sheets.** A tool that turns a page file into a sheet for the owner: each claim with its passage, a link to the scan page and the checker's verdict; for Polish, both languages side by side | The sheet for the sample file reads well on GitHub | M | done |
| 2.5 | **Draft preview and release switch.** A local build shows every page, with a "draft" banner on unapproved ones. The public build shows only the "coming soon" page until one release setting is switched, and approved pages only after that | A check proves both states of the public build | S | done |

### M3 Pilot

| ID | Task | Done when | Size | Status |
|---|---|---|---|---|
| 3.1 | **Zeus in English.** Harvest, draft, pre-check, review sheet | Gate G4: the owner approves the English page | L | done |
| 3.2 | **Design and god page.** Design values and the complete god page of the PRD, built on the Zeus draft. Two variants as screenshots at phone and desktop width | Gate G3: the owner picks a variant. The accessibility test passes and every name form shows in the chosen fonts | L | doing |
| 3.3 | **Zeus in Polish.** Translation, Polish quotes from the listed Polish printings (modern spelling, changed names in brackets), language check | Gate G4: the owner approves the Polish page | M | doing |
| 3.4 | **Zeus's image.** Two or three candidates with full records, checked against the image rules by looking at them; alt texts in both languages | The owner picks one | S | todo |
| 3.5 | **Checker trial.** Plant known errors in a copy of the Zeus draft: a wrong parent, a Roman name for a Greek god, an unsupported claim, an altered quote, graphic wording | Every planted error is caught by the pre-check or a script. If not, the procedure is fixed and the trial repeated | S | done |
| 3.6 | **Finish Zeus and write the procedures.** The steps that worked become checked-in procedures for harvest, draft, pre-check, translation, image and recording an approval | Zeus is approved in both languages and complete in the draft preview; a fresh session can run each procedure from its file alone | M | doing |
| 3.7 | **Jupiter and Odin.** The procedures run on the first Roman and the first Norse god | Both are approved in both languages. Guide, format and procedures are updated with what was learned; time and agent runs per page are noted | L | doing |

### M4 Site features

| ID | Task | Done when | Size | Status |
|---|---|---|---|---|
| 4.1 | **Lists and filters.** A list per pantheon; filters by pantheon and domain | Browser tests pass in both languages | M | todo |
| 4.2 | **Search.** By name, other spellings and page text, with and without diacritics, in each language | A fixed list of test searches passes, e.g. "odin" finds the page of Óðinn | M | todo |
| 4.3 | **Languages.** The switch stays on the same page. The bare address follows the browser's language, falls back to English and works without scripts. Foreign names are marked with their language | Browser tests pass | M | todo |
| 4.4 | **Sources page.** Built from `SOURCES.md` in ranked order, with the public-domain basis, scan links and the note on modernised quotes; in both languages | A check proves that page and file agree | M | todo |
| 4.5 | **Glossary.** Entries, links from pages to entries, an alphabetical page per language | Browser tests pass; every link from a page leads to an entry | M | todo |
| 4.6 | **Plain pages.** Home, About (says that AI drafts and the owner reviews), privacy note, "not found" page | Gate G5: the owner approves the texts in both languages | M | todo |
| 4.7 | **Error reports.** A link on every page opens a GitHub issue filled in with the page and language | The link works from a god page in each language | S | todo |
| 4.8 | **Accessibility and speed.** A WCAG 2.2 AA review by checklist, beyond the automated test; a size limit per page, enforced by a check | Checklist done, findings fixed, limit recorded in `docs/DESIGN.md` | M | todo |

### M5 Content at scale

Each batch runs the chain of section 7 for its pages. Glossary entries are drafted with the page that first needs them and reviewed on the same sheet. Greek comes first because Roman pages link to Greek ones. Each pantheon is one branch and one pull request.

| Batch | Pages | Status |
|---|---|---|
| Greek 1 | Hera, Poseidon, Demeter, Hestia, Hades | todo |
| Greek 2 | Athena, Apollo, Artemis, Hermes | todo |
| Greek 3 | Ares, Aphrodite, Hephaestus, Dionysus | todo |
| Greek 4 | Introduction to Greek mythology; pass over links and glossary | todo |
| Roman 1 | Juno, Minerva, Mars, Venus | todo |
| Roman 2 | Vesta, Janus, Saturn, Ceres | todo |
| Roman 3 | Neptune, Apollo, Diana, Vulcan, Mercury | todo |
| Roman 4 | Introduction to Roman mythology; pass over links and glossary | todo |
| Norse 1 | Thor, Loki, Baldr, Frigg | todo |
| Norse 2 | Freyja, Freyr, Njord, Skadi | todo |
| Norse 3 | Tyr, Heimdall, Idun, Bragi, Hel | todo |
| Norse 4 | Introduction to Norse mythology; pass over links and glossary | todo |

### M6 Release, and one dated task

| ID | Task | Done when | Size | Status |
|---|---|---|---|---|
| 6.1 | **Full audit.** All checks; every page meets the PRD's definition of done; manual accessibility checklist; every image record; every link | No open finding | M | todo |
| 6.2 | **Sign-off and release.** The owner accepts phase 1. The release setting is switched, the 42 pages go public together, and the release is tagged | Gate G6; the public site shows every approved page | S | todo |
| D1 | **1 January 2027.** The public-domain limits move to 1956 and 1931. Re-check `SOURCES.md` on that day. The owner decided on 2026-12-23 that the moved limits are not used to admit anything new: the list keeps the limits of 1955 and 1930, for safety | The list is re-checked and its status line updated | S | todo |

## 7. The content chain for one page

| Step | Who | Works from | Produces | Must pass |
|---|---|---|---|---|
| 1 Harvest | Harvester | Source library, name map | Evidence file: every passage about the god, with source, passage address and scan page | Every passage is found in the library |
| 2 Draft | Drafter | Evidence file, content guide | The page in English; each sentence tied to its passages | Format check; citations resolve; quotes match the book |
| 3 Pre-check | Checker, a fresh agent that sees only claims and passages | The draft | A verdict per claim (supported, partly, not supported) and flags for rule breaks | No "not supported" claim is left; "partly" claims are fixed or flagged for the owner |
| 4 Review | Owner | Review sheet | Approval, or comments | Comments are applied and steps 2 and 3 repeated for the changed sentences |
| 5 Polish | Translator | Approved English, name list, Polish printings | Polish text sentence by sentence; Polish quotes | Every English sentence has its Polish one |
| 6 Language check | A fresh agent | Both texts | Notes on changed meaning, name forms, style | No open note, or flagged for the owner |
| 7 Review | Owner | Sheet with both languages side by side | Approval, or comments | – |
| 8 Image | Image scout | Open museum and library collections | Candidates with full records; the owner picks | Record complete; image rules checked by looking at the image |
| 9 Ready | Script | The approvals | The page counts as ready for the release | Each approval matches the text exactly |

- **Approval record.** An approval stores the date and a fingerprint of the approved text. For the English page the fingerprint also covers the evidence of each citation: the volume, the scan pages and the stored passages. If any of these changes later, the fingerprint no longer matches and the build fails until the owner approves again. Approved text cannot change unnoticed.
- **Published quotes.** Recognised text of scans has errors. A quote that appears on a page is proofread against the page image, and the image wins.
- **Doubtful claims.** The session puts flagged claims to the owner as questions. The rest is approved from the sheet.
- **Missing image.** If no public-domain image is found, the PRD allows an AI image. The tool for that is chosen when the first case appears.

## 8. Checks

From the PRD, section 10:

- Every page exists in both languages.
- Every citation points to a source in `SOURCES.md`.
- Every image has an origin, a licence and alt text in both languages.
- No internal link is broken.

Added by this plan:

- Every quoted passage is found word for word in the stored text of the cited book, on the cited scan page where the library has the text page by page.
- Every sentence about mythology has at least one citation.
- Where versions differ, the main version cites the highest-ranked source.
- Every approval matches the current text.
- Before the release the public build holds the "coming soon" page alone; after it, approved pages only.
- Built pages request nothing from other servers.
- The Sources page agrees with `SOURCES.md`.
- The accessibility test passes on every page type, and the test searches pass.
- A warning, not a failure: a Roman god's name on a Greek page outside quotes and name lists, and the reverse.

## 9. What the owner does

**Setup, each when its task comes up:**

- **Token.** Add two permissions: "Workflows: Read and write", without which GitHub rejects the deployment file (task 0.3), and "Pull requests: Read and write", so that agents can open the milestone pull requests.
- **GitHub Pages.** In the repository settings, set Pages to deploy from GitHub Actions (task 0.3).
- **Merging.** In the repository settings, allow squash merging and switch on automatic deletion of merged branches.
- **Sandbox network.** Node.js is not installed in the sandbox yet, and these hosts are blocked today: the npm registry (task 0.2), Wikimedia Commons and museum sites (task 3.4), perhaps the Internet Archive's download hosts (task 1.2). The agent gives the exact command when a block appears.
- **Optional.** Publish one sandbox port to open the draft preview in a browser. Before the release this is the only way to browse the whole site; the design gate also comes with screenshots.

**Decisions:** section 12.

**Approvals:** the content guide and the design, once each; every page in each language; the About and privacy texts; the release. Each milestone also ends with one pull request to merge.

**Effort.** Reviewing 42 pages in two languages is the largest part of the owner's time. The pilot measures the time per page before the rest is scheduled.

## 10. Risks of building with agents

| Risk | Answer |
|---|---|
| An agent invents a fact or a citation | Drafts come from the evidence file only; a script proves each quote is in the book; an independent pre-check; the checker trial |
| The recognised text of scans has errors | Passages are tied to scan pages; published quotes are proofread against the page image |
| The pre-check misses errors | The checker trial with planted errors, repeated whenever the procedure changes |
| Agents drift from the plan between sessions | A rules file that every session loads; one task per session; the status tables; a report after each task |
| An agent weakens a check to get a pass | Forbidden by the rules; the reviewer looks for it; each check has its own tests |
| The owner's review becomes the bottleneck | Rounds of four or five pages; flagged claims first; the pace is confirmed after the pilot |
| Approved text changes unnoticed | The fingerprint in the approval record |
| Branches drift apart while milestones run side by side | Each branch is cut from `main` and brought up to date before its pull request; M5 is split by pantheon |
| The release is the first time the full site is public | Deployment is proven from the first day with the "coming soon" page; the full draft build is tested on every push; the audit comes before the switch |
| The sandbox blocks a host, or the token lacks a permission | Listed in section 9; the agent stops with the exact command |
| Many agent runs: about six per page, about 250 for phase 1 before corrections | One page at a time in the pilot; then rounds of four or five pages with up to three agents at once |
| The public-domain limits move during the build | Dated task D1 |

## 11. After phase 1

- **Phase 2.** Family trees come from the relations already recorded on the pages; the highest-ranked source gives the main line. Compare uses the cited facts of the pages.
- **Phase 3.** Quiz questions come from approved claims. The site grows to about 100 gods and groups with the same chain.

Both reuse the page format. They are planned in detail after the release.

## 12. The owner's decisions

All decided on 2026-12-23.

| # | Decision | Answer |
|---|---|---|
| 1 | Going public | All 42 pages go public at once. Until then the public address shows a "coming soon" page |
| 2 | Review format | Review sheets in the repository; doubtful claims are put as questions in the session |
| 3 | Pace | Four or five pages per review round, up to three agents at once |
| 4 | Gods without a page yet | Plain name without a link; the link appears when the page exists |
| 5 | Text of the listed books | Stored in the repository |
| 6 | Pilot god | Zeus, then Jupiter and Odin |
| 7 | Git during the build | One branch and one pull request per milestone; the owner merges at each gate |
| 8 | Glossary approval | With the page that first needs the entry |
