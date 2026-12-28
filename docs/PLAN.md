# Build plan: Numina, built by AI agents

Status: 2026-12-28. Phases 1, 1b, 2 and 3 are public: 100 gods and groups, family trees, Compare and five quizzes. The findings of the audit P2.4 are settled. Open: the rest of task P3.7 (its questions are written; the points marked open in section 6); task D1 on 1 January 2027

This plan says how AI coding agents build the site described in [`PRD.md`](PRD.md), and what the owner does along the way. Phases 1 and 1b are planned in detail; phases 2 and 3 are outlined. The plan contains no code.

Everything here is Claude's proposal, except the owner's decisions, which are recorded in section 12.

## 1. The approach in short

1. **Rules and checks first.** Before any feature, the repository gets a rules file for agents, automated checks and automatic deployment. Every later task is judged by those checks.
2. **The books go into the repository.** The listed printings are fetched once and stored as text. Agents write from these files, never from memory, and a script confirms that every quoted passage really is in the book.
3. **One god from start to finish.** Zeus goes through the whole chain (draft, pre-check, approval, Polish, image) before anything is scaled up. Jupiter and Odin follow, to prove the Roman and Norse cases.
4. **Then scale.** The remaining site features and the other 39 gods proceed side by side, in rounds of four or five pages.
5. **One release.** The public address shows a "coming soon" page until all 42 pages are approved. Then phase 1 goes public at once.
6. **Checks approve the pages, the owner decides the rest.** A page counts as approved once a separate checker finds every statement supported and all checks pass (section 12, decision 9). The owner decides on the design, approves the pull requests and gives the final yes to the release.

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
2. Say in a few lines how the task will be done. If the task is unclear or conflicts with the PRD, stop and ask the owner. Questions of content are settled by the recommended option.
3. Do the work in small commits on the milestone's branch.
4. Run all checks (section 8). They must pass.
5. For code, a fresh agent reviews the change, and its findings are fixed.
6. Update the task's status in section 6.
7. Push the branch. The checks on GitHub must pass too.
8. Report: what changed, what was verified and how, what was assumed, which questions of content were settled by the recommended option, what comes next.

### Branches and pull requests

- Each milestone has its own branch, cut from `main`.
- When a milestone is ready for its gate, the lead opens one pull request for it, set to squash merge with the branch deleted on merge, with auto-merge on (decision 12). It merges by itself once `ci` is green and the owner has approved it on GitHub. There are no other pull requests.
- A branch is brought up to date with `main` before its pull request.
- M5 is long, so each pantheon gets its own branch and pull request. *(assumed)*
- The site is deployed only from `main`.

### Rules agents must not break

- **Sources only.** Statements about mythology come from the source library, never from the model's memory.
- **Who approves what.** Pages, glossary entries, plain pages and images are approved by the checks, through `tools/content/approve.ts` alone, and the record says `by: checks`. `by: owner` is written only for a text the owner has approved in plain words. The owner decides on the design, on `PRD.md` and on the list in `SOURCES.md`, approves the pull requests, and alone switches the release.
- **Nothing is public before the release.** Until the owner has given the final yes to phase 1, the public site is a "coming soon" page. Unapproved text never appears on the public site, before the release or after it.
- **Protected files.** No change to `PRD.md` or to the list in `SOURCES.md` without the owner. A changed approved text is checked and approved again.
- **Honest checks.** A failing check is fixed at its cause. Checks are not weakened, skipped or deleted to get a pass.
- **No outside requests.** A page loads nothing from other servers: no trackers, analytics, outside fonts or script hosts.
- **Named dependencies.** Every new tool or library is named in the task report with its licence.
- **Git.** Commits use the repository's identity and carry no session links. Work stays on the milestone's branch, and nothing is pushed to `main` directly. One pull request per milestone, and no others unless the owner asks.
- **Blocked network.** When the sandbox blocks a host, the agent gives the owner one allow command and waits.
- **Stop and ask** when a source seems to fail the copyright rule, or when a task needs something outside its scope. Questions of content are settled by the recommended option and recorded in the flag; a claim that cannot be supported is left out.

These rules go into `CLAUDE.md` (task 0.1), which every session loads on its own.

## 3. Technical choices

| Area | Choice | Basis |
|---|---|---|
| Site generator | Astro, current stable version, with TypeScript | PRD: static site, "e.g. Astro" |
| Hosting | GitHub Pages at the custom domain `numina.pieszy.dev`, deployed by GitHub Actions from `main` | PRD |
| Content | One structured text file per page, holding both languages; every sentence carries its citations | Claude |
| Styles | Plain CSS with shared design values (colours, type, spacing); no CSS framework | Claude |
| Scripts in the browser | Small plain scripts for search, filters and language choice; no interface framework | Claude |
| Search | An index of our own, one file per language, made by the build and searched in the browser. It took the place of Pagefind in task 4.2: the checks can compare its text word for word with the public pages, and it adds no dependency. A word is found from its beginning, so another case of a Polish word may be missed; the names of the mythologies are found in every ending | Claude |
| Fonts | Stored in the repository; they must cover Polish, ancient Greek, Old Norse and Egyptian letters | Claude |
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
review/              review sheets: the record of what was checked (generated, not part of the site)
src/                 the site: page templates, styles, interface texts per language
tools/               scripts: fetch sources, run checks, record approvals, make review sheets
tests/               tests for the site and for the tools
.claude/skills/      checked-in procedures for the content chain
.github/workflows/   checks and deployment on GitHub
```

## 5. Milestones and gates

| # | Milestone | Result | Gate |
|---|---|---|---|
| M0 | Groundwork | Rules file; a "coming soon" page in two languages is live; checks and deployment run | G1: the site address works |
| M1 | Source library | The listed books are in the repository as text and can be cited by passage | Merge only |
| M2 | Content model and checks | Page format, content checks, content guide, review sheets | G2: the content guide |
| M3 | Pilot | Zeus is approved in both languages, then Jupiter and Odin | G3: the design (the owner). G4: each page in each language (the checks) |
| M4 | Site features | Everything in phase 1 of the PRD besides the god pages | G5: the plain pages, About and privacy included (the checks) |
| M5 | Content at scale | The other 39 gods, the glossary, the introductions | G4 again for each page (the checks) |
| M6 | Phase 1 release | The full audit passes and the 42 pages go public together | G6: the owner's final yes |

Every milestone ends with one pull request, which the owner approves on GitHub. A gate names what must be approved before that. G1, G2, G3 and G6 are the owner's. **G4 and G5 are passed by the checks** (the owner, 2026-12-24): every file concerned carries a valid approval in each language, recorded by `tools/content/approve.ts`.

M0 and M1 can run side by side. M4 and M5 run side by side once M3 is done.

## 6. Tasks

Size: S is part of a session, M is one session, L is several sessions. Status: todo, doing, done.

### M0 Groundwork

| ID | Task | Done when | Size | Status |
|---|---|---|---|---|
| 0.1 | **Rules file.** `CLAUDE.md` with the rules of section 2, the commands, the layout, and pointers to the PRD, the sources and this plan | A fresh session can state the rules and find the next task unaided | S | done |
| 0.2 | **Project skeleton.** Astro project, strict TypeScript, formatter, linter, one `check` command. The address prefix is one setting (`/` since the site moved to its own domain; `/gods` before). `/en/` and `/pl/` each have a "coming soon" page | The site builds, both pages open, installed versions are recorded | M | done |
| 0.3 | **Checks on GitHub and deployment.** Every push runs `check`; a passing `main` is deployed to GitHub Pages | A failing check blocks the pull request (tried once on purpose); after the merge the "coming soon" page is live at its address | S | done |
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

- **0.3** is done: the "coming soon" page is live at its address. On 2026-12-24 a test failed on purpose on pull request 3: GitHub reported `ci` as failed and as a required check of that pull request, under the active rule for `main`. The state `BLOCKED` alone proves nothing, because the rule also requires one approving review and that was missing too; a merge with the review given and `ci` failing was not tried.
- **1.3:** 34 volumes were stored, 33 since the owner removed `plutarch` on 2026-12-24. The title pages of four scans differ from `SOURCES.md`, one scan lacks a leaf, and two editions name further translators; these are listed in `sources/FETCH-METHOD.md` and `sources/passages/checks/` and wait for the owner.
- **1.4:** 23 of the 24 address schemes are confirmed against page images. The scheme for row 35 (original texts; row 22 until 2026-12-25) is provisional: it is confirmed only where an original is indexed beside its translation.
- **1.5:** every source with stored text has a name map. The original-language pages and Lelewel's *Edda* have none.
- **2.3:** the owner approved the guide on 2026-12-23 (gate G2), with decisions on three points about translators and reprints (section 17 of the guide).

### M2 Content model and checks

| ID | Task | Done when | Size | Status |
|---|---|---|---|---|
| 2.1 | **Page format.** The structure of god pages, group pages, glossary entries, image records and plain pages. Pantheons, languages, domains and kinds of relation are data, not code. A page may name a god who has no page yet: the name shows as plain text until that page exists | The format is documented; a sample file passes; a broken sample fails with a clear message; a test adds a fourth pantheon and a third language without code changes | M | done |
| 2.2 | **Content checks.** Every content check of section 8 | Each check has one passing and one failing test case | L | done |
| 2.3 | **Content guide.** `docs/CONTENT-GUIDE.md`: page template and lengths, tone, sensitive content, variants, Greek and Roman names, quotes and brackets, citation style, and the main names and spellings of the 42 gods in both languages | Gate G2: the owner approves the guide | M | done |
| 2.4 | **Review sheets.** A tool that turns a page file into a sheet for a reader: each claim with its passage, a link to the scan page and the checker's verdict; for Polish, both languages side by side | The sheet for the sample file reads well on GitHub | M | done |
| 2.5 | **Draft preview and release switch.** A local build shows every page, with a "draft" banner on unapproved ones. The public build shows only the "coming soon" page until one release setting is switched, and approved pages only after that | A check proves both states of the public build | S | done |

### M3 Pilot

| ID | Task | Done when | Size | Status |
|---|---|---|---|---|
| 3.1 | **Zeus in English.** Harvest, draft, pre-check, review sheet | Gate G4: the English page is approved | L | done |
| 3.2 | **Design and god page.** Design values and the complete god page of the PRD, built on the Zeus draft. Two variants as screenshots at phone and desktop width | Gate G3: the owner picks a variant. The accessibility test passes and every name form shows in the chosen fonts | L | done |
| 3.3 | **Zeus in Polish.** Translation, Polish quotes from the listed Polish printings (modern spelling, changed names in brackets), language check | Gate G4: the Polish page is approved by the checks | M | done |
| 3.4 | **Zeus's image.** Two or three candidates with full records, checked against the image rules by looking at them; alt texts in both languages | One is chosen and its record is complete | S | done |
| 3.5 | **Checker trial.** Plant known errors in a copy of the Zeus draft: a wrong parent, a Roman name for a Greek god, an unsupported claim, an altered quote, graphic wording | Every planted error is caught by the pre-check or a script. If not, the procedure is fixed and the trial repeated | S | done |
| 3.6 | **Finish Zeus and write the procedures.** The steps that worked become checked-in procedures for harvest, draft, pre-check, translation, image and recording an approval | Zeus is approved in both languages and complete in the draft preview; a fresh session can run each procedure from its file alone | M | done |
| 3.7 | **Jupiter and Odin.** The procedures run on the first Roman and the first Norse god | Both are approved in both languages. Guide, format and procedures are updated with what was learned; time and agent runs per page are noted | L | done |

Notes on the pilot, 2026-12-24:

- **3.7, agent runs per page.** Odin (830 words, ten glossary entries) and Jupiter (500 words, no new entry) each took four harvest agents, one draft, one revision, two checkers (the second one twice), one image scout, one translator, one language checker and one last look; the check of the images was shared by all three pages.
- **3.7, time per run.** Image scout 13 to 32 minutes; translation 9 to 10; language check 3 to 4; last look 2 to 7. The two pages ran side by side, English in one night and Polish with the approvals in about two hours.
- **What the next batches need less of:** the name forms, the shared pointer and the museums' addresses are now in the guide and the procedures.
- **The gates.** G3: the owner picked the design on 2026-12-24. G4 was passed by the checks, by the owner's decision of the same day.

### M4 Site features

| ID | Task | Done when | Size | Status |
|---|---|---|---|---|
| 4.1 | **Lists and filters.** A list per pantheon; filters by pantheon and domain | Browser tests pass in both languages | M | done |
| 4.2 | **Search.** By name, other spellings and page text, with and without diacritics, in each language | A fixed list of test searches passes, e.g. "odin" finds the page of Óðinn | M | done |
| 4.3 | **Languages.** The switch stays on the same page. The bare address follows the browser's language, falls back to English and works without scripts. Foreign names are marked with their language | Browser tests pass | M | done |
| 4.4 | **Sources page.** Built from `SOURCES.md` in ranked order, with the public-domain basis, scan links and the note on modernised quotes; in both languages | A check proves that page and file agree | M | done |
| 4.5 | **Glossary.** Entries, links from pages to entries, an alphabetical page per language | Browser tests pass; every link from a page leads to an entry | M | done |
| 4.6 | **Plain pages.** Home, About (says that AI drafts, that a separate AI pass checks each statement against its passage, and that the owner did not review each page), privacy note, "not found" page | Gate G5: the texts are approved by the checks in both languages; a fresh agent has compared each sentence about the site with the PRD, this plan and the site | M | done |
| 4.7 | **Error reports.** A link on every page opens a GitHub issue filled in with the page and language | The link works from a god page in each language | S | done |
| 4.8 | **Accessibility and speed.** A WCAG 2.2 AA review by checklist, beyond the automated test; a size limit per page, enforced by a check | Checklist done, findings fixed, limit recorded in `docs/DESIGN.md` | M | done |

### M5 Content at scale

Each batch runs the chain of section 7 for its pages. Glossary entries are drafted with the page that first needs them and reviewed on the same sheet. Greek comes first because Roman pages link to Greek ones. Each pantheon is one branch and one pull request.

| Batch | Pages | Status |
|---|---|---|
| Greek 1 | Hera, Poseidon, Demeter, Hestia, Hades | done |
| Greek 2 | Athena, Apollo, Artemis, Hermes | done |
| Greek 3 | Ares, Aphrodite, Hephaestus, Dionysus | done |
| Greek 4 | Introduction to Greek mythology; pass over links and glossary | done |
| Roman 1 | Juno, Minerva, Mars, Venus | done |
| Roman 2 | Vesta, Janus, Saturn, Ceres | done |
| Roman 3 | Neptune, Apollo, Diana, Vulcan, Mercury | done |
| Roman 4 | Introduction to Roman mythology; pass over links and glossary | done |
| Norse 1 | Thor, Loki, Baldr, Frigg | done |
| Norse 2 | Freyja, Freyr, Njord, Skadi | done |
| Norse 3 | Tyr, Heimdall, Idun, Bragi, Hel | done |
| Norse 4 | Introduction to Norse mythology; pass over links and glossary | done |

### M6 Release, and one dated task

| ID | Task | Done when | Size | Status |
|---|---|---|---|---|
| 6.1 | **Full audit.** All checks; every page meets the PRD's definition of done; manual accessibility checklist; every image record; every link. `node tools/content/check.ts --release` passes. A fresh agent reads the labels in `content/data/*.yaml` and the interface texts in `src/i18n/*.yaml` in both languages: no stamp and no approval covers them | No open finding | M | done |
| 6.2 | **Final yes and release.** The owner accepts phase 1 in plain words; nothing goes public before that. The release setting is switched, the 42 pages go public together, and the release is tagged | Gate G6; the public site shows every approved page | S | done: the owner's final yes in the session of 2026-12-25; public with the merge of the release pull request, which then gets the tag `v1.0.0` |
| D1 | **1 January 2027.** The public-domain limits move to 1956 and 1931. Re-check `SOURCES.md` on that day. The owner decided on 2026-12-23 that the moved limits are not used to admit anything new: the list keeps the limits of 1955 and 1930, for safety | The list is re-checked and its status line updated | S | todo |

### Phase 1b: Egyptian gods

Decision 11 in section 12. The work of E2 to E5 is done on one branch and merged with one pull request, because an approved page, a new row of the ranked list and a new pantheon are public as soon as they are on `main`.

| ID | Task | Done when | Size | Status |
|---|---|---|---|---|
| E1 | **Books.** Find books on Egyptian mythology that pass the public-domain rule, with a scan of each | They are listed in `SOURCES.md`, each title page read, each year of death traced or its lack explained | M | done |
| E2 | **Library.** Store the text of the books, move them into the ranked list, add passage addresses and the name map for the 14 gods. The texts of the Sources page follow | `verify.ts --complete`, `names.ts verify` and `passages.ts verify --complete` pass; ten sample citations per source lead to the right page | L | done |
| E3 | **Site.** The pantheon as data, an accent colour, the letters that Egyptian names need, the texts that name three mythologies | The draft preview shows an Egyptian section in both languages; the owner has seen the colour | S | done: the owner looked at the preview on 2026-12-25 ("Site looked ok") |
| E4 | **Pages.** The chain of section 7 for the 14 gods, their images and glossary entries, and the introduction. Osiris first, then rounds of four or five | Every file is approved by the checks in both languages | L | done |
| E5 | **Audit and release.** As task 6.1, for the new pages | No open finding; the owner's final yes; public with the merge | M | done: the owner merged pull request 11 on 2026-12-25, which is the final yes; the release gets the tag `v1.1.0` |

### Phase 2: family trees and compare

Decision 13 in section 12. P2.1 comes first because the trees and the comparison read the relations, domains and symbols of all pages together. Each task has its own branch and pull request.

| ID | Task | Done when | Size | Status |
|---|---|---|---|---|
| P2.1 | **Plan and data check.** The review of the data of the 56 pages (2026-12-25): settle its questions D1 to D11, extend the format (people without a page, the other parent, reasons for one-sided relations, a definition for each domain), add its six checks, correct its findings on the pages | Every finding of the review is corrected or answered with a reason; the new rules find nothing; every changed file is approved by the checks in both languages | L | done |
| P2.2 | **Family trees.** One per pantheon, from the relations of both pages. The main line follows the highest-ranked source; other versions are dashed links with their source; a text version. A second relation between two gods is a link of its own. A circle (Egyptian: Ra, Nut and Shu) is cut where the lower-ranked link closes it, and the page says so; the legend says that an Egyptian text quoted in a modern book has that book's rank | The owner picks one of two designs, shown at phone and desktop width; browser and accessibility tests pass in both languages | L | done |
| P2.3 | **Compare.** Two or three gods side by side with their cited facts. Pairings are suggested only where a listed source makes them, from both sides of a recorded counterpart, with the passage that makes the pairing; for other gods free choice. Domains are compared as lists by id, symbols never by raw id or name; an empty field has a designed cell; the row of unions and marriages is headed "Unions" | Browser and accessibility tests pass in both languages | M | done |
| P2.4 | **Audit and release.** As task 6.1, for the new pages | No open finding; the owner's final yes; public with the merge | M | done |

### Phase 3: growth and quizzes

Decision 14 in section 12. Task P2.4 is left to an independent audit. Phase 3 was to wait for it; the owner released the 100 pages and the quizzes before it (decision 15), so the audit now reads the site with them.

**The audit P2.4** was made by an agent from outside this work on 2026-12-28 and handed over by the owner. Its findings are settled:

- **Family trees:** two versions that one page tells apart are two in the tree (the Fates of Night alone, and of Night and Erebus).
- **Older pages and the new gods:** the first mention of a god who has a page now links to it, relations stand on both pages wherever the limit of five variants leaves room, and the entries on the Titans and the Valkyries have given way to their pages.
- **Accessibility:** family trees, Compare, the quizzes and the group pages are reviewed by hand (`ACCESSIBILITY.md`); five faults were found and mended.
- **Checks:** `npm run check` now also compares the review sheets with the content, and the release gate has a family tree with an unapproved list of people.
- **Pictures:** the 44 of phase 3 were looked at beside their descriptions; one credit and ten descriptions are more exact.
- **Links that leave the site:** 137 of 144 answer. Six pages of the museum SMK and the licence page of Creative Commons let no script in: to be opened by hand.

| ID | Task | Done when | Size | Status |
|---|---|---|---|---|
| P3.1 | **The list.** A survey of the source library for each mythology: who has enough material for a page, who belongs on a group page, who is left out | 44 new pages are chosen, which makes 100 | M | done |
| P3.2 | **Material.** The name map for the 44 pages in every source, and the harvest of every source into `evidence/` | `names.ts verify` and the evidence check pass; each page has its `index.md`; a page with too little material is replaced from the reserve | L | done |
| P3.3 | **Quiz format.** Questions that rest on approved statements of the pages; checks, stamp and approval as for pages | Each check has one passing and one failing test; a fresh agent has reviewed the code | M | done |
| P3.4 | **Quiz questions** from the 56 approved pages, in English and Polish | Every question is approved by the checks in both languages | L | done |
| P3.5 | **Quiz page.** Runs in the browser, no account, nothing stored about the reader. A start page, and a page for each mythology and for the mixed quiz; ten questions a round, one at a time, each with its source straight after the answer | The owner picks one of two designs, shown at phone and desktop width (A, one question at a time, 2026-12-28); browser and accessibility tests pass in both languages | L | done |
| P3.6 | **Pages.** The chain of section 7 for the 44 pages, images and glossary entries. One group page first, because the group format has not been used yet. One branch and one pull request for all four mythologies, because the pages were written at the same time | Every file is approved by the checks in both languages | L | done: every file is approved by the checks in both languages (2026-12-28) |
| P3.7 | **Questions for the new pages, audit and release** | No open finding; the owner's final yes | M | in progress: 75 questions are written, checked and approved in both languages (2026-12-28), at least one for each new page; the points marked "Open, for P3.7" below remain |

The new pages (groups in italics):

- **Greek (14):** Persephone, Cronos, Gaia, Prometheus, Helios, Thetis, Leto, Eos, Pan, Hecate, *Muses*, *Titans*, *Fates*, *Furies*. Reserve: Asclepius, Rhea, Iris.
- **Roman (10):** Faunus, Cybele, Anna Perenna, Flora, Quirinus, Carmentis, Liber, Fortuna, Aesculapius, *Lares and Penates*. Reserve: Vertumnus and Pomona, Mater Matuta, Terminus, Pales, Picus. Hercules stays a glossary matter: the PRD puts heroes there.
- **Norse (10):** Hod, Honir, Vidar, Gefjon, Ull, *Norns*, *Valkyries*, *Vanir*, *Aegir and Ran*, *Asynjur*. Reserve: Vali, Sif, Sol and Mani, Magni and Modi.
- **Egyptian (10):** Nut, Geb, Shu, Khnum, Khonsu, Sobek, Atum, Neith, Min, *Nekhbet and Wadjet* (`two-ladies`). Reserve: Four Sons of Horus, Hapi, Eight Gods of Hermopolis, Tefnut.

Notes on the material, 2026-12-28 (3,200 passages in 319 files, 20 to 187 for a page):

- **Thinnest:** Honir, Gefjon, Ull, Anna Perenna, Flora. No note read says that Saxo's Oller is Ull, so his story does not belong on Ull's page; if the page stays too thin, Sif takes its place (her passages stand in `evidence/norse/asynjur`).
- **Min** has worship, a festival and a description, but no story of his own. No listed source says so in words, so his page does not either; it tells of his journey with Osiris.
- **Khonsu:** Müller's note 21 (p. 404) takes back the symbol in `khonsu/mueller.yaml` `m132`: it is not used.
- **Quirinus is Romulus** by Ovid and by the editors' indexes, never by Livy's own words.
- **Partly read:** the scattered hits in Smith and in Budge's *Gods of the Egyptians*, and the editors' notes. Their silence alone never makes a field "not known".
- **Open, for P3.7:** `greek/dionysus` has no evidence file from the *Metamorphoses* (Semele, Pentheus, the sailors, the daughters of Minyas). The daughters of Minyas are on no page, though Smith tells of them.
- **Open, for P3.7:** the check names about 120 words that a page shows other than the recognised text has them, most in old Polish prints. The chain asks the checker of a page to compare each with the page image; the audit of P2.4 did not compare them again.

Settled by the recommended option, for the pages to come: a figure whom a glossary entry covers well stays there and is in the reserve. The pages of the Titans and the Valkyries replace their glossary entries, and the links move. `greek/earth` of `people.yaml` becomes the page `greek/gaia`. Stories only Ovid tells about a Greek god without a Roman page (Syrinx, Phaethon, the Lycian peasants) stand on the Greek page, with Ovid named in the sentence.

## 7. The content chain for one page

| Step | Who | Works from | Produces | Must pass |
|---|---|---|---|---|
| 1 Harvest | Harvester | Source library, name map | Evidence file: every passage about the god, with source, passage address and scan page | Every passage is found in the library |
| 2 Draft | Drafter | Evidence file, content guide | The page in English; each sentence tied to its passages | Format check; citations resolve; quotes match the book |
| 3 Pre-check | Checker, a fresh agent that sees only claims and passages | The draft | A verdict per claim (supported, partly, not supported), flags for rule breaks and, last, the stamp on the whole text | No "not supported" claim is left; "partly" claims are fixed until they are supported, or left out |
| 4 Approval | The session, with `tools/content/approve.ts` | The verdicts, the flags, the checks | The approval `by: checks`; the review sheet as the record of what was checked | Every statement supported, the stamp on this very text, no open flag, all checks pass; otherwise steps 2 and 3 are repeated |
| 5 Polish | Translator | Approved English, name list, Polish printings | Polish text sentence by sentence; Polish quotes | Every English sentence has its Polish one |
| 6 Language check | A fresh agent | Both texts | Notes on changed meaning, name forms, style; last, the stamp on the whole text | No open note: questions are settled by the recommended option |
| 7 Approval | The session, with `tools/content/approve.ts` | Both texts, the flags, the checks | The approval `by: checks`; the sheet with both languages side by side | The English approval is valid, every text exists, the stamp on this very text and on the English it was compared with, no open flag, all checks pass |
| 8 Image | Image scout | Open museum and library collections | Candidates with full records; the session takes the best that passes | Record complete; image rules checked by looking at the image |
| 9 Ready | Script | The approvals | The page counts as ready for the release | Each approval matches the text exactly |

- **Approval record.** An approval stores who gave it (`by: checks` or `by: owner`), the date and a fingerprint of the approved text. One by the checks counts only while its conditions hold, the stamp of a checker on this very text among them. For the English page the fingerprint also covers the evidence of each citation: the volume, the scan pages and the stored passages. If any of these changes later, the fingerprint no longer matches and the build fails until the change is checked and approved again. Approved text cannot change unnoticed.
- **Published quotes.** Recognised text of scans has errors. A quote that appears on a page is proofread against the page image, and the image wins.
- **Doubtful claims.** The session settles flagged claims by the recommended option and writes it into the flag: `answer: "… (standing rule of the owner, 2026-12-24)"`. No question of content goes to the owner.
- **Missing image.** If no public-domain image is found, the PRD allows an AI image. The tool for that is chosen when the first case appears. The checks cannot approve such an image: its record has no origin to rely on, so the owner decides.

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
- Every approval matches the current text, and every approval by the checks still meets its conditions.
- Once the release switch is on, `npm run check` holds every file that carries an approval to the rules of the release (`--after-release`); a page without one is a draft, and what waits for a translation or an approval does not fail the check. The full `--release` run belongs to the audit before the switch (task 6.1).
- Before the release the public build holds the "coming soon" page alone; after it, approved pages only.
- Built pages request nothing from other servers.
- The Sources page agrees with `SOURCES.md`.
- The accessibility test passes on every page type, and the test searches pass. The review by hand is in [`ACCESSIBILITY.md`](ACCESSIBILITY.md).
- No page loads more than its type may (`DESIGN.md`, section 6).
- The pages agree on who is whose relative: both sides of a relation, the other parent of a child, one id for each person without a page, one variant for one version of the family (`CONTENT-FORMAT.md`, section 6).
- A warning, not a failure: a Roman god's name on a Greek page outside quotes and name lists, and the reverse.

## 9. What the owner does

**Setup, each when its task comes up:**

- **Token.** Add two permissions: "Workflows: Read and write", without which GitHub rejects the deployment file (task 0.3), and "Pull requests: Read and write", so that agents can open the milestone pull requests.
- **GitHub Pages.** In the repository settings, set Pages to deploy from GitHub Actions (task 0.3).
- **Merging.** In the repository settings, allow squash merging and switch on automatic deletion of merged branches.
- **Sandbox network.** Node.js is not installed in the sandbox yet, and these hosts are blocked today: the npm registry (task 0.2), Wikimedia Commons and museum sites (task 3.4), perhaps the Internet Archive's download hosts (task 1.2). The agent gives the exact command when a block appears.
- **Optional.** Publish one sandbox port to open the draft preview in a browser. Before the release this is the only way to browse the whole site; the design gate also comes with screenshots.

**Decisions:** section 12.

**Approvals:** the content guide and the design, once each, both given; changes to the PRD and to the list of sources; the release. Each milestone also ends with one pull request to merge. Pages, glossary entries, plain pages and images need no approval by the owner (section 12, decision 9).

**Effort.** The owner does not review single pages, so what remains is the approval of the pull requests, the network commands and the final yes. The pilot measures the agents' time per page before the rest is scheduled.

## 10. Risks of building with agents

| Risk | Answer |
|---|---|
| An agent invents a fact or a citation | Drafts come from the evidence file only; a script proves each quote is in the book; an independent pre-check; the checker trial |
| The recognised text of scans has errors | Passages are tied to scan pages; published quotes are proofread against the page image |
| The pre-check misses errors | The checker trial with planted errors, repeated whenever the procedure changes |
| Agents drift from the plan between sessions | A rules file that every session loads; one task per session; the status tables; a report after each task |
| An agent weakens a check to get a pass | Forbidden by the rules; the reviewer looks for it; each check has its own tests |
| No person reads each page before the release, so an error the Checker misses stays | The Checker is a fresh agent and never the Drafter; the checker trial; verdicts and approvals fall with every change; the About page says so; the review sheets stay open to anyone; the owner's final yes |
| Approved text changes unnoticed | The fingerprint in the approval record |
| An approval by the checks is taken for a review by the owner | `by` is required on every approval; the tool cannot write `by: owner`; the sheets and the About page say who approved |
| Branches drift apart while milestones run side by side | Each branch is cut from `main` and brought up to date before its pull request; M5 is split by pantheon |
| The release is the first time the full site is public | Deployment is proven from the first day with the "coming soon" page; the full draft build is tested on every push; the audit comes before the switch |
| The sandbox blocks a host, or the token lacks a permission | Listed in section 9; the agent stops with the exact command |
| Many agent runs: about six per page, about 250 for phase 1 before corrections | One page at a time in the pilot; then rounds of four or five pages with up to three agents at once |
| The public-domain limits move during the build | Dated task D1 |

## 11. After phase 1

- **Phase 1b.** The Egyptian gods come before phase 2 (section 6, tasks E1 to E5).
- **Phase 2.** Family trees come from the relations already recorded on the pages; the highest-ranked source gives the main line. Compare uses the cited facts of the pages.
- **Phase 3.** Quiz questions come from approved claims. The site grows to 100 gods and groups with the same chain (section 6, tasks P3.1 to P3.7).

Both reuse the page format.

## 12. The owner's decisions

Decided on 2026-12-23, unless the row gives another date.

| # | Decision | Answer |
|---|---|---|
| 1 | Going public | All 42 pages go public at once. Until then the public address shows a "coming soon" page |
| 2 | Review format | Review sheets in the repository; doubtful claims are put as questions in the session (replaced by decision 9: the sheets stay, the questions go) |
| 3 | Pace | Four or five pages per review round, up to three agents at once |
| 4 | Gods without a page yet | Plain name without a link; the link appears when the page exists |
| 5 | Text of the listed books | Stored in the repository |
| 6 | Pilot god | Zeus, then Jupiter and Odin |
| 7 | Git during the build | One branch and one pull request per milestone; the owner merges at each gate (since decision 12: approves, and GitHub merges) |
| 8 | Glossary approval | With the page that first needs the entry |
| 9 | Approval of pages (2026-12-24) | No approvals by the owner: "No approvals from me from now on. I'm no expert on gods. You go recommended options yourself". Every page, image, glossary entry and plain page counts as approved once a separate checker finds every statement supported and all checks pass. The About page says that the owner did not review each page. Nothing goes public without the owner's final yes. Questions of content are settled by the recommended option |
| 10 | Final yes to phase 1 (2026-12-25) | "yes, release it". The release switch is on; all 42 pages go public together |
| 11 | Egyptian gods (2026-12-25) | "before phase 2, I'd like to have Egyptian gods". They are phase 1b in the PRD. The books that pass the public-domain rule are added to `SOURCES.md` |
| 12 | Auto-merge (2026-12-25) | "Please do auto merge on from the next PR onward". Every pull request after number 11 has auto-merge on. The rules of `main` still ask for a green `ci` and the owner's approval |
| 13 | Phase 2 begins with the data (2026-12-26) | The owner had the data of the 56 pages reviewed and said: "read it, and act on it". The recommended answers to its questions D1 to D11 are taken; they stand in `CONTENT-FORMAT.md` (section 6), in `CONTENT-GUIDE.md` (section 7) and in the tasks P2.2 and P2.3 |
| 14 | Phase 3 begins (2026-12-28) | "source the 100 gods/groups materials and prepare the quizzes. use many subagents to make work parallel". The limit of three agents at once (decision 3) does not hold for this task; no two agents write in one file. P2.4 is left "for independen audit" |
| 15 | The 100 pages and the quizzes go public (2026-12-28) | "if all is fine then do PR. from my side looks ok and is ready to be public". Said after the owner had seen the preview; P2.4 is still open, and the questions for the 44 new pages follow in P3.7. The limit for the search index is 240 kB |
| 16 | A paragraph on the nine worlds in the Norse introduction (2026-12-28) | "add it after all audit fixes are in place". The page may be longer than 600 words for it |
