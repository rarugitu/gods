# Design

Status: draft 0.1, 2026-12-24 (task 3.2). **Two designs are proposed; the owner picks one at gate G3.** Section 8 lists every decision that waits for the owner.

The design follows section 10 of [`PRD.md`](PRD.md): museum-like and light, calm light pages, serif headings, artworks as the centrepiece, one accent colour per pantheon, usable on a phone, WCAG 2.2 AA. Plain CSS, no framework, no scripts.

## 1. The two designs

Both print the same page from the same markup, in the same order of reading. They differ in fonts, sizes and layout only.

### A, "Catalogue"

The page of a printed exhibition catalogue. One old style serif, EB Garamond, sets everything. The name stands centred above the artwork, which has the width of the page to itself; the summary follows with a large initial. Facts are a ruled table with the values run on. The myths are one column, their headings hanging in the left margin.

- **Good at:** long, quiet reading; artworks of any shape, wide paintings included; the Greek, which this font draws beautifully; the smaller download.
- **Weak at:** the first screen of a desktop shows the name and part of the artwork, and the summary only after scrolling. The page is long (7,070 px at a width of 1280 px). The accent colour is a detail, so the three mythologies look much alike.

### B, "Gallery"

A room of a museum. A band in a pale tint of the pantheon's colour is the wall: the name and the summary on the left, the artwork in a white mount on the right, its label below. Under it, facts stand in columns and the myths as panels, two beside each other. Headings and quotes are in a sharp display serif, Noto Serif Display, the text in a plain sans serif, Source Sans 3.

- **Good at:** the first screen of a desktop says who the god is and shows the artwork whole. Facts and myths are quick to scan, and the page is a third shorter (4,720 px). Each mythology has a room of its own colour.
- **Weak at:** the artwork's column is 27 rem wide on a desktop, so a wide painting comes out small. The page is busier. The display serif has very fine strokes, so it is for large sizes only.

On a phone the two are equally long (about 10,450 px, of which about a third is the list of sources), and both open with the name and the artwork.

**Recommendation (Claude): B.** It keeps closer to "artworks as the centrepiece" and "one accent colour per pantheon", and a curious visitor sees at once who the god is.

## 2. Seeing them

| Command | What it does |
|---|---|
| `NUMINA_DESIGN=b npm run dev` | The draft preview in design B; without the variable, design A |
| `npm run build:designs` | The draft build in both, into `dist-design/a/` and `dist-design/b/` |

`NUMINA_DESIGN` is read by the draft build and the preview only (`src/lib/design.ts`). **The public build has no design yet**: it keeps the plain values of `src/styles/tokens.css` and holds no font, so the "coming soon" page looks as it did.

## 3. Where things are

| Path | What it holds |
|---|---|
| `src/styles/tokens.css` | The names of the shared design values, with the plain values of the public page |
| `src/styles/accents.css` | The accent colour of each pantheon, as data |
| `src/styles/global.css`, `content.css` | The structure both designs share, in the cascade layer `base`; `base.css` and `content-base.css` put them there |
| `src/designs/a/`, `src/designs/b/` | A design: its values and its styles (`index.css`), its fonts (`fonts.css`). Not in a layer, so it wins over the shared styles |
| `src/designs/none/` | The public build until the choice |
| `src/fonts/` | The font files, their origin and licences |

## 4. Values

Every colour, size and space is a custom property on `:root`. Styles use the names, not the numbers.

**Colour**

| Name | A | B | Used for |
|---|---|---|---|
| `--color-page` | `#fcfcfb` | `#ffffff` | The page |
| `--color-surface` | `#f0f1ef` | `#f1f2f3` | Notices, the place a link has led to |
| `--color-wall` | – | 17% accent in white | The band behind name and artwork |
| `--color-text` | `#1b1b1a` | `#16181b` | Text |
| `--color-text-muted` | `#55564f` | `#4b5056` | Labels, credits |
| `--color-line` | `#85867f` | `#82878d` | Rules that carry structure |
| `--color-hair` | `#d3d4cf` | `#d2d6da` | Rules that only decorate |

**Accent, one per pantheon.** The same in both designs: `accent-greek` `#1f4b7a` (blue), `accent-roman` `#8a2430` (deep red), `accent-norse` `#245746` (dark green). `content/data/pantheons.yaml` names the colour of each pantheon, and the page carries that name in `data-accent`. A page of no pantheon, or of one whose colour has no value yet, gets a neutral grey. A new colour is one value and one rule in `accents.css`.

**Type**

| Name | A, phone / desktop | B, phone / desktop | Used for |
|---|---|---|---|
| `--text-title` | 79 / 128 px | 75 / 144 px | The god's name. One with a word of more than six letters gets a size that follows the room it has, so that it stays on one line |
| `--text-part` | 32 / 38 px | 36 / 48 px | Myths, Relatives, Sources |
| `--text-story` | 23 px | 24 / 28 px | The title of a myth |
| `--text-lead` | 22 / 25 px | 19 / 21 px | The summary |
| `--text-body` | 19 / 20 px | 17 / 18 px | Text |
| `--text-small` | 16 px | 15 px | Labels, credits |
| Sources | 15 / 16 px | 14 px | The notes |

**Line length:** 37 rem in A, 38 rem in B, about 70 to 80 characters. **Space:** six steps, `--space-1` (4 px) to `--space-6` (64 px).

## 5. The parts of the god page

In the order of reading: pantheon, name and original form; artwork; summary; the quotes of the summary; domains, symbols, other spellings; relatives; myths; other versions; the sections of the pantheon's template (worship, festivals); sources. The numbers of the notes follow this order.

| Part | Component | Rule |
|---|---|---|
| Artwork and label | `Figure.astro` | Title, creator and date, then credit, licence and origin. An AI image says so in bold. No image yet: a grey field marked as a placeholder, in the draft build only |
| Quote | `Quotes.astro`, `Quote.astro` | Set apart by its letters and a rule, never by colour alone, always with its passage. Our own translation is marked |
| Note mark | `NoteMark.astro` | A raised number in the accent colour, read out as "Note 12". It never opens up the lines or starts one |
| Sources | `Notes.astro` | One note per cited statement; the arrow leads back |
| Short lists | `LabelList.astro` | A symbol gets its capital from the page, the file stays as it is |
| Other spellings | `Name.astro` | Names of one language stand together, the language said once |
| Other versions | `GodPage.astro` | A version without a title of its own gets no heading |
| Not known | `Part.astro` | "Not known from the sources." in the place of the part |

The family tree (phase 2), lists, search and the error link (M4) have no place marked on the page. The tree would follow the relatives; the error link would follow the sources.

## 6. Rules

1. **Colour never carries meaning alone.** Links in text are underlined, and the pantheon is named in words.
2. **Contrast:** 4.5:1 for all text, on the page, the surface and the wall, for every accent.
3. **Focus** is a ring of 3 px in the accent colour, on everything that takes it.
4. **Targets** are at least 24 by 24 px, or part of a sentence.
5. **Nothing scrolls sideways** from 320 px up, except a wide table inside its own frame.
6. **Foreign words carry their language** (`lang`), and every letter is drawn by the site's fonts.
7. **Movement:** one, the skip link sliding in, and none when the reader asks for reduced motion.
8. **Print:** no navigation, draft notice or wall; smaller sizes; sources in two columns.
9. **The display serif of B** is for headings and quotes, not below 21 px.
10. **No inline styles, no outside requests.**

## 7. Fonts, weight and checks

Every file is self-hosted under the SIL Open Font License 1.1: see [`src/fonts/README.md`](../src/fonts/README.md). What a first visit to the page of Zeus downloads, without its artwork:

| | A | B |
|---|---|---|
| English | 112 kB of fonts, 12 kB of page and styles | 129 kB, 12 kB |
| Polish | 155 kB, 13 kB | 211 kB, 13 kB |

| Check | Where |
|---|---|
| Every character of the name map, the guide's name tables, the content files and the interface texts, and all of polytonic Greek, Old Norse, macrons and Polish, has a glyph in every family and style | `tests/unit/fonts.test.ts` |
| Contrast of every pair of colours for every accent; every pantheon has an accent | `tests/unit/design-values.test.ts` |
| On the page of Zeus in each design: axe (WCAG 2.2 A and AA) at 390 and 1280 px, no sideways scrolling at 320, 390, 768 and 1280 px, a visible focus on every link, no letter drawn by a font of the system. With other content put into that page: room for the name of each of the 42 gods in both languages, Latin set with its own letters, a tall artwork, a section, words longer than a column | `tests/browser/design/` |

A limit for the size of a page is set in task 4.8.

## 8. Waiting for the owner

- [ ] **Which design: A or B** (gate G3).
- [ ] The three accent colours.
- [ ] The artwork of Zeus (task 3.4). The grey field is a placeholder of 4:5.
- [ ] The two draft-only texts of the placeholder (`draft.placeholder`, `draft.placeholderCaption` in `src/i18n/`).

Assumed by Claude: the artwork comes before the summary; the public page gets the chosen design only after the choice; a version without a title gets no heading.

## 9. After the choice

1. Delete the folder of the other design in `src/designs/`, its fonts in `src/fonts/`, and `src/designs/none/`.
2. Move the values of the chosen design into `src/styles/tokens.css` and its styles into `src/styles/`.
3. Delete `src/lib/design.ts`, its use in `astro.config.ts`, `Base.astro` and `playwright.config.ts`, the script `build:designs` and the step `designs`; the browser tests then open one draft build of the repository's pages (`npm run build:draft` as a step of its own in `tools/check.ts`). `tests/unit/fonts.test.ts`, `tests/unit/design-values.test.ts` and `tests/browser/design/god-page.spec.ts` read the design's files by its letter: point them at the new places, and drop the tests of `NUMINA_DESIGN`.
4. The public build then holds fonts. `tools/check/built-site.ts` allows stylesheets only (`BUILT_ASSET`), so it must learn that `_astro/*.woff2` files are expected.
5. Update this document and `DEPENDENCIES.md`.
