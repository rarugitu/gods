# Design

Status: version 1.3, 2026-12-28 (task P3.5: the quizzes). The owner has picked the design; section 7 lists what is still open.

The design follows section 10 of [`PRD.md`](PRD.md): museum-like and light, calm light pages, serif headings, artworks as the centrepiece, one accent colour per pantheon, usable on a phone, WCAG 2.2 AA. Plain CSS, no framework, no scripts.

## 1. The design, "Gallery"

A room of a museum. A band in a pale tint of the pantheon's colour is the wall: the name and the summary on the left, the artwork in a white mount on the right, its label below. Under it, facts stand in columns and the myths as panels, two beside each other. Headings and quotes are in a sharp display serif, Noto Serif Display, the text in a plain sans serif, Source Sans 3.

- **Good at:** the first screen of a desktop says who the god is and shows the artwork whole. Facts and myths are quick to scan. Each mythology has a room of its own colour.
- **Weak at:** the artwork's column is 27 rem wide on a desktop, so a wide painting comes out small. The display serif has very fine strokes, so it is for large sizes only.

The page of Zeus is about 4,720 px long at a width of 1280 px. On a phone it is about 10,450 px long, of which about a third is the list of sources, and it opens with the name and the artwork.

Two designs were proposed at gate G3: A, "Catalogue", a printed exhibition catalogue in one old style serif, and B, "Gallery". The owner picked B, with its three accent colours, on 2026-12-24. A is deleted; it is in the history of the repository.

Every page wears the design, the public "coming soon" page included. `npm run dev` shows the draft preview in it, `npm run build:draft` builds every page into `dist-draft/`.

## 2. Where things are

| Path | What it holds |
|---|---|
| `src/styles/tokens.css` | The values: every colour, font, size and space, by name |
| `src/styles/accents.css` | The accent colour of each pantheon, as data |
| `src/styles/global.css`, `content.css` | The structure of all pages and of the content pages, in the cascade layer `base`; `base.css` and `content-base.css` put them there |
| `src/styles/design.css` | The look: it places the parts of a page. Not in a layer, so it wins over the structure |
| `src/styles/fonts.css` | Which font file draws which characters |
| `src/fonts/` | The font files, their origin and licences |
| `public/favicon.svg`, `favicon.ico`, `apple-touch-icon.png` | The icon: the N of the name on white, over the four accent colours. The SVG is the drawing; the other two are made from it, for browsers that ask for them |
| `src/lib/short-words.ts` | Binds short Polish words („w", „z", „i") to the next word in the finished page. The stored texts, their fingerprints and the search do not know of it. Which words they are is in `src/i18n/pl.yaml` |

## 3. Values

Every colour, size and space is a custom property on `:root`. Styles use the names, not the numbers.

**Colour**

| Name | Value | Used for |
|---|---|---|
| `--color-page` | `#ffffff` | The page |
| `--color-surface` | `#f1f2f3` | Notices, the place a link has led to |
| `--color-wall` | 17% accent in white | The band behind name and artwork |
| `--color-text` | `#16181b` | Text |
| `--color-text-muted` | `#4b5056` | Labels, credits |
| `--color-line` | `#82878d` | Rules that carry structure |
| `--color-hair` | `#d2d6da` | Rules that only decorate |

**Accent, one per pantheon:** `accent-greek` `#1f4b7a` (blue), `accent-roman` `#8a2430` (deep red), `accent-norse` `#245746` (dark green), `accent-egyptian` `#7a4a12` (ochre brown). `content/data/pantheons.yaml` names the colour of each pantheon, and the page carries that name in `data-accent`. A page of no pantheon, or of one whose colour has no value yet, gets a neutral grey. A new colour is one value and one rule in `accents.css`.

**Type**

| Name | Phone / desktop | Used for |
|---|---|---|
| `--text-title` | 75 / 144 px | The god's name. One with a word of more than six letters gets a size that follows the room it has, so that it stays on one line |
| `--text-part` | 36 / 48 px | Myths, Relations, Sources |
| `--text-story` | 24 / 28 px | The title of a myth |
| `--text-lead` | 19 / 21 px | The summary |
| `--text-body` | 17 / 18 px | Text |
| `--text-small` | 15 px | Labels, credits |
| `--text-note` | 14 px | The notes, the label of the artwork |

**Line length:** 38 rem, about 70 to 80 characters. **Space:** six steps, `--space-1` (4 px) to `--space-6` (64 px).

## 4. The parts of the god page

In the order of reading: pantheon, name and original form; artwork; summary; the quotes of the summary; domains, symbols, other names and spellings; relations; myths; other versions; the sections of the pantheon's template (worship, festivals); sources. The numbers of the notes follow this order.

| Part | Component | Rule |
|---|---|---|
| Artwork and label | `Figure.astro` | Title, creator and date, then credit, licence and origin. An AI image says so in bold. The browser picks one of the sizes the build makes (section 6). No image yet: a grey field marked as a placeholder, in the draft build only |
| Quote | `Quotes.astro`, `Quote.astro` | Set apart by its letters and a rule, never by colour alone, always with its passage. Our own translation is marked in the brackets that close the passage |
| Note mark | `NoteMark.astro` | A raised number in the accent colour, read out as "Note 12". It never opens up the lines or starts one |
| Sources | `Notes.astro` | One note per cited statement; the arrow leads back |
| Short lists | `LabelList.astro` | A symbol gets its capital from the page, the file stays as it is |
| Other names and spellings | `Name.astro` | Names of one language stand together, the language said once |
| Other versions | `GodPage.astro` | A version without a title of its own gets no heading |
| Not known | `Part.astro` | "Not known from the sources." in the place of the part |

Under the relations a link leads to the place of the god in the family tree. A god who is named there beside someone else only (Idun) has no place and no link; one of whom the tree has no relation (Honir) stands there as a name alone and has no link either.

### Lists and search

Styles: `src/styles/lists.css`. Scripts: `public/scripts/`.

| Part | Component | Rule |
|---|---|---|
| Menu | `Base.astro` | The list of all gods, Compare, the quizzes and the search, beside the site's name; on a narrow phone under it, from the same edge. Only when the build has these pages |
| Card of a god | `GodCards.astro` | The artwork whole on the wall of its pantheon, then name, original form and domains. The name is the link, and the whole card can be clicked. The artwork is silent for a screen reader, because the name follows. An AI image says so here too |
| List of all gods | `BrowsePage.astro` | One part per pantheon, in its colour. Two filters, pantheon and domain; each choice says how many gods it would show, and one that would show none cannot be chosen |
| Search | `SearchPage.astro` | Results while typing: name, mythology, and the words where the text matched. Names come first, then other names and spellings, then the mythology, facts and headings, then the text. A mythology is found by all its words, in every ending ("grecki", "greccy bogowie"); when a word names one, the plain pages come last |
| Mythologies on the start page | `HomePage.astro` | One panel per pantheon with the names of its gods |

- **Without scripts**, or when a script does not load, the list is whole. In the place of the filters and of the search field stands a sentence that says why they are not there, and the search page has the links to the lists.
- **The filters and the searched words stand behind `#` in the address**, which a browser never sends to a server. A filtered list can be linked, and the Back button returns to it. The scripts store nothing.
- **The index of the search** is one file per language, made by the build from the texts the pages show, and loaded when the reader first looks for something. The public build is checked word for word: the index holds nothing that its public pages do not.
- **A word is found from its beginning.** Accents, capitals, ł, ø, þ and æ do not matter. There is no list of inflected forms.

### Family trees

Styles: `src/styles/family.css`. No script. Two designs were shown at phone and desktop width: A, "Branches", one connected tree in text, and B, "Houses", a small tree with portraits for each parent. The owner picked A as it was (2026-12-26). B is deleted; it is in the history of the branch.

| Part | Component | Rule |
|---|---|---|
| Page | `FamilyPage.astro` | One per pantheon that tells of a birth or a union: `/<lang>/<pantheon>/family-tree/`. Legend, the circles that are cut, the tree, the tree in words, the sources |
| Tree | `FamilyBranches.astro` | From left to right where the page is 70 rem wide, else indented. Everyone stands in one place, under one parent; the other parent is named over the children. Children without a page and a family of their own share a line. The indent shrinks where large text meets a narrow window |
| Beside a name | `FamilyRemarks.astro` | Children who stand under the other parent, with the way there; unions without a child in the tree; siblings of whom no common parent is named; parents of another version who have no place |
| Another version | `FamilyBranches.astro` | A dashed line and its sources in words, which a screen reader hears as "in another version". The name is set smaller than in its own place |
| In words | `FamilyPage.astro` | Every birth, the versions that differ, the link that is not drawn, every union and the siblings, each with its note |

What the tree says is worked out in `tools/lib/family.ts` and laid out in `src/lib/family-view.ts`:

- **One birth is one thing**, whichever pages tell it; its note has the citations of all of them, the highest-ranked source first.
- **A child stands under the parent** who has parents in the tree; of two, the one with a page; then the one with more children.
- **The page of a child settles its parents.** What another page says against it (`oneSided`), as Cybele's page does of Jupiter, is drawn as another version. Where the child has no page, the pages of others come before the list of people, and a `oneSided` relation comes last.
- **Every god with a page is in the tree:** under a parent, over a child, or beside those who have a place. Where someone beside them has none, the god has a place of their own, so that no union is lost.
- **What a page does not say, the tree does not say.** "Second parent not named" stands only where the data says so (`otherParent: unknown`); a version that names one parent is printed with that one alone.
- **Another version names every passage** that tells it, and a union or siblings of another version say so in words.
- **A circle is cut** at the link on the lowest-ranked source, and between equal sources at the one with the fewest passages. In the Egyptian tree Nut is the mother of Ra and descends from him: the link to her parents, Shu and Tefnut, is dotted, and the page says why.

### Compare

Styles: `src/styles/compare.css`. Script: `public/scripts/compare.js`. The owner approved this design on 2026-12-26 (task P2.3).

| Part | Where | What it does |
|---|---|---|
| Page | `ComparePage.astro` | `/<lang>/compare/`, in the main menu; the page of every god links to it with the god chosen. Three lists of all gods, the comparison, the pairs that the sources make |
| The gods | `compare.js` | The artwork on the wall of the pantheon, the name, the mythology, the original form |
| A row | `ComparePage.astro` | In short, domains, symbols, other names, then every kind of relation. A row that no page fills is left out. Each cell says whose it is, so the cells can stand side by side or under each other: two short lists do so from 20 rem, everything from 40 rem |
| Empty field | `compare.js` | "Not known from the sources." where the page of the god says so, of one list or of all relations together, else "Nothing on the page."; where only the page of the other god records the pair, it says that; behind a grey line, so that it is seen to be meant |
| Pairs | `src/lib/compare-view.ts` | Every pairing with its sources, by the two mythologies |

- **The facts are those of the pages of the gods.** The script loads these pages and copies the parts marked with `data-part`, with their source notes, which it numbers anew. So nothing is written twice, and what is not public cannot stand here.
- **Only domains are matched**, by their id: those in common stand in bold and in words over the row. Symbols stand beside each other and are not matched: one name can mean two things.
- **A pair is suggested only where a listed source makes it**, on the page of either god (`tools/lib/compare.ts`). Of two other gods of two mythologies the page says that the pages do not record them as counterparts, and not that no book does; of gods of one mythology it says nothing.
- **The choice is in the address**, behind the "#": it can be linked to, Back returns, and the other language opens with it. Back from a source note changes nothing but the place.
- **When a page does not load**, a button tries again. It stays until the pages come, so the focus stays on it, and a second failure is said again: "loading" stands for half a second in between, because words that do not change are not read out.
- **In the draft preview** a god who is not ready is marked in the choices and in the pairs, as in the lists.
- **Without scripts** the page says so, leads to the list of all gods, and shows the pairs with their sources.

### Quizzes

Styles: `src/styles/quiz.css`. Scripts: `public/scripts/quiz.js`, and `quiz-round.js`, which draws the rounds. Two designs were shown at phone and desktop width: A, one question at a time with its answer straight away, and B, a sheet of ten questions marked at the end. The owner picked A (2026-12-28).

| Part | Where | What it does |
|---|---|---|
| Start page | `QuizzesPage.astro` | `/<lang>/quiz/`, in the main menu, and linked from the start page of the site. One panel for each quiz, on the wall of its mythology, with pictures of gods it asks about; the whole panel is the link. The pictures are silent |
| A quiz | `QuizPage.astro` | `/<lang>/quiz/<id>/`; the page of a mythology links to its own. The name of the quiz is small here, for the question is the large text |
| A question | `quiz.js` | Its number and level, a line for each question of the round, the question, the options as buttons. On a desktop an empty frame beside it says that the artwork comes with the answer; on a phone there is no frame, and the artwork follows the answer |
| After the answer | `quiz.js` | "Right" or "Not quite", the explanation, the source, a link to the page of each god, the artwork in the frame. The right option is filled and says "Right answer"; the reader's own wrong one has a dashed line and says "Your answer" |
| Result | `quiz.js` | How many were right, the same by level, another round, the questions that went wrong with both answers and their pages, and the pictures of the round |

- **A round** is ten questions: four easy, three medium, three hard, in that order, drawn at random; the options stand in a random order too. Another round takes first the questions that were asked least often since the page was opened. A level with too few questions is made up for by the others.
- **Right and wrong are said in words** and marked with a tick or a cross; colour and lines only repeat it.
- **The focus goes where the news is:** after an answer to the verdict, whose hidden words name the right answer when another was given; then to the next question, which is described by its number and level; at the end to the score. An option that was answered keeps its place in the order of the Tab key and does nothing more.
- **A double click or double tap counts once.** What stands under the finger changes with every answer, so a tap within half a second of a change does nothing. The time runs from the moment the change was made in full, and counts to the moment of the tap itself: a tap made while a slow device was still drawing does nothing either.
- **In forced colours** the lines of the round differ in shape: thin for an open question, double for the one that is asked, thick for right, dotted for wrong.
- **Nothing is stored and nothing is sent.** A round ends with the page. The script loads the picture of the open question ahead, and no other.
- **Without scripts**, or when the script does not load, the page is the list of all its questions with their options; each answer opens by itself (`<details>`). A script that comes after the reader has opened an answer leaves the list alone.

### Sources, glossary and footer

Styles: `src/styles/sources.css`.

| Part | Component | Rule |
|---|---|---|
| List of the sources | `SourcesPage.astro` | A numbered list, not a table, so that it reads at 320 px: rank and title, then the facts with their names. One column on a phone, two from 60 rem. The title of a book in another language carries that language |
| Entry of the glossary | `GlossaryPage.astro` | Under the text, the pages and the entries that lead to it. Two pages of one name are told apart by their pantheon |
| Footer | `SiteFooter.astro` | Sources, glossary and the plain pages, as far as the build has them; the link that reports an error, with a line that says what it does. The "coming soon" site has no footer. Not printed |

- **The report link is a plain link** to a new issue on GitHub (`issues` in `site.config.json`) with the page's address and language in it. The page sends nothing. "Not found" cannot know the address that was asked for, so its report asks the reader for it.

## 5. Rules

1. **Colour never carries meaning alone.** Links in text are underlined, and the pantheon is named in words.
2. **Contrast:** 4.5:1 for all text, on the page, the surface and the wall, for every accent.
3. **Focus** is a ring of 3 px in the accent colour, on everything that takes it.
4. **Targets** are at least 24 by 24 px, or part of a sentence. Nothing may lie on them.
5. **Nothing scrolls sideways** from 320 px up, except a wide table inside its own frame.
6. **Foreign words carry their language** (`lang`), the titles of books in the notes too, and every letter is drawn by the site's fonts.
7. **Movement:** one, the skip link sliding in, and none when the reader asks for reduced motion.
8. **Print:** no navigation, draft notice or wall; smaller sizes; sources in two columns. No grid around text that can run over a page break: Chromium loses its end. The gods of Compare stand side by side as the cells of a table.
9. **The display serif** is for headings and quotes, not below 21 px.
10. **No inline styles, no outside requests.**
11. **Large text finds room:** at 200 % a row of controls wraps, and nothing leaves the window.

The review by the checklist of WCAG 2.2, with what is still open, is in [`ACCESSIBILITY.md`](ACCESSIBILITY.md).

## 6. Fonts, weight and checks

Every file is self-hosted under the SIL Open Font License 1.1: see [`src/fonts/README.md`](../src/fonts/README.md). The site publishes the licence texts with the fonts, in `public/fonts/`. What a first visit to the page of Zeus downloads, without its artwork:

| | Fonts | Page and styles |
|---|---|---|
| English | 95 kB | 15 kB |
| Polish | 107 kB | 15 kB |

The display serif holds the weights 400 to 600 only. The letters of Polish, of Latin with macrons and of Old Norse are in small files of their own, so that a page with an "ł" does not load every letter of Latin Extended (60 kB for each style). Every page asks at once for the two files that draw its first screen (`preload`).

**The artwork** is served as WebP, 480, 960 and 1600 px wide, made by the build from the stored file ([`CONTENT-FORMAT.md`](CONTENT-FORMAT.md), section 8). `srcset` offers them and `sizes` says how wide the design shows the artwork: 25.5 rem on a desktop (the column of 27 rem without the white mount), 26.5 rem below 60 rem, the width of the window less 4.5 rem on a phone. `width` and `height` keep its place free while it loads. A width changed in `design.css` is changed in `imageSizes` or `shownSize` (`src/lib/views.ts`) too. The coin of Zeus:

| File | Size | Loaded, for example, by |
|---|---|---|
| 480 px | 34 kB | A desktop with an ordinary screen |
| 960 px | 101 kB | A phone 390 px wide with a threefold screen; a desktop with a double one |
| 1600 px | 207 kB | A larger phone, in a browser that always rounds up |

| Check | Where |
|---|---|
| No page loads more than its type may | `tools/check/page-size.ts` |
| A pointer reaches 24 px of every target; room for text at 200 % and for wide spacing; whole arrows in the notes; the languages of titles; no single letter at the end of a Polish line | `tests/browser/design/reach.spec.ts` |
| Every page has the icons | `tests/browser/icons.spec.ts` |
| Every character of the name map, the guide's name tables, the content files and the interface texts, and all of polytonic Greek, Old Norse, macrons and Polish, has a glyph in the headings and in both styles of the text; none of them needs a large file | `tests/unit/fonts.test.ts` |
| Contrast of every pair of colours for every accent; every pantheon has an accent | `tests/unit/design-values.test.ts` |
| On the page of Zeus: axe (WCAG 2.2 A and AA) at 390 and 1280 px, no sideways scrolling at 320, 390, 768 and 1280 px, a visible focus on every link, no letter drawn by a font of the system. With other content put into that page: room for the name of every god in both languages, Latin set with its own letters, a tall artwork, the grey field of a missing one, a section, words longer than a column | `tests/browser/design/` |
| Two pages of groups, the Muses and Aegir and Ran: axe at 390 and 1280 px, in both languages | `tests/browser/design/god-page.spec.ts` |
| `sizes` is the width the artwork has, from 320 to 1280 px; nothing moves while it loads; a phone loads one file, under 250 kB and sharp | `tests/browser/design/` |
| Lists, filters and search: with scripts and without, by keyboard, through the address, in both languages; nothing is stored, and no request carries the reader's words | `tests/browser/preview/browse.spec.ts`, `search.spec.ts` |
| The fixed list of test searches on the site's own pages | `tests/browser/design/search.spec.ts` |
| The index of the public build holds public texts only | `tools/check/built-site.ts` |
| The Sources page and the glossary: axe at 390 and 1280 px, no sideways scrolling from 320 px, in both languages | `tests/browser/design/` |
| The family trees: axe at 390 and 1280 px, no sideways scrolling from 320 px, everyone in one place, dashed lines with their source, a link from every god with a relation there and from no other, in both languages | `tests/browser/design/family.spec.ts` |
| Compare: every fact and note as on the pages of the gods, axe at 320, 390 and 1280 px, no sideways scrolling, the address, the keyboard alone, a page that does not load, once and again, print, no scripts; what is not known, and drafts | `tests/browser/design/compare.spec.ts`, `tests/browser/preview/compare.spec.ts` |
| The pairs are those the pages record, each with its sources | `tests/unit/compare.test.ts` |
| The quizzes: right, wrong, the end of a round, another round, the keyboard alone, axe and targets of 24 px at 320, 390 and 1280 px in every state, large text and wide spacing, double taps, forced colours, print, nothing stored or sent, no scripts, in both languages | `tests/browser/design/quiz.spec.ts`, `tests/browser/preview/quiz.spec.ts` |
| A round is ten questions from easy to hard, none twice, and a new one takes others first | `tests/unit/quiz-round.test.ts` |
| Births, unions, versions and circles from the relations of the pages | `tests/unit/family.test.ts` |
| The Sources page agrees with `docs/SOURCES.md`; every page has its own report link | `tools/check/sources-page.ts`, `tools/check/report-links.ts` |
| A version is the whole picture in its own colours, with no text inside, and the same bytes each time | `tests/unit/images.test.ts` |
| The public build holds the images of approved pages only, each as the build makes it of the approved file | `tools/check/built-site.ts` |
| No letter of a public page is drawn by a font of the system | `tests/browser/own-fonts.spec.ts` |
| The public build holds no font file but copies of those `src/styles/fonts.css` loads, and nothing packed into a stylesheet | `tools/check/built-site.ts` |

### The size of a page

What a first visit loads before the reader scrolls, in kB (1,000 bytes): text packed with gzip, and of an artwork the version a phone with a sharp screen takes. In brackets the most that a page of the type loads today (2026-12-24, three gods).

| Page | HTML | Fonts | Images |
|---|---|---|---|
| God | 16 (9.5) | 200 (122) | 350 (147) |
| Mythology | 8 (1.4) | 200 (93) | 300 (39) |
| Compare (2026-12-26, before a choice) | 10 (4.0) | 120 (101) | none |
| Quiz (2026-12-28, 57 questions, before an answer) | 20 (13.1) | 120 (101) | none |
| Start page of the quizzes (2026-12-28) | 5 (1.9) | 120 (65) | 300 (115) |
| Family tree (2026-12-26, 56 gods) | 24 (8.3) | 200 (101) | none |
| List of all gods | 14 (2.1) | 200 (93) | 300 (34) |
| Glossary | 60 (5.1) | 200 (129) | none |
| Sources | 10 (5.4) | 120 (99) | none |
| Search | 5 (1.8) | 120 (64) | none |
| Start, "coming soon", "not found", bare address | 8 (1.6) | 120 (64) | none |
| Plain page | 8 (3.3) | 120 (92) | none |

On every page: styles 10 (8.5), scripts 12 (10.6). The index of the search: 240 (177, the Polish one, 2026-12-28), loaded when a reader first searches. Any one file of an image: 800 (302); an icon: 10 (1.7).

- **The room** was planned for 42 gods, with about 150 entries in the glossary; the numbers were estimates from the first three pages. For 100 gods one limit was raised: the index of the search, from 160 to 240 kB (the owner, 2026-12-28). It holds the whole text of every page, and the other way was to leave text out of the search.
- **What a limit catches:** an artwork served as it is stored, a list whose pictures all load at once, a page that needs the large font files again, a script or a style nobody meant to add.
- **What a script loads later is not counted.** On a quiz that is the picture of the open question: one file of 5 to 122 kB, half of them under 20 kB.
- **What it does not know is an error:** a page that the content does not have, and any other way to load a file than those the site uses (`<source>`, `modulepreload`, `url()` outside `@font-face` and so on). Who needs one teaches the check to count it.
- **Fonts are counted from the letters on the page**, a little too high: the check does not know which of them stand in a heading.
- **A page over its limit** is made smaller. A limit is raised only with a reason, here and in `LIMITS` of `tools/check/page-size.ts` together.

## 7. The owner's decisions

- [x] **Which design:** B, "Gallery" (gate G3, 2026-12-24).
- [x] The three accent colours (2026-12-24).
- [x] **The family trees:** design A, "Branches" (task P2.2, 2026-12-26).
- [x] **Compare:** the design as shown in pictures (task P2.3, 2026-12-26).
- [x] **The quizzes:** design A, one question at a time (task P3.5, 2026-12-28).
- [x] The artwork of Zeus: the silver coin of the Cleveland Museum of Art (task 3.4, 2026-12-24). A page without an artwork still shows the grey field, in the draft only.
- [ ] The two draft-only texts of the placeholder (`draft.placeholder`, `draft.placeholderCaption` in `src/i18n/`).

Assumed by Claude: the artwork comes before the summary; a version without a title gets no heading.
