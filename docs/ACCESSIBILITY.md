# Accessibility review

WCAG 2.2, levels A and AA, all 55 success criteria. Reviewed on 2026-12-24 (task 4.8).

**Who tested, and with what.** An AI agent, in Chromium on Linux, with the keyboard, scripts that measure the page, screenshots and the accessibility tree of the browser. **Nobody has used the site with a real screen reader, in Safari or Firefox, or on a real phone, and no person with a disability has tested it.** "Passes" below means: this review found no fault.

**What was tested.** The draft build of the repository's own pages and the public "coming soon" build, in English and Polish: start page; list of the gods whole, filtered and with nothing that fits; the page of each mythology; a god page in each accent colour (Zeus, Jupiter, Odin); glossary; Sources; About; privacy note; search empty, with results, with none and with its index out of reach; "not found"; the "coming soon" page; the bare address.

**Every page, for the audit before the release (task 6.1).** On 2026-12-25 every rule of axe-core ran on all 108 pages of the draft build, at 320 and 1280 px, together with a search for pages that scroll sideways, pictures that do not load or have no alternative, and targets under 24 px outside running text. The search for narrow targets named one note number each on the pages of Janus and Vulcan, which stands between two names on one line and is exempt as a target in a line of text. Nothing else was found.

**How.** The words in the table stand for:

| Word | What was done |
|---|---|
| axe | Every rule of axe-core, best practice included, on every page above at 320, 390 and 1280 px |
| tree | The accessibility tree of every page, read for names, roles, states, languages, headings and order |
| keys | Every page walked through with the Tab key alone; at each stop the ring, its place and what covers it |
| zoom | 320 by 256 px, which is 1280 by 1024 px at 400 %; text alone at 200 %; a browser with letters twice the usual size |
| spacing | The four values of 1.4.12 put on the page |
| reach | For every target outside a sentence, the points at which a pointer really hits it |
| forced | Forced colours |
| test | A test of the repository keeps it so: `tests/browser/`, `tests/unit/design-values.test.ts` |

## 1. Perceivable

| Criterion | Level | How tested | Result |
|---|---|---|---|
| 1.1.1 Non-text content | A | axe, tree | Passes. An artwork has a written alternative. On a card it is silent, because the name follows it |
| 1.2.1–1.2.3 Audio and video, recorded | A | Looked for in the pages | Does not apply: there is none |
| 1.2.4, 1.2.5 Captions, audio description | AA | The same | Does not apply |
| 1.3.1 Info and relationships | A | axe, tree | Passes. Headings without a gap, lists, landmarks with names, labels tied to their fields. See "Open" on lists in Safari |
| 1.3.2 Meaningful sequence | A | tree, keys | Passes. The order in the file is the order on the screen |
| 1.3.3 Sensory characteristics | A | Interface texts read | Passes. No text points to a place, a shape or a colour |
| 1.3.4 Orientation | AA | Styles read; widths from 320 to 1280 px | Passes. Nothing is tied to one |
| 1.3.5 Identify input purpose | AA | Forms read | Does not apply: no field asks for data about the reader |
| 1.4.1 Use of colour | A | Screenshots, forced | Passes. Links are underlined, mythologies named in words |
| 1.4.2 Audio control | A | – | Does not apply |
| 1.4.3 Contrast (minimum) | AA | Computed for each accent; axe; test | Passes. The lowest value is 6.0:1, muted text on the Roman wall; section 5 has the table |
| 1.4.4 Resize text | AA | zoom, test | **Failed, fixed:** at 200 % the button "Clear filters" ran 42 px (Polish 81 px) out of a window of 1280 px; facts, Sources and the "coming soon" heading ran out of a phone; two parts of the footer lay on each other. See "Open" on the names of gods |
| 1.4.5 Images of text | AA | Images looked at | Passes. The letters on the coin of Zeus are part of the object. A plate from an old book is shown as the whole page, with the caption printed under it; the alternative repeats its words |
| 1.4.10 Reflow | AA | zoom, test | Passes. Nothing scrolls sideways at 320 px |
| 1.4.11 Non-text contrast | AA | Computed; screenshots | Passes. Borders of fields 3.6:1 on the page; focus ring at least 6.3:1 |
| 1.4.12 Text spacing | AA | spacing, test | Passes. Nothing is cut off or covered |
| 1.4.13 Content on hover or focus | AA | Styles and scripts read | Does not apply: nothing appears on hover. The skip link shows itself only |

## 2. Operable

| Criterion | Level | How tested | Result |
|---|---|---|---|
| 2.1.1 Keyboard | A | keys, test | Passes, filters and search included |
| 2.1.2 No keyboard trap | A | keys | Passes |
| 2.1.4 Character key shortcuts | A | Scripts read | Does not apply: there are none |
| 2.2.1 Timing adjustable | A | Scripts read | Passes. Nothing runs out |
| 2.2.2 Pause, stop, hide | A | Styles and scripts read | Does not apply: nothing moves by itself |
| 2.3.1 Three flashes | A | The same | Passes. Nothing flashes |
| 2.4.1 Bypass blocks | A | keys, test | Passes. A skip link comes first and moves the focus |
| 2.4.2 Page titled | A | Titles of all pages compared; test | **Weak, changed:** Apollo is on the Greek and on the Roman list, and both pages would have had the title "Apollo – Numina". A title now names the mythology |
| 2.4.3 Focus order | A | keys | Passes |
| 2.4.4 Link purpose (in context) | A | tree | Passes. A number says "Note 12", its arrow "Back to the text: Note 12"; two entries of one name are told apart by their mythology |
| 2.4.5 Multiple ways | AA | Links followed | Passes. List of the gods, pages of the mythologies, search, footer. The "coming soon" site has one page per language |
| 2.4.6 Headings and labels | AA | tree | Passes |
| 2.4.7 Focus visible | AA | keys, forced, test | Passes. A ring of 3 px on everything that takes the focus |
| 2.4.11 Focus not obscured (minimum) | AA | keys, test | Passes: nothing is fixed to the window. **Fixed beside it:** the arrow of a note at the end of a column was cut in two, and the window went to the wrong half. A target now also comes into view with its whole ring |
| 2.5.1 Pointer gestures | A | Scripts read | Does not apply |
| 2.5.2 Pointer cancellation | A | Scripts read | Passes. Links and buttons of the browser only |
| 2.5.3 Label in name | A | tree | Passes |
| 2.5.4 Motion actuation | A | Scripts read | Does not apply |
| 2.5.7 Dragging movements | AA | Scripts read | Does not apply |
| 2.5.8 Target size (minimum) | AA | reach, test | **Failed, fixed:** the box of the god's name covered the link above it, and only 7 to 13 px of 36 could be clicked on a desktop; a number before "(in another version)" lay under these words; arrows cut by a column had 20 px. Every target outside a sentence now has 24 by 24 px. The numbers inside a text fall under the exception for links in a sentence; they have a larger area than their letters show |

## 3. Understandable

| Criterion | Level | How tested | Result |
|---|---|---|---|
| 3.1.1 Language of page | A | axe, tree, test | Passes |
| 3.1.2 Language of parts | AA | Every `lang` in the tree compared with the words; test | **Failed, fixed:** titles of books in another language than the page had no mark in the notes: "Dictionary of Greek and Roman Biography and Mythology" on Polish pages, "Eneida" on English ones, "Die jüngere Edda" on both. Greek, Latin and Old Norse forms and English quotes on Polish pages were marked before. **Known point:** the credit lines of museums stand in English on Polish pages without a mark. They are mostly names, which the criterion exempts; the few words between them are not |
| 3.2.1 On focus | A | keys | Passes. Nothing happens on focus |
| 3.2.2 On input | A | keys, test | Passes. A filter changes the list under it, not the page or the focus |
| 3.2.3 Consistent navigation | AA | Order compared on all pages | Passes |
| 3.2.4 Consistent identification | AA | tree | Passes |
| 3.2.6 Consistent help | A | Order compared on all pages | Passes. The link that reports an error is the last thing in the footer of every page. The "coming soon" site has none |
| 3.3.1 Error identification | A | Search without its index | Does not apply: no input can be wrong. A search that cannot run says so in words |
| 3.3.2 Labels or instructions | A | axe, tree | Passes |
| 3.3.3 Error suggestion | AA | – | Does not apply |
| 3.3.4 Error prevention (legal, financial, data) | AA | – | Does not apply |
| 3.3.7 Redundant entry | A | – | Does not apply |
| 3.3.8 Accessible authentication (minimum) | AA | – | Does not apply: nobody signs in |

## 4. Robust

| Criterion | Level | How tested | Result |
|---|---|---|---|
| 4.1.2 Name, role, value | A | axe, tree | Passes. The controls are the browser's own |
| 4.1.3 Status messages | AA | tree before and after | Passes. The count of the filters, the number of results, "nothing found" and "the search cannot run" stand in an element with the role "status". Whether a screen reader says them at a good moment was not heard |

WCAG 2.2 has withdrawn 4.1.1 (Parsing).

## 5. Beyond the criteria

**Contrast of the accents.** Text needs 4.5:1, a line or a ring 3:1.

| Accent | On the page | On the surface | On its wall |
|---|---|---|---|
| Greek `#1f4b7a` | 8.9 | 8.0 | 6.7 |
| Roman `#8a2430` | 8.8 | 7.9 | 6.6 |
| Norse `#245746` | 8.3 | 7.4 | 6.3 |
| Egyptian `#7a4a12` | 7.5 | 6.7 | 5.7 |
| None `#45484d` | 9.2 | 8.2 | 6.9 |

- **Without scripts:** the lists are whole; a sentence stands in the place of the filters and of the search field.
- **Reduced motion:** the one movement, the skip link sliding in, is off.
- **Forced colours:** everything can be read, the ring and the borders of the fields are there.
- **Print:** in Chromium the last notes were missing on paper, and a rule could run through a quote. Fixed: six pages were printed on A4 and on Letter, and every note is there.

## 6. Open

1. **No real screen reader, no other browser, no people.** A pass with VoiceOver in Safari and NVDA in Firefox is the first thing to add.
2. **Lists without bullets** are said to lose the role of a list in Safari with VoiceOver. Not tested.
3. **The name of a god** grows with the window and not only with the letters, so that it stays on one line. At 200 % zoom a long name is less than twice as large. It is very large to begin with (75 px on a phone).
4. **The numbers in a text** reach a little into the lines above and below them. That is allowed; a reader with a tremor may still hit the wrong one of two that stand close.
5. **Polish citations with page numbers** say "p." where a Polish reader expects "s.". The words come from the citations, not from the design.
