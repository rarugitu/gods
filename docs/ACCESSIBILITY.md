# Accessibility review

WCAG 2.2, levels A and AA, all 55 success criteria. Reviewed on 2026-12-24 (task 4.8). The page types built since then, the family trees, Compare, the quizzes and the pages of groups, were reviewed in the same way on 2026-12-28. Where a row names them, or says "the new pages", it speaks of that second review.

**Who tested, and with what.** An AI agent, both times, in Chromium on Linux, with the keyboard, scripts that measure the page, screenshots and the accessibility tree of the browser. **Nobody has used the site with a real screen reader, in Safari or Firefox, or on a real phone, and no person with a disability has tested it.** "Passes" below means: this review found no fault.

**What was tested.** The draft build of the repository's own pages and the public "coming soon" build, in English and Polish: start page; list of the gods whole, filtered and with nothing that fits; the page of each mythology; a god page in each accent colour (Zeus, Jupiter, Odin); glossary; Sources; About; privacy note; search empty, with results, with none and with its index out of reach; "not found"; the "coming soon" page; the bare address.

**The new pages, on 2026-12-28.** The draft build, in English and Polish:

- the four family trees: Greek, Roman, Norse and Egyptian, the last with a circle that is cut; all have other versions;
- Compare with nobody chosen, with two gods (Zeus, Jupiter), with three (the Greek and the Roman Apollo, Hel), with a page that does not load, and without scripts;
- the start page of the quizzes; the Greek quiz before an answer, after a right one, after a wrong one, its result, and without scripts. axe also ran on the first four of these states in the other four quizzes, for their colours;
- the pages of three groups: the Muses, Aegir and Ran, Lares and Penates.

**Every page, for the audit before the release (task 6.1).** On 2026-12-25 every rule of axe-core ran on all 108 pages of the draft build, at 320 and 1280 px, together with a search for pages that scroll sideways, pictures that do not load or have no alternative, and targets under 24 px outside running text. The search for narrow targets named one note number each on the pages of Janus and Vulcan, which stands between two names on one line and is exempt as a target in a line of text. Nothing else was found.

**How.** The words in the table stand for:

| Word | What was done |
|---|---|
| axe | Every rule of axe-core, best practice included, on every page above at 320, 390 and 1280 px (the other four quizzes at 320 and 1280 px). For the new pages the rules of level AAA and the experimental ones ran too; what they named is in "Open" or in the rows. The five rules axe has retired were left out |
| tree | The accessibility tree of every page, read for names, roles, states, languages, headings and order |
| keys | Every page walked through with the Tab key alone; at each stop the ring, its place and what covers it |
| zoom | 320 by 256 px, which is 1280 by 1024 px at 400 %; text alone at 200 %; on the first pages also a browser with letters twice the usual size |
| spacing | The four values of 1.4.12 put on the page |
| reach | For every target outside a sentence, the points at which a pointer really hits it. On the new pages the points were tested on the Greek and the Egyptian tree, on Compare empty and with two gods, on the start page of the quizzes and on a question; elsewhere the box was measured |
| forced | Forced colours |
| test | A test of the repository keeps it so: `tests/browser/`, `tests/unit/design-values.test.ts` |

## 1. Perceivable

| Criterion | Level | How tested | Result |
|---|---|---|---|
| 1.1.1 Non-text content | A | axe, tree | Passes. An artwork has a written alternative. On a card it is silent, because the name follows it; so it is in a quiz and on the start page of the quizzes. In Compare it keeps its alternative. The lines that show the course of a round and the branches of a tree are silent: words say the same |
| 1.2.1–1.2.3 Audio and video, recorded | A | Looked for in the pages | Does not apply: there is none |
| 1.2.4, 1.2.5 Captions, audio description | AA | The same | Does not apply |
| 1.3.1 Info and relationships | A | axe, tree | Passes. Headings without a gap, lists, landmarks with names, labels tied to their fields. A family tree is lists within lists and stands on the page a second time in words; another version and a cut link are said in words. In Compare every cell says whose it is. See "Open" on lists in Safari |
| 1.3.2 Meaningful sequence | A | tree, keys | Passes. The order in the file is the order on the screen. On a desktop the artwork of a quiz stands beside the question and is read after the answer |
| 1.3.3 Sensory characteristics | A | Interface texts read | Passes. No text points to a place, a shape or a colour alone. The legend of a tree shows the kinds of line; the tree says in words which link is of another version or cut |
| 1.3.4 Orientation | AA | Styles read; widths from 320 to 1280 px | Passes. Nothing is tied to one |
| 1.3.5 Identify input purpose | AA | Forms read | Does not apply: no field asks for data about the reader |
| 1.4.1 Use of colour | A | Screenshots, forced | Passes. Links are underlined, mythologies named in words. In a quiz right and wrong are words, with a tick or a cross; domains in common are bold and named over the row; the lines of a tree differ in shape |
| 1.4.2 Audio control | A | – | Does not apply |
| 1.4.3 Contrast (minimum) | AA | Computed for each accent; axe; test | Passes. The lowest value is 6.0:1, muted text on the Roman wall; section 5 has the table. On the new pages axe found nothing under 4.5:1; white letters on an accent have at least 7.5:1 |
| 1.4.4 Resize text | AA | zoom, test | **Failed, fixed:** at 200 % the button "Clear filters" ran 42 px (Polish 81 px) out of a window of 1280 px; facts, Sources and the "coming soon" heading ran out of a phone; two parts of the footer lay on each other. The new pages pass: nothing runs out, is cut off or lies on other text. See "Open" on the names of gods |
| 1.4.5 Images of text | AA | Images looked at | Passes. The letters on the coin of Zeus are part of the object. A plate from an old book is shown as the whole page, with the caption printed under it; the alternative repeats its words |
| 1.4.10 Reflow | AA | zoom, test | Passes. Nothing scrolls sideways at 320 px. **Fixed beside it:** on a desktop, where a family tree runs from left to right, the deepest names of the Greek and the Egyptian tree had no room: "Iynx" stood one letter to a line, and the Greek page scrolled sideways by 18 to 30 px in windows of 1180 to 1240 px |
| 1.4.11 Non-text contrast | AA | Computed; screenshots | Passes. Borders of fields 3.6:1 on the page; focus ring at least 6.3:1 on the page, and 5.7:1 on a wall, where the quizzes stand. An option of a quiz is a white field on the wall, 1.3:1, and a line for an open question has 1.3:1: neither is needed to know them, for the option has its letter and words, and the place in the round is written over the lines |
| 1.4.12 Text spacing | AA | spacing, test | Passes. Nothing is cut off or covered. On the new pages at 320 and 1280 px, the trees at 19 widths from 320 to 1920 px |
| 1.4.13 Content on hover or focus | AA | Styles and scripts read | Does not apply: nothing appears on hover; on the new pages the pointer was put on the first 25 controls of each. The skip link shows itself only |

## 2. Operable

| Criterion | Level | How tested | Result |
|---|---|---|---|
| 2.1.1 Keyboard | A | keys, test | Passes, filters and search included. Gods were chosen and cleared in Compare, a pair opened, a failed load tried again, and a whole round of a quiz played, with the keys alone |
| 2.1.2 No keyboard trap | A | keys | Passes |
| 2.1.4 Character key shortcuts | A | Scripts read | Does not apply: there are none |
| 2.2.1 Timing adjustable | A | Scripts read | Passes. Nothing runs out. In a quiz a second tap within half a second is ignored; it can be made again |
| 2.2.2 Pause, stop, hide | A | Styles and scripts read | Does not apply: nothing moves by itself |
| 2.3.1 Three flashes | A | The same | Passes. Nothing flashes |
| 2.4.1 Bypass blocks | A | keys, test | Passes. A skip link comes first and moves the focus. The long trees have headings for the tree in words and the sources, but none for the tree itself, which follows the title |
| 2.4.2 Page titled | A | Titles of all pages compared; test | **Weak, changed:** Apollo is on the Greek and on the Roman list, and both pages would have had the title "Apollo – Numina". A title now names the mythology. So do those of the trees and the quizzes; the title of Compare names the gods shown. The title of a quiz stays the same through a round |
| 2.4.3 Focus order | A | keys, test | Passes. In a quiz the focus goes to the verdict, then to the next question, at the end to the score; in Compare to the names after a pair was opened or a failed load came, and to the first field after "Clear the choice" |
| 2.4.4 Link purpose (in context) | A | tree | Passes. A number says "Note 12", its arrow "Back to the text: Note 12"; two entries of one name are told apart by their mythology. **Weak, changed:** over a comparison of the two Apollos stood two links "Apollo", and the mythology in a paragraph of its own; each god is now an item of a list, which holds both. **Known point:** in a family tree a name can lead to the page of the god in one place and to the god's own place in the tree in another; the words beside the second say "in another version" or that the tree is cut, and not where the link leads |
| 2.4.5 Multiple ways | AA | Links followed | Passes. List of the gods, pages of the mythologies, search, footer. Compare and the quizzes are in the menu of every page; a tree is linked from its mythology and from its gods. The "coming soon" site has one page per language |
| 2.4.6 Headings and labels | AA | tree | Passes. Without scripts every button "Show the answer" of a quiz has the same name and stands under its question |
| 2.4.7 Focus visible | AA | keys, forced, test | Passes. A ring of 3 px on everything that takes the focus from the Tab key. The headings that a script gives the focus to, in a quiz and in Compare, have none: they are no controls, and the Tab key does not stop there |
| 2.4.11 Focus not obscured (minimum) | AA | keys, test | Passes: nothing is fixed to the window. **Fixed beside it:** the arrow of a note at the end of a column was cut in two, and the window went to the wrong half. A target now also comes into view with its whole ring. On the new pages this was measured at every stop, at 1280 by 800 and 320 by 256 px |
| 2.5.1 Pointer gestures | A | Scripts read | Does not apply, on the new pages neither |
| 2.5.2 Pointer cancellation | A | Scripts read | Passes. Links and buttons of the browser only. The quiz notes on the way down whether a mouse or a finger is used, and acts on the click |
| 2.5.3 Label in name | A | tree | Passes. The name of an option in a quiz is its letter and its words, after the answer also "Right answer" or "Your answer" |
| 2.5.4 Motion actuation | A | Scripts read | Does not apply |
| 2.5.7 Dragging movements | AA | Scripts read | Does not apply. Nothing in a tree or a quiz is dragged |
| 2.5.8 Target size (minimum) | AA | reach, test | **Failed, fixed:** the box of the god's name covered the link above it, and only 7 to 13 px of 36 could be clicked on a desktop; a number before "(in another version)" lay under these words; arrows cut by a column had 20 px. Every target outside a sentence now has 24 by 24 px. The numbers inside a text fall under the exception for links in a sentence; they have a larger area than their letters show. On the new pages every target outside a sentence has the size |

## 3. Understandable

| Criterion | Level | How tested | Result |
|---|---|---|---|
| 3.1.1 Language of page | A | axe, tree, test | Passes |
| 3.1.2 Language of parts | AA | Every `lang` in the tree compared with the words; test | **Failed, fixed:** titles of books in another language than the page had no mark in the notes: "Dictionary of Greek and Roman Biography and Mythology" on Polish pages, "Eneida" on English ones, "Die jüngere Edda" on both. Greek, Latin and Old Norse forms and English quotes on Polish pages were marked before. **Failed again, fixed on 2026-12-28:** a title with a volume or a translator after it had no mark, on every page that cites it: "The Gods of the Egyptians, t. 1" and "Legends of the Gods (Budge)" on Polish pages, "Die jüngere Edda (Neckel and Niedner)" on both. The title is now marked, and what follows it is not. **Known point:** the credit lines of museums stand in English on Polish pages without a mark. They are mostly names, which the criterion exempts; the few words between them are not |
| 3.2.1 On focus | A | keys | Passes. Nothing happens on focus, on the new pages neither |
| 3.2.2 On input | A | keys, test | Passes. A filter changes the list under it, not the page or the focus. So does a choice in Compare: the comparison and the title of the page change, the focus stays. Where the arrow keys change a closed list, every step does so |
| 3.2.3 Consistent navigation | AA | Order compared on all pages | Passes, the new pages included |
| 3.2.4 Consistent identification | AA | tree | Passes, the new pages included |
| 3.2.6 Consistent help | A | Order compared on all pages | Passes. The link that reports an error is the last thing in the footer of every page. The "coming soon" site has none |
| 3.3.1 Error identification | A | Search without its index | Does not apply: no input can be wrong. A search that cannot run says so in words, and so does a comparison whose pages do not load. A wrong answer in a quiz is no error of input; it is said in words all the same |
| 3.3.2 Labels or instructions | A | axe, tree | Passes. The three lists of Compare have labels, and a line says to choose two or three gods |
| 3.3.3 Error suggestion | AA | – | Does not apply |
| 3.3.4 Error prevention (legal, financial, data) | AA | – | Does not apply |
| 3.3.7 Redundant entry | A | – | Does not apply |
| 3.3.8 Accessible authentication (minimum) | AA | – | Does not apply: nobody signs in |

## 4. Robust

| Criterion | Level | How tested | Result |
|---|---|---|---|
| 4.1.2 Name, role, value | A | axe, tree | Passes. The controls are the browser's own. The options of a quiz are a group with the question as its name; answered, they are said to be unavailable, and keep their place |
| 4.1.3 Status messages | AA | tree before and after | Passes. The count of the filters, the number of results, "nothing found" and "the search cannot run" stand in an element with the role "status". So do the words of Compare: what to choose, that the pages are loading, that they did not come, which gods stand side by side; a second failure is written anew. In a quiz the focus moves to the news instead. Whether a screen reader says them at a good moment was not heard |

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

Level AAA asks for 7:1. Links on a wall do not reach it, on the page of a god and in a quiz alike.

- **Without scripts:** the lists are whole; a sentence stands in the place of the filters and of the search field. Compare says so too and shows the pairs with their sources; a quiz is the list of its questions, each with an answer that opens. A family tree has no script.
- **Reduced motion:** the one movement, the skip link sliding in, is off. The new pages have no other.
- **Forced colours:** everything can be read, the ring and the borders of the fields are there. **Fixed on 2026-12-28:** at the end of a quiz the field that the browser lays behind the large score hid the lower half of the page's heading, and the cross beside a wrong answer was not drawn.
- **Print:** in Chromium the last notes were missing on paper, and a rule could run through a quote. Fixed: six pages were printed on A4 and on Letter, and every note is there. How the new pages print was not looked at in this review; tests of the repository cover it.

## 6. Open

1. **No real screen reader, no other browser, no people.** A pass with VoiceOver in Safari and NVDA in Firefox is the first thing to add.
2. **Lists without bullets** are said to lose the role of a list in Safari with VoiceOver. Not tested.
3. **The name of a god** grows with the window and not only with the letters, so that it stays on one line. At 200 % zoom a long name is less than twice as large. It is very large to begin with (75 px on a phone).
4. **The numbers in a text** reach a little into the lines above and below them. That is allowed; a reader with a tremor may still hit the wrong one of two that stand close.
5. **A word in the text of a page** that names a book in its own language, such as *Gesta Danorum*, has no mark of its language; only the citations have one (3.1.2). It is a name, which the criterion exempts.
6. **Names that look like headings.** An experimental rule of axe asks whether the large names in a family tree and over a comparison should be headings. They are items of lists and the names of cells; as headings, those of a tree would be more than a reader can use.

Closed since the first review: Polish citations say "s." before a page number, and a test keeps it so.
