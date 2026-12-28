# Name map

How each of the 100 gods and groups of the site is named in each source: the 56 of phases 1 and 1b, and the 44 of phase 3, whose pages are still to be written. The Harvester uses it to collect every passage about a god: it searches a source for the forms that the map lists for the god, and reads what it finds.

The map records what a book prints, not what a god is usually called. Dmochowski's *Iliada* calls Zeus "Jowisz" on every page; Siemieński's *Odyseja* calls him "Zews" and "Kronion". A form is in the map for a source only when it was found in the stored text of that source and read in context.

- Data: `sources/names/gods.json` (the gods and groups) and one file per source, `sources/names/<source-id>.json`.
- Code: `tools/lib/names.ts` (reading, checking, searching), `tools/lib/names-match.ts` (the matcher), `tools/lib/names-check.ts` (statistics, verification, helpers for filling the map).
- Commands: `tools/sources/find.ts` and `tools/sources/names.ts`.
- Tests: `tests/unit/names.test.ts`, `tests/unit/names-match.test.ts`, fixtures in `tests/unit/fixtures/names/`.

## State today

State on 2026-12-28. The 44 gods and groups of phase 3 were added to every map on that day. A group has one entry, which lists the name of the group and the names of the members who have no entry of their own; the entry's note says which members are left out. Each new entry carries its verification in the map file itself, as the others do; the tables at the end of this file are of the first filling and were not extended.

State on 2026-12-25. All 34 sources that have stored text of their own are filled, one map file each: `hesiod`, `iliad`, `iliada`, `odyssey`, `odyseja`, `homeric-hymns`, `apollodorus`, `aeneid`, `eneida`, `fasti`, `metamorphoses`, `przemiany`, `livy`, `poetic-edda`, `prose-edda`, `saxo`, `heimskringla`, `smith`, `bulfinch`, `hyginus`, `juengere-edda`, and for the Egyptian gods `book-of-the-dead`, `book-of-the-dead-renouf`, `legends-of-the-gods`, `egipt-starozytny`, `isis-and-osiris`, `golden-ass`, `herodotus`, `herodot`, `diodorus`, `gods-of-the-egyptians`, `breasted`, `mueller`, `swiecicki`. `node tools/sources/names.ts verify` passes for the whole map, without `--filled`; it prints warnings where a sample was not confirmed in full or a known passage is found only by hits that need reading. (One more map, `plutarch`, was removed when the owner took the source off the list on 2026-12-24.)

Three sources have no map: `edda-lelewel` (the scans have no recognised text), `edition-notes` and `originals` (they are parts of the volumes of other sources: the notes and the facing original pages). The notes are searched all the same, as the `notes` pages of each source's own map; the original pages are not.

Every map file carries its own verification (known passages, samples, probes), and `names.ts report <source>` prints it as a table. The last section of this file holds the written record of the five sources that were filled first.

## Finding the passages of a god

```
node tools/sources/find.ts greek/zeus
node tools/sources/find.ts greek/zeus --source iliada --content text
node tools/sources/find.ts greek/hermes --source iliada --volume iliada-2 --page 341
node tools/sources/find.ts roman/minerva --source eneida --only check --context 3
node tools/sources/find.ts greek/athena --source odyseja --count
node tools/sources/find.ts greek/hestia --source przemiany --json
```

The god is `<pantheon>/<id>`, as in `gods.json`. Without `--source` every filled source is searched, in the order of the ranked list. Hits come in book order: volume, scan page, line.

| Option | Meaning |
|---|---|
| `--source ID` | Search this source only. May be repeated. Only the map files of the sources named are read, so a faulty map file of another source does not stop the search. |
| `--volume ID` | Search this volume only. May be repeated. |
| `--page N` | Search one scan page (with one `--volume`). |
| `--content text` or `notes` | Only the work itself, or only what stands around it (prefaces, essays, translator's notes, indexes). |
| `--only sure` or `check` | Only the hits that need no reading, or only those that do. |
| `--context N` | Lines printed before and after the line of a hit (default 1). |
| `--exact` | Switch off the tolerant search for recognition errors, for every form. (One form is switched off in the map, with `"tolerant": false`.) |
| `--lang TAGS` or `all` | Search pages with these language tags. Default: the languages of the map file, plus pages tagged `mixed` and `und`. |
| `--count` | Print the numbers only. |
| `--json` | Print the hits as JSON. |

The output has two parts: "Hits", and "To read", the hits that carry a flag that asks for a look at the context. A hit gives the volume, the scan page with the printed page number, the line, the words as they stand in the stored text, and the recorded form when it differs (`Jo¬ wisz = Jowisz`).

Flags of a hit:

| Flag | Meaning | Needs reading |
|---|---|---|
| `ambiguous` | The form also names someone or something else in this source (the note says what). | yes |
| `unsure` | It is not certain that the form names this god. | yes |
| `ocr-fuzzy` | Found by the tolerant search: the stored word differs from the form by letters that recognition confuses. | yes |
| `line-break` | The hit stands next to a line-end hyphen that joins it to more letters, and the joined word is not a recorded form. | yes |
| `broken-word` | A stray sign (`!`, `1`, <code>&#124;</code>) joins the hit to more letters, or an apostrophe does and what follows is not a genitive *s*: `APOLLO'NIUS`, the headword of another entry of a dictionary, is not Apollo; `Thor's` is Thor. | yes |
| `ocr` | A recognition error that the map lists, read in context when it was recorded. | no |
| `shared` | The form is listed under another god of the same source (see "One name for two gods"). | no |

From code:

```ts
import { findGod, formsFor, godsOnPage, isDoubtful } from "../lib/names.ts";

const hits = findGod("greek/zeus", { sources: ["iliada"] }); // NameHit[], in book order
const text = hits.filter((h) => h.content === "text" && !isDoubtful(h));
const forms = formsFor("greek/zeus", "iliada"); // what the map lists
const page = godsOnPage("iliada-1", 43); // every god named on one scan page
```

`findGod` with `sources`, and the functions that take one source (`formsFor`, `findInSource`, `stats`), read and check only the map files of those sources. Without `sources`, `findGod` reads every map file, and a faulty file of any source stops it with a `NamesError`.

A `NameHit` holds `god`, `listedUnder`, `alsoFor`, `source`, `volume`, `content`, `page` (scan page), `printed`, `lang`, `line`, `column`, `offset`, `matched`, `form`, `recorded`, `kind`, `flags`, `lineStart`, `note` and `context`.

## How matching works

1. **Whole words.** A page is cut into words (runs of letters). The form `Mars` matches the word "Mars" and nothing longer: not "Marsa", not "Marsyasz". Inflected forms are listed one by one, or as a stem with endings. A form may ask for a prefix match with `"match": "prefix"`; no form in the map does today.
2. **Case.** By default the form matches as written and in capitals (`Jowisz`, `JOWISZ`). `"case": "initial"` also accepts the other case of the first letter (`sowiooka`, `Sowiooka`); `"case": "any"` ignores case. A word that begins a line of verse always has a capital, so a by-name that is otherwise written small needs `initial`.
3. **Phrases.** A form of several words (`oyciec bogów`) matches when the words follow each other with only spaces, a line break, one hyphen or one apostrophe between them. Forms are written with letters and single spaces; a straight apostrophe may stand in place of a space (`Laufey's son` is the three words Laufey, s, son, and matches "Laufey’s son" with any shape of apostrophe).
4. **Words cut at the end of a line.** A name cut by `¬` or `-` at the end of a line (`Jo¬` / `wisz`) is read as one word. When the joined word is a form, that is the hit. When only one half is a form (`Mars¬` / `yasz`), the half is a hit with the flag `line-break`.
5. **The longest form wins.** Where a phrase and a word inside it are both forms of one god (`Saturna synu` and `Saturna`), only the phrase is a hit.
6. **Recognition errors, tolerant search.** Where a word is not a form as it stands, it is tried again "folded": diacritics dropped, `ł` as `l`, the upright strokes `I J i j l ! 1 |` as one letter, `f` as `s` (a long s is often read as f), `0` as `o`. So "łowisz", "Iowisz", "Jowifz" and "Wułkana" are found. A word cut in two on one line by a space or an apostrophe ("Mi nerwy", "Jow'iszu") is joined when the whole has five letters or more. All these hits carry `ocr-fuzzy`. A form whose folded shape is a common word of the book can opt out with `"tolerant": false`: "Jove" folds to the same letters as "love", so the tolerant search reads every "love" as the god. Such a form is found only as written (also in capitals, and across a line-end hyphen).
7. **Recognition errors, listed.** An error that folding cannot reach ("Mincrwy", "Wenety" for Wenery, "Zcws") is listed in the map under `ocr`, with the form it stands for. Such a hit is counted as sure: someone read it in context.
8. **Languages.** Only pages in the languages of the map file are searched, plus pages tagged `mixed` or `und` (unless the map file says `"taggedOnly": true`). The Latin pages that face the Polish ones in *Przemiany* are left out. `--lang all` searches everything, but the map has no forms for the other language.

## The map files

`gods.json` lists the pantheons and their gods. `covers` is the word used in the "Covers" column of `docs/SOURCES.md`; a source covers the gods of the pantheons named there ("all" means every pantheon).

```json
{ "format": 1, "pantheons": [{ "id": "greek", "covers": "Greek", "gods": ["zeus", "hera", "…"] }] }
```

A source file:

```json
{
  "format": 1,
  "source": "iliada",
  "languages": ["pl"],
  "note": "What a reader must know about the names in this source.",
  "volumes": [
    { "id": "iliada-1", "content": "notes", "pages": [0, 22], "note": "Title pages and preface." },
    { "id": "iliada-1", "content": "text", "pages": [23, 355] },
    { "id": "iliada-3", "content": "notes" }
  ],
  "gods": {
    "greek/zeus": {
      "forms": [
        { "stem": "Jowisz", "endings": ["", "a", "owi", "em", "u"] },
        { "form": "Saturnid", "kind": "epithet", "note": "Son of Saturn." },
        { "form": "Jupiter", "flags": ["ambiguous"], "note": "Only in Latin quotations in volume 3." }
      ],
      "ocr": { "Jbwisza": "Jowisza" },
      "known": [{ "volume": "iliada-1", "page": 43, "how": "How this place was found without the name search." }],
      "sample": { "seed": 7, "drawn": 5, "confirmed": 5 }
    },
    "greek/hestia": {
      "absent": true,
      "searched": ["West", "Vest", "Hest"],
      "otherWords": [{ "word": "Westy", "note": "In the index: the mother of Saturn." }],
      "note": "How it was established that the god is not named."
    }
  },
  "probes": [{ "volume": "iliada-1", "page": 43, "result": "What a full reading of the page showed." }]
}
```

- `languages`: the language tags of the pages to search. Pages tagged `mixed` or `und` are searched too, unless the file says `"taggedOnly": true`.
- `volumes`: every stored volume of the source, with what its pages are: `text` (the work) or `notes` (everything around it). `pages` is a range of scan pages, first and last; without it the entry holds the whole volume. The ranges of one volume must not overlap; pages outside all ranges are not searched.
- Every god that the source covers has an entry, in exactly one of four states:
  - `forms`: the forms, each `form` (one word or phrase) or `stem` with `endings`. `kind` is `name` (default) or `epithet` (a by-name or a describing phrase; needs a `note`). `flags`: `ambiguous` and `unsure` need a `note`; `ocr` marks a form that exists only as a recognition error. `"tolerant": false` takes the form, and the recognition errors listed for it under `ocr`, out of the tolerant search (rule 6 of "How matching works"); on a stem it holds for every ending. Set it only after the tolerant hits of the form were read and none was the god, and say so in a note. `stats --forms` and `report` mark such a form "as written only".
  - `absent: true`: the god is not named. `searched` lists the word beginnings that were tried; `verify` searches them again, tolerant, and fails if a word turns up that `otherWords` does not explain.
  - `see`: the forms are listed under another god of the same file.
  - `todo: true`: not filled yet. `verify` reports it as an error.
- `ocr`: recognition errors as stored, each with the recorded form it stands for.
- `known`, `sample`, `probes`: the record of the verification (see below).
- The same form under two gods of one file is an error unless both entries flag it `ambiguous`.

### One name for two gods

*Przemiany* covers Roman and Greek gods, and the book prints one name for both: "Jowisz" is Jupiter and Zeus. The forms are listed once, under the Roman god, and the Greek god points there:

```json
"greek/zeus": { "see": "roman/jupiter" }
```

`find greek/zeus --source przemiany` returns the hits of `roman/jupiter`, each with the flag `shared` and `listedUnder: "roman/jupiter"`. A god with no counterpart in the other pantheon has forms of its own: in *Przemiany*, `greek/dionysus` (Bachus) and `greek/hades` (Pluton).

A source that covers only Greek gods but prints Roman names (*Iliada*) simply lists the Roman forms under the Greek gods.

## Commands for filling and checking the map

```
node tools/sources/names.ts verify [--filled]
node tools/sources/names.ts coverage
node tools/sources/names.ts stats iliada --forms
node tools/sources/names.ts init <source> --lang pl
node tools/sources/names.ts candidates <source> [--min N] [--unmapped] [--grep REGEX] [--any-case] [--lang TAG]
node tools/sources/names.ts grep <source> '<REGEX>' [--ignore-case] [--joined] [--context N] [--limit N] [--lang TAG]
node tools/sources/names.ts near <source>
node tools/sources/names.ts page <volume> <scan-page>
node tools/sources/names.ts sample <god> <source> [--seed N] [--n N] [--doubtful]
node tools/sources/names.ts report <source>
```

- `verify` checks the whole map and ends with exit code 1 on an error or when a source with stored volumes has no map file (listed as "to do"; `verify --filled` ignores these and checks only the sources that have a map): the files are well formed; every stored volume of a source is listed; **every recorded form occurs at least once** in the stored text (zero hits is an error); an absent god is still absent; every known passage is still found; every god of a covering source is filled. Gods of sources whose volumes are not stored are listed as `not-in-library`, not as errors. It warns where no verification is recorded, where a sample was not confirmed in full, and where a sample with `seed: 0` ("all hits were read") records a number that the search no longer gives. The map has no field for which hits such a sample covers, so `drawn` passes when it equals the number of all hits of the god, of the sure hits, of the hits to read, or of the hits of one recorded form; any other number is reported with the counts of today.
- `stats` counts hits per god, and per form with `--forms`.
- `candidates` lists the capitalised words of a source, grouped by their beginnings, with counts (all, and not at the start of a line). This is how forms are found without guessing.
- `grep` prints lines that match a regular expression, to read a candidate in context. `--ignore-case` (`-i`) takes capitals and small letters as the same. `--joined` searches each page as one line, the way the matcher reads line ends: a word cut by a line-end hyphen is whole ("Jo-" / "ve" is found by `Jove`, "War-" / "god" by `Wargod`), and a phrase may run over a line break (`father of gods`). It prints each place once, with every line it runs over; `^` and `$` then mean the start and the end of the page.
- `near` lists stored words one letter away from a recorded form: recognition errors that the tolerant search cannot see.
- `page` prints one scan page with every hit marked, `⟦Jowisz→greek/zeus⟧`. For the recall probe.
- `sample` draws hits with a seeded random choice, for reading.
- `report` prints the table of the verification record.

`verify`, `coverage` and `stats` without a source read every map file; one faulty file stops them, and `verify` lists every fault of every file. The commands that name a source or a volume (`stats <source>`, `report`, `candidates`, `grep`, `near`, `sample`, `page`, `init`, and `find.ts --source`) read `gods.json` and only the map files they need: `page` those of the sources whose volume it is, `init` none. So a map that is half written stops the work on its own source only.

## Adding a source or a volume

When a new volume is in the library, `verify` fails until the map lists it. Work in this order.

1. **Skeleton.** `names.ts init <source> --lang <tag>` writes `sources/names/<source>.json` with every covered god as `todo`. For a new volume of a filled source, add the volume to `volumes` by hand.
2. **Look at the volume.** Find where the work starts and ends, and what stands around it: preface, arguments, notes, index, glossary. Give the ranges in `volumes` with `content`. An index of names, a list of contents or prose arguments are worth finding now: they are the independent pointers for step 6.
3. **Collect candidates.** `names.ts candidates <source> --grep '^(Zeu|Jov|Jup|…)'` for the names you expect, and once without `--grep`, reading the top of the list for names you did not expect. General knowledge tells you what to search for; only what the text prints goes into the map.
4. **Read before recording.** For every form: `names.ts grep <source> '\bForm\b'` and read the lines. Record the form with the right `kind`. If it also names someone else (Pallas the man in the *Eneida*, "Ateny" the city, "Hades" the realm), flag it `ambiguous` and say so in the note. Leave out a word that never names the god here, and say so in a note of a neighbouring form if a later reader could wonder.
5. **By-names.** Search for the by-names the tradition suggests (`--any-case` helps: many are written small), and for phrases such as "father of the gods". Add those that stand in for the name. Do not add generic words ("the god", "the goddess", "father").
6. **Verify each god.** Preferred: two or three **known passages**, found *without* the name search, through the index, the list of contents, an argument, or other words of a famous episode. Look the place up, check with `names.ts page` that the god is marked there, and record it under `known` with how it was found. Where the book offers no pointer: `names.ts sample <god> <source> --seed 7 --n 5`, read each hit, record `sample`. When a god has only a handful of hits, read them all, record the sample with `"seed": 0` and the number read as `drawn`, and say in the sample's note which hits were read; `verify` compares that number with the search.
7. **Recall probe.** Read two or three full pages where gods are prominent with `names.ts page`. Every mention must carry a mark. Add what was missed, and record the page and the result under `probes`.
8. **Recognition errors.** `names.ts near <source>`; read the plausible ones with `grep`; add them to `ocr`. Read the `ocr-fuzzy` hits of each god once (`find … --only check`): a false one usually means a form is too short for the tolerant search and should be flagged. Where the tolerant search reads a form into a common word everywhere ("Jove" and "love"), give the form `"tolerant": false` instead.
9. **Absent gods.** Search the word beginnings in every spelling you can think of. If nothing names the god, record `absent` with `searched`, and explain other words that begin so under `otherWords`.
10. `names.ts verify`, then `names.ts report <source>` and put the table into the record below.

### Volumes from the Internet Archive

- **Loeb volumes with facing pages.** The library tags each page with its language (`en`, `grc`, `la`, `mixed`). Set `"languages": ["en"]` in the map file: only the translation is searched. The Greek and Latin pages belong to the source `originals`; map them there, with Greek or Latin forms, only when that source is taken up. Running heads and notes on an English page may still hold a Greek word; those pages are usually tagged `mixed` and are searched.
- **Roman names for Greek gods.** Older English editions print Jove, Jupiter, Juno, Minerva, Neptune, Mars, Venus, Vulcan, Mercury, Diana, Ceres, Bacchus, Pluto for the Greek gods. Check with `candidates` which set a translator uses; some use both. A first look at the stored text (a plain count, no map yet): the English pages of `iliad-1` and `hesiod-hymns` print "Zeus" and never "Jove"; the English pages of `metamorphoses-1` print "Jove" (57 pages) and "Jupiter" (8 pages) and never "Zeus". Record under the Greek god whatever the book prints, as in the *Iliada*. "Jove" needs `"tolerant": false`: the tolerant search takes I, J and l for one letter and so reads every "love" as "Jove": 75 false hits in the *Aeneid*, 255 in the *Metamorphoses*, 44 in the *Fasti*, 100 in Bulfinch. The maps of those four sources set the switch. (In the *Fasti* it also drops one tolerant hit that is not "love": the manuscript reading "iove" in the critical note on line 478, `fasti-1` scan p. 369.) The maps of `apollodorus` and `smith` were filled before the switch existed and leave the bare "Jove" out for this reason ("The mighty Jove" once in the appendix of Apollodorus; in Smith only the phrases "infant Jove" and "thunderbolts of Jove" are listed): add it there, with the switch, when those maps are next edited and its hits have been read.
- **Pages tagged `und`.** In `hesiod-hymns` the Greek pages were recognised as noise in Latin letters and carry the tag `und` (about 300 pages), not `grc`. By default `und` pages are searched. For such a volume set `"taggedOnly": true` in the map file: then only pages tagged with one of `languages` are searched. Look at a few `und` pages first; in other volumes they are title pages and plates.
- **One volume, two sources.** `hesiod-hymns` holds Hesiod and the Homeric Hymns. Each source's map lists the volume with its own page ranges; pages outside the ranges of a map are not searched for that source.
- **A source that covers Greek and Roman gods** (`metamorphoses`, `smith`, `bulfinch`, `hyginus`): list a name once and use `see`, as in *Przemiany*. In a dictionary such as Smith the Greek and the Roman god have separate articles; there each god will have forms of its own, and `see` is wrong.
- **Possessives, kennings and hyphens.** The matcher takes "Jove's" as the word "Jove" (the apostrophe ends the word), so English possessives need no forms. A kenning with a possessive is recorded with a straight apostrophe: `Sif's husband`, `Laufey's son`. A compound by-name with a hyphen ("cloud-gatherer", "Earth-shaker") is recorded as a phrase with a space, `cloud gatherer`: a phrase matches across one hyphen as well as across spaces.
- **False friends.** Where a longer name contains a god's name and is someone else ("Utgartha-Loki", a giant), record the longer phrase under the god with the flag `ambiguous` and a note that says who it is. The longest form wins, so those hits are flagged and explained instead of counting as the plain name.
- **Indexes and notes.** An index of proper names is the best source of known passages and of by-names: in the *Poetic Edda* it glosses about sixty names with "Othin". Its page numbers are printed pages; find the offset to scan pages once (`find` prints the scan page and the printed page of every hit). A scholarly translation prints the translator's footnotes on the pages of the poem; those pages are `text` all the same, and the note of the map file says so.
- **Italics.** Speaker labels and titles in italics are recognised worst ("Frey j a spake", "Harbartli spake"). List the labels of a dialogue poem once (`names.ts grep <source> 'spake'`) and record the broken ones as forms with the flag `ocr` or in the `ocr` map.
- **Norse spellings.** Expect several spellings of one name, between editions and inside one: Odin, Othin, Woden; Thor; Frigg, Frigga; Freyja, Freya; Freyr, Frey; Loki, Loke; Baldr, Balder, Baldur; Tyr; Heimdall, Heimdallr, Heimdal; Njord, Njorth, Niord; Idun, Ithun, Iduna; Bragi, Brage; Hel, Hela; Skadi, Skathi. These are things to search for, not entries: record what `candidates` shows (Bellows prints Othin, Njorth, Ithun, Skathi; see the record of `poetic-edda`). Warnings from that volume: "Hel" is the goddess and her realm, so the form is `ambiguous`; "Bragi" is also a hero and a skald; "Frey" there is never Freyr but a piece of the broken label "Frey j a", so never use a prefix match and never guess a short form. The Eddas name Othin and Thor by dozens of by-names (Ygg, Hor, Grimnir, Valfather; Hlorrithi, Vingthor) and by kennings ("the son of Jorth", "Sif's husband"): add those that the notes or the index explain, as epithets.
- **Latin (`hyginus`) and German (`juengere-edda`)**: the same procedure; list the case forms that occur (Iovis, Iovi, Iovem, Iove next to Iuppiter). In Latin texts check both `I` and `J`, `u` and `v` spellings; the tolerant search joins `I` and `J` but not `u` and `v`.

- **Egyptian names.** Every translator has spellings of his own: Rā, Re, Rê'; Amen, Amon, Ammon; Tehuti, Thoth, Thout; Bast, Bastet, Ubastet; Sekhet, Sechit, Sekhmet. Marks over letters are mostly lost in the stored text. Very short names (Ra, Set, Mut) take `"tolerant": false`.
- **Egyptian names that are not the god.** "Osiris" before a personal name is the dead person ("the Osiris Ani"); Rā, Amen, Ptah and Maāt stand inside the names of kings; "Sekhet" opens the names of fields in the other world; maāt is also the word for truth. The maps flag these as `ambiguous` where the form shows it; the rest is for the Harvester to judge.
- **Greek names of Egyptian gods** are recorded only where the book itself says which god is meant, always `ambiguous`, with the place in the note.

## Limits

- **A god is not always named.** The poems often say "the father of gods and men", "the god of the silver bow", or only "the god", "she". The map lists the describing phrases that were met (through the probes and through searches for likely words), flagged `epithet`. It cannot list them all, and it never lists the generic ones. A passage that speaks of a god only so is found only if the god is named near by; the Harvester should read on both sides of a hit, and use `godsOnPage` on the pages before and after.
- **A name is not always the god.** "Mars" stands for war, "Wulkan" for fire, "Bachus" and "Ceres" for wine and bread, "Hades" for the underworld, "Febe" for the moon. Where this is frequent the form is flagged `ambiguous`; where it is occasional the note says so and the hits count as sure. The map finds places; whether a place says something about the god is the reader's call.
- **Hits in `notes` pages** are the translator, an editor or an index speaking, not the ancient work. Filter with `--content text` for the work itself. The split is by page ranges; a footnote on a text page counts as text.
- **Badly recognised lines** can hide a name beyond what the tolerant search and the listed errors reach, above all in italics and small print (the arguments of the *Eneida*: "TVe* nery", "A poili n a"; one speaker label of the *Poetic Edda*: "Frey] a"). The known cases are in the record below.
- **Adjectives** made from a name ("Jowiszowy", "Zewsowa córa", "marsowy") are recorded where they are written with a capital and name the god. Small-letter adjectives ("marsowe zapasy") are not.

## Known limits

Shortcomings of the tools that were met while the maps of the 22 sources were filled. They are not repaired; a map works around them as said here.

1. **A compound cut at a line end becomes one word.** The matcher takes every hyphen at the end of a line for a break inside a word, so "War-" / "god" is read as "Wargod" and "Earth-" / "Shaker" as "EarthShaker", and the phrase form `Earth Shaker` does not match there. The maps list the joined word as a form of its own.
2. **A piece of a longer name at a line end is a hit.** "Apollo-" / "dorus", "Hera-" / "clids" and the many names that begin "Thor-" are found as Apollo, Hera and Thor, because the joined word is no recorded form. These hits carry `line-break` and must be read.
3. **A form holds letters, single spaces and straight apostrophes between letters only.** A phrase with an apostrophe followed by a space (the possessive of a name that ends in s), a comma, "⸗", ":" or "*" inside it cannot be listed, and neither can a recognition error with a digit or "£" inside the word ("0dm" for Odin, "£oli" for Loki).
4. **"The longest form wins" holds within one god only.** "Saturn's daughter" is a hit for Juno (the phrase) and for Saturn (the name inside it); "daughter of Zeus who holds the aegis" is listed for Athena and for Aphrodite and counts for both.
5. **A printed line number between the two halves of a cut name blocks the join.** In Hyginus "Sa- 5" / "turnus" is not read as "Saturnus"; such places are listed as forms of their own.
6. **`volumes[].content` has two values, `text` and `notes`.** Parts of a book that are neither the listed work nor notes on it (the later sagas of the *Heimskringla*, the other Hesiodic poems) are marked `notes`. On the pages of Apollodorus tagged `mixed` the translation and Frazer's footnotes share a page and cannot be told apart.
7. **A god who is not named is not found:** pronouns, descriptions, a god speaking in the first person, Odin as the unnamed "old man" in Saxo. Read the pages around each hit.
8. **No map exists** for the original-language pages (source `originals`) and for Lelewel's *Edda* (`edda-lelewel`: the scan has no recognised text).
9. **`near` prints too much on very large volumes.** For Smith's dictionary it lists about 400 words.
10. **`sample` draws from the sure hits only** (with `--doubtful`: from the hits to read only), never from the hits of one form. **`known` has no field for the extent of a dictionary entry:** in the map of Smith the extent of each article is written in the `how` text.
11. **A seeded sample shifts when the hits of the god change.** The draw is made from the list of the god's sure hits, so after a form is added to the god, or taken away, the same seed draws other hits: draw the sample again and read it again. (`"tolerant": false` changes only hits that carry `ocr-fuzzy`, which are never among the sure hits, so it moves no sample of sure hits.)
12. **`verify` cannot tell which hits a sample with `seed: 0` covers.** It accepts the number of all hits, of the sure hits, of the hits to read, or of the hits of one form; a miscount that happens to equal one of these passes.

## Verification record

For the five sources that were filled first (`iliada`, `odyseja`, `eneida`, `przemiany`, `poetic-edda`): what was checked, and the table that `names.ts report <source>` prints. For the others the same table comes from the command, and what a later reader should know stands in the notes of the map file. "Hits" are counted over all stored volumes of the source, text and notes together. "Known" passages were located through the book's own pointers (index, arguments, list of contents) and then checked against the search. A "sample" is a seeded draw of hits read in context; "seed 0" marks the cases where all hits were read instead of a draw.

What is **not** verified, for these five sources:

- The hits found only by the tolerant search (`ocr-fuzzy`, `line-break`, `broken-word`) were all read for *Odyseja*, *Eneida*, *Przemiany* and the *Poetic Edda*; the false ones are named below. For the *Iliada* the `ocr-fuzzy` hits were read and were true. The hits of `ambiguous` forms were not all sorted into god and not-god; they stay flagged, so the Harvester reads them.
- By-names and describing phrases are complete only as far as the probes and the targeted searches went (see "Limits").
- Forms in the translators' notes and essays were recorded from the candidate lists and read in context, but no known passages were set for notes pages.

### iliada

Homer, *Iliada*, translated by Franciszek Dmochowski; volumes `iliada-1`, `iliada-2` (the poem) and `iliada-3` (essays, remarks and an index of names: content `notes`, not the poem).

- **Names.** Roman names for the Greek gods throughout: Jowisz, Juno, Neptun, Ceres, Minerwa or Pallas, Feb or Apollo, Dyana, Mars, Wenus, Wulkan, Merkury, Bachus, Pluton. Many by-names (Saturnid, Olimpiec, chmurowładca, Gradyw, Cypryda, Mulcyber).
- **Known passages.** For all 13 named gods, from the index of names at the end of volume 3, which gives book and verse; the places were looked up in volumes 1 and 2.
- **Samples.** Zeus, Ares, Hades, Hermes: seed 7, five hits each, all confirmed. Demeter: all six hits read.
- **Tolerant hits.** All 42 hits found only by the tolerant search were read; all are true mentions.
- **Misses found by the probes and fixed.** The naming phrases "Bogów oycze", "niebios pan odwieczny", "władcy piorunu", "pan bogów", "oyciec nieśmiertelnych"; "Król pielcieł" (a recognition error for "Król piekieł", Pluton).
- **Ambiguous forms.** "Jupiter", "Neptunus", "Minerva", "Diana", "Pluto" (Latin forms, in the Latin quotations of volume 3); "Saturna" (under Zeus and Hera: "son of Saturn", "daughter of Saturn"); "bogów oyciec"; "Cerery" and "Bacha" (bread and wine); "Marsow…" (the adjective, often only "warlike"); "łowczyni".
- **Words left out on purpose.** "Wulkan" for fire and "Mars" for war are not separated from the god. "Pallasa" in volume 3 is not the goddess.
- **Absent.** `greek/hestia`: no Westa, Vesta or Hestia in the three volumes; the one "Westy" of the index is the mother of Saturn there.

Recall probes:

- `iliada-1` scan p. 43: Read in full. Named mentions all found (Jowisz ×3, Saturnid, chmurowładca). Missed at first: the address "Bogów oycze"; the form was added. Not searched: "mądry boże".
- `iliada-1` scan p. 44: Read in full. Named mentions all found (Jowisz ×3, Juno ×2). Missed at first: "niebios pan odwieczny", "władcy piorunu", "pan bogów"; the forms were added.
- `iliada-1` scan p. 45: Read in full. All found (Juno ×3, "Saturna synu", piorunowładca). Not searched: "rzekł bóg".
- `iliada-1` scan p. 149: Read in full. All found, the by-names too ("bóg srebrnego łuku", "woyny boga", "Cypryde" by the tolerant search). Not searched: "boga, który śmiercią strzela" (Apollo, named two lines on).
- `iliada-1` scan p. 216: First lines of book 8 read. Missed at first: "oyciec nieśmiertelnych, co piorunem włada" (Jowisz, who is not named on these lines); the form was added.
- `iliada-2` scan p. 219: Read in full (the gods take sides, book 20). All nine gods named on the page are found.
- `iliada-2` scan p. 220: Read in full. All named mentions found. Missed at first: "Król piekieł" (Pluton; stored as "Król pielcieł"), added as a recognition form. Not searched: "z morza … panem" (Neptun, named four lines above).

| God | Forms (hits) | Hits: sure / to read | Verification | Notes |
|---|---|---|---|---|
| greek/zeus | Jowisz (227), Jowisza (225), Jowiszowi (24), Jowiszem (19), Jowiszu (22), Jowiszby (1), Jowiszowa (1), Jupiter (5) *ambiguous*, Saturnid (8) *epithet*, Saturniec (2) *epithet*, Saturnca (3) *epithet*, Saturncowi (1) *epithet*, Saturncze (1) *epithet*, Olimpiec (4) *epithet*, Olimpcze (1) *epithet*, chmurowładca (3) *epithet*, chmurowładcy (1) *epithet*, piorunowładca (1) *epithet*, chmurozbiorca (1) *epithet*, władca piorunu (1) *epithet*, władcy piorunu (1) *epithet*, władcy pioruna (5) *epithet*, władcę pioruna (1) *epithet*, władca gromu (1) *epithet*, władcy gromu (1) *epithet*, pan gromu (1) *epithet*, niebios pan (7) *epithet*, niebios panie (4) *epithet*, pan niebios (2) *epithet*, pana niebios (2) *epithet*, pan bogów (3) *epithet*, pana Olimpu (2) *epithet*, bogów pana (2) *epithet*, oyciec bogów (6) *epithet*, oyca bogów (1) *epithet*, oycu bogów (1) *epithet*, bogów oyciec (2) *epithet, ambiguous*, bogów oyca (2) *epithet, ambiguous*, bogów oycze (2) *epithet, ambiguous*, król bogów (1) *epithet*, oyciec nieśmiertelnych (3) *epithet*, panu nieśmiertelnych (1) *epithet*, pana nieśmiertelnych (1) *epithet*, nieśmiertelnych panie (1) *epithet*, Saturna synu (2) *epithet*, synu Saturna (1) *epithet*, Saturna dziedzicu (2) *epithet*, Saturna syna (3) *epithet*, Saturna syn (1) *epithet*, Saturna (15) *epithet, ambiguous*, fowisza (2) *ocr*, owisza (5) *ocr*, Jbwisza (1) *ocr*, Jowiszi (1) *ocr*, Jowis a (1) *ocr*, owisz (2) *ocr*, Jowiszowd (1) *ocr*, Jewiszowi (1) *ocr*, Satnrna (1) *epithet, ambiguous, ocr*, SATURNtD (1) *epithet, ocr* | 617 / 38 | known: iliada-1 p. 43 — The index of names in volume 3, JOWISZ: "I. Zezwala na prośbę Tetydy 515". Book 1 from verse 488: Tetys at the knees of the god.; known: iliada-1 p. 216 — The index of names in volume 3, JOWISZ: "VIII. składa radę bogów na Olimpie 4". First page of book 8; the god is named only as "oyciec nieśmiertelnych, co piorunem włada".; known: iliada-2 p. 58 — The index of names in volume 3, JOWISZ: "XIV. oszukany od Junony, zapala się do niey 317". Book 14 from verse 308.; sample (seed 7): 5 of 5 confirmed |  |
| greek/hera | Juno (85), Junona (7), Junony (32), Junonie (15), Junonę (7), Junoną (3), Junono (1), córa Saturna (1) *epithet*, córo Saturna (1) *epithet*, Saturna (22) *epithet, ambiguous*, Junónic (1) *ocr*, Junotie (1) *ocr*, Jnnony (1) *ocr*, wJunony (1) *ocr*, funony (1) *ocr*, Juuona (1) *ocr*, Janono (1) *ocr* | 159 / 31 | known: iliada-1 p. 45 — The index of names in volume 3, JUNO: "I. wypytuje się ciekawie Jowisza o rozmowę z Tetydą 538, wymawia się 550". Book 1 from verse 540.; known: iliada-1 p. 159 — The index of names in volume 3, JUNO: "V. widząc Marsa dowodzącego Hektorowi, mowi do Minerwy 719". Book 5 from verse 698.; known: iliada-1 p. 224 — The index of names in volume 3, JUNO: "VIII. pobudza przeciw niemu Neptuna, lecz nadaremnie 207". Book 8 from verse 204. |  |
| greek/poseidon | Neptun (68), Neptuna (35), Neptunowi (8), Neptunie (5), Neptunem (4), Neptunus (2) *ambiguous*, bóg morza (3) *epithet*, Nepcunem (1) *ocr* | 124 / 2 | known: iliada-2 p. 10 — The index of names in volume 3, NEPTUN: "XIII. wyrażona iego wielkość 17". First page of book 13.; known: iliada-2 p. 51 — The index of names in volume 3, NEPTUN: "XIV. Ożywia umysł Agamemnona 141". Book 14 from verse 126.; known: iliada-1 p. 224 — The index of names in volume 3, NEPTUN: "VIII. gromi Junonę namawiającą go do powstania przeciwko Jowiszowi 219". |  |
| greek/demeter | Ceres (3), Cerera (1), Cerery (2) *ambiguous* | 4 / 2 | known: iliada-2 p. 58 — The list of Jowisz's loves in book 14 (found through the index entry JOWISZ, XIV 317): "Ni Cerera, żółtemi włosy upiękniona".; sample (seed 1): 6 of 6 confirmed — All six hits were read, not a draw: four name the goddess (the winnowing simile of book 5, the list of book 14, two index lines), two are "Bacha i Cerery dary" and the index line on Prozerpina, flagged ambiguous. |  |
| greek/athena | Minerwa (36), Minerwy (46), Minerwę (12), Minerwie (10), Minerwą (5), Minerwo (1), Minerva (1) *ambiguous*, Pallas (64), Pallada (27), Pallady (20), Palladę (8), Palladzie (7), Pallado (6), Palladą (4), Mincrwy (1) *ocr*, Mincrwę (1) *ocr*, Mrnerwą (1) *ocr* | 249 / 9 | known: iliada-1 p. 32 — The index of names in volume 3, MINERWA: "I. wstrzymuie popędliwość Achillesa 213". Book 1 from verse 204.; known: iliada-1 p. 111 — The index of names in volume 3, MINERWA: "IV. Posłana od Jowisza dla rozerwania zgody … 74". Book 4 from verse 74; she is "Pallas" here.; known: iliada-1 p. 165 — The index of names in volume 3, MARS: "V. rzuca na Dyomeda oszczep, lecz go Minerwa odparła". Book 5, verses 854 to 879. |  |
| greek/apollo | Apollo (46), Apollina (42), Apollinowi (7), Apollinem (1), Apollinowego (1), Feb (54), Feba (44), Febie (7), Febem (2), Febowi (1), Febus (1), Smintu (1) *epithet*, Sminteju (1) *epithet*, srebrnołuki (2) *epithet*, bóg łuku (3) *epithet*, boga łuku (1) *epithet*, srebrnego bóg łuku (1) *epithet*, bóg srebrnego łuku (1) *epithet*, Srebrnego łuku boga (1) *epithet*, synowi Latony (1) *epithet*, Fcba (1) *ocr*, Fcbowi (1) *ocr*, Apoilinr (1) *ocr*, pollina (1) *ocr*, apoilina (1) *ocr*, AuOLLO (1) *ocr* | 224 / 3 | known: iliada-1 p. 145 — The index of names in volume 3, APOLLO: "V. Upuszczonego Eneasza od Wenery otacza mgłą 347". Book 5 from verse 334.; known: iliada-1 p. 149 — The index of names in volume 3, APOLLO: "V. gromi go, iż śmie podnosić oręż na boga 440". Book 5 from verse 438.; known: iliada-1 p. 195 — The index of names in volume 3, APOLLO: "VII. zabiega iey drogę 22". Book 7 from verse 22; he is "Feb" and "bóg łuku" here. |  |
| greek/artemis | Dyana (10), Dyany (5), Dyanie (3), Dyaną (2), Dyanę (1), Diana (1) *ambiguous*, Febe (1) *epithet*, łowczyni (1) *epithet, ambiguous* | 22 / 5 | known: iliada-2 p. 259 — The index of names in volume 3, JUNO: "XXI. … policzkuje Dyanę 490". Book 21 from verse 490.; known: iliada-2 p. 219 — The gods take sides at the start of book 20 (verses 28 to 53), found by the book's opening, not by a name.; known: iliada-1 p. 149 — Book 5, verses 445 to 448: Latona and Dyana tend Eneasz in the temple; found through the index entry APOLLO (V 445). |  |
| greek/ares | Mars (83), Marsa (112), Marsem (9), Marsie (9), Marsowi (7), Marsby (2), Marsowe (1) *ambiguous*, Marsowego (1) *ambiguous*, Marsowym (1) *ambiguous*, bóg woyny (1) *epithet*, boga woyny (1) *epithet*, woyny boga (3) *epithet*, Mirsa (1) *ocr* | 228 / 4 | known: iliada-1 p. 150 — The index of names in volume 3, MARS: "V. w postaci Akamasa zachęca synów Pryama do boiu 468". Book 5 from verse 464.; known: iliada-1 p. 165 — The index of names in volume 3, MARS: "V. raniony w brzuch od Dyomeda, okropnie ryknął 857".; known: iliada-2 p. 255 — The index of names in volume 3, MERKURY and MARS: the battle of the gods, book 21 from verse 386.; sample (seed 7): 5 of 5 confirmed |  |
| greek/aphrodite | Wenus (34), Wenera (2), Wenery (24), Wenerę (14), Wenerze (5), Wenerą (1), Cypryda (2) *epithet*, Cyprydę (1) *epithet*, Wtnus (1) *ocr*, Wenety (1) *ocr*, Wentry (1) *ocr*, jWenera (1) *ocr*, enera (1) *ocr*, WENEKA (1) *ocr*, Weoerę (1) *ocr* | 90 / 3 | known: iliada-1 p. 102 — The index of names in volume 3, WENERA: "III. Ochrania Parysa poiedynkuiącego się z Menelaiem 374, okrywa go mgłą 381". Book 3 from verse 360.; known: iliada-1 p. 145 — The index of names in volume 3, WENERA: "V. raniona sama od Dyomeda, upuszcza Eneasza". Book 5 from verse 334.; known: iliada-2 p. 54 — The index of names in volume 3, WENERA: "XIV. Daie swóy pas Junonie". Book 14 from verse 204. |  |
| greek/hephaestus | Wulkan (21), Wulkana (23), Wulkanem (3), Wulkanie (3), Wulkanowi (1), Wulkanu (1), kulawy bóg (1) *epithet*, Wulksna (1) *ocr*, Wdlkana (1) *ocr*, ulkana (1) *ocr* | 56 / 4 | known: iliada-1 p. 46 — The index of names in volume 3, WULKAN: "I. Narzeka na niezgodę bogów 569". Book 1 from verse 566.; known: iliada-2 p. 186 — The index of names in volume 3, WULKAN: "XVIII. Przyymuie Tetydę 429". Book 18 from verse 410.; known: iliada-2 p. 253 — The index of names in volume 3, WULKAN: "XXI. Na rozkaz Junony pali wody Xantu 343". |  |
| greek/hermes | Merkury (23), Merkurego (10), Merkuremu (4), Merkurym (1), Merkuryusz (1) | 39 / 0 | known: iliada-2 p. 341 — The index of names in volume 3, MERKURY: "XXIV. podług rozkazu Jowisza, zachodzi drogę Pryamowi 344".; known: iliada-2 p. 259 — The index of names in volume 3, MERKURY: "XXI. Podczas bitwy bogów, ustępuie zwycięztwa Latonie 397" (the place is at verse 497 of the print).; sample (seed 7): 5 of 5 confirmed |  |
| greek/dionysus | Bachus (2), Bachusa (1), Bachem (1), Bachowi (1), Bacchus (1), Bacha (5) *ambiguous* | 6 / 5 | known: iliada-1 p. 175 — The index of names in volume 3, BACHUS: "… VI 139". Book 6 from verse 126: Likurg drives the nurses of the god.; known: iliada-2 p. 58 — The list of Jowisz's loves in book 14 (found through the index entry JOWISZ, XIV 317): "Semele, … z tey Bachus, Olimpu wesele". |  |
| greek/hades | Pluton (9), Plutona (17), Plutonowe (1), Pluto (2) *ambiguous*, Król pielcieł (1) *epithet, ocr* | 28 / 2 | known: iliada-1 p. 260 — The index of names in volume 3, PROZERPINA: "żona Plutona, IX. 466". Book 9 from verse 464.; known: iliada-2 p. 77 — Neptun's speech on the three sons of Saturn (book 15), found by the words "Trzech nas miała": "Jowisza, mnie, Plutona, co Ereb dziedziczy".; sample (seed 7): 5 of 5 confirmed |  |
| greek/hestia | absent; searched: West…, Vest…, Hest… | – | – | No form of Westa or Hestia occurs in the three volumes, apart from the one "Westy" of the index, which is another figure. Homer's Iliad does not name the goddess; the index of names in volume 3 has no entry for her. |

### odyseja

Homer, *Odyseja*, translated by Lucjan Siemieński; one volume `odyseja`. Scan pp. 0 to 53 are front matter and the essay "O Homerze i Odyssei" (`notes`), pp. 54 to 587 the poem, pp. 588 to 599 the glossary "Objaśnienia" (`notes`).

- **Names.** Greek names in old Polish spellings: Zews (also Kronion, Kronid), Hera, Pozejdon, Demeter, Atene or Atena or Pallas, Apollon or Feb, Artemis, Ares, Afrodyta, Hefajst, Hermes or Hermejas, Dyonizos, Hades or Aides. Roman names (Jowisz, Juno, Neptun, Minerwa, Mars, Wulkan, Merkury, Bachus, Pluton) only in the essay and the glossary.
- **Known passages.** From the prose arguments that open the songs: Zeus, Poseidon, Athena, Apollo, Ares, Aphrodite, Hephaestus, Hermes, Hades.
- **Samples.** Zeus, Athena, Apollo, Artemis: seed 7, five hits each, all confirmed. Hera (9), Demeter (2), Dionysus (4), Hades (23): all hits read.
- **Verified by reading hits only (no known passage; no argument names them):** Hera, Demeter, Artemis, Dionysus.
- **Tolerant hits.** One ("Apojlona" in the glossary), true.
- **Misses found by the probes and fixed.** "Helajsta" (recognition error), "synu Diosa" (Zeus), "celny łuczniku" (Apollo).
- **Ambiguous forms.** "Ateny": the genitive of the goddess, once the city (scan p. 48). "Hades", "Hadesu", "Hadesie", "Hadu": the realm in 16 of 23 hits.
- **Removed.** "gromiciela" was recorded as a doubtful by-name of Zeus; read in context it is said of Achilles ("wojów gromiciela") and was taken out.
- **Absent.** `greek/hestia`: no name of the goddess; the hearth is sworn by as a thing; the glossary has no entry.

Recall probes:

- `odyseja` scan p. 58: Read in full (the council of the gods, song 1). All mentions found (Hermes ×2, Atene, sowiooka, Kronidzie). Zews speaks the first half of the page without being named on it.
- `odyseja` scan p. 159: Read in full (song 5). All mentions found (Kronidzie, Kronid chmurowładny, Hermesa, Hermeju). Atena speaks at the top ("Rzekła:") and is named on the page before.
- `odyseja` scan p. 226: Read in full (song 8). Missed at first: "Helajsta" (a recognition error for Hefajsta), added to the variants. Not searched: "chromego człeka" (Hefajst of himself), "dalekonośnej kuszy piastun" (Apollon, named on the same line).
- `odyseja` scan p. 227: Read in full (song 8). Missed at first: "synu Diosa" (Zews) and "mój celny łuczniku" (Apollon); both forms were added. Not searched: "przy tej złotej" (Afrodyta, named four lines above).

| God | Forms (hits) | Hits: sure / to read | Verification | Notes |
|---|---|---|---|---|
| greek/zeus | Zews (74), Zewsa (41), Zewsie (13), Zewsem (4), Zewsowi (3), Zeus (1), Zewsowa (7), Zewsowej (6), Zewsowy (5), Zewsowe (2), Zewsowego (2), Zewsową (2), Zewsowych (1), Zewsowym (1), Kronion (11) *epithet*, Kroniona (9) *epithet*, Kronionie (5) *epithet*, Kronionowa (1) *epithet*, Kronionowe (1) *epithet*, Kronionowej (2) *epithet*, Kronionowi (2) *epithet*, Kronid (4) *epithet*, Kronida (3) *epithet*, Kronidzie (5) *epithet*, Kroniowej (1) *epithet*, Diosowa (1) *epithet*, Diosową (1) *epithet*, Diosowy (1) *epithet*, Jowisz (1), Jowisza (1), gromowładny (5) *epithet*, chmurowładny (3) *epithet*, chmurowładną (1) *epithet*, egidny (2) *epithet*, egidnego (1) *epithet*, egidowładcy (2) *epithet*, Egidodzierżcy (1) *epithet*, Diosa (5) *epithet*, kronionowej (1) *epithet*, Zcwsa (1) *ocr* | 233 / 0 | known: odyseja p. 58 — The argument of song 1 (p. 55): "Bogowie zgromadzeni w Olimpie, przyzwalają za wstawieniem się Pallas-Ateny, na powrót Odysejsa". The council of the gods; he is addressed as "Kronidzie".; known: odyseja p. 159 — The argument of song 5 (p. 157): "Zews na radzie bogów podbudzony przez Atenę, posyła Hermesa z rozkazem do Kalipsy".; known: odyseja p. 342 — The argument of song 13 (p. 335): "Okręt który go przewiózł, zamieniony w skałę przez mszczącego się Pozejdona"; Pozejdon asks Zews first.; sample (seed 7): 5 of 5 confirmed |  |
| greek/hera | Hera (3), Hery (5), Juno (1) | 9 / 0 | sample (seed 0): 9 of 9 confirmed — All nine hits were read, not a draw: six in the poem ("broniła go Hera", "mąż Hery" three times, "pomoc Hery", "Hera, wdziękiem …"), three in the glossary. No song argument names her, so there is no known passage. |  |
| greek/poseidon | Pozejdon (31), Pozejdona (15), Pozejdonie (3), Pozejdonowi (3), Pozejdonem (2), Pozeidon (2), Posejdon (1), Pozejd (1), Pozyda (1), Neptun (1), Lądowstrzęsco (1) *epithet*, Lądowstrzęsca (1) *epithet*, Lądowstrzęsacz (1) *epithet*, lądotrzęs (2) *epithet*, ziemioburco (2) *epithet*, ziemioburca (1) *epithet*, ziemioburcy (1) *epithet*, ziemiowstrzęscę (1) *epithet*, ziemiowstrzęsca (1) *epithet*, czarnogrzywy (1) *epithet*, Pojzedon (1) *ocr*, Pezejdon (1) *ocr* | 74 / 0 | known: odyseja p. 172 — The argument of song 5 (p. 157): "Pozejdon trapi go burzą".; known: odyseja p. 260 — The argument of song 9 (p. 239): "Kiklopa Polifema, syna Pozejdona"; the Kiklop's prayer to his father at the end of the song.; known: odyseja p. 342 — The argument of song 13 (p. 335): "Okręt … zamieniony w skałę przez mszczącego się Pozejdona". |  |
| greek/demeter | Demeter (1), Demetrze (1) | 2 / 0 | sample (seed 0): 2 of 2 confirmed — Both hits were read: Kalipso's speech in song 5 ("kiedy z Jazonem Demetrze się chciało") and the glossary entry. No known passage: no argument names her. |  |
| greek/athena | Atene (46), Atena (16), Atenie (7), Ateną (6), Atenę (6), Ateno (3), Ateny (16) *ambiguous*, Atenea (6), Atenei (1), Ateneja (1), Ateneji (1), Athene (3), Pallas (33), Pallada (17), Pallady (7), Palladę (3), Palladzie (2), Minerwa (2), sowiooka (8) *epithet*, sowiooką (1) *epithet*, jasnooka (1) *epithet*, jasnookiej (1) *epithet*, modrooka (1) *epithet*, modrookiej (1) *epithet*, błękitnooką (1) *epithet*, Błękitnooka (1) *epithet*, jashooka (1) *epithet, ocr*, Atenv (1) *ambiguous, ocr* | 176 / 17 | known: odyseja p. 58 — The argument of song 1 (p. 55): the gods agree "za wstawieniem się Pallas-Ateny".; known: odyseja p. 180 — The argument of song 6 (p. 179): "Atene jej każe w sennem widzeniu jechać nad morze do pralni"; first page of the song, she is "Pallada".; known: odyseja p. 378 — The argument of song 15 (p. 377): "Atena rozkazuje Telemachowi mieć się do powrotu"; first page of the song.; sample (seed 7): 5 of 5 confirmed |  |
| greek/apollo | Apollon (9), Apollona (7), Apollo (2), Apolla (1), Apollin (1), Apollinie (1), Feb (6), Feba (4), Febie (2), Febowi (2), Febus (1), celny łuczniku (1) *epithet*, Fobie (1) *ocr* | 38 / 1 | known: odyseja p. 226 — The argument of song 8 (p. 213): "Pieśniarz Demodokos śpiewa przygody Aresa i Afrodyty"; the song of Demodok on pp. 224 to 228. Apollon comes with the other gods and speaks to Hermes.; sample (seed 7): 5 of 5 confirmed |  |
| greek/artemis | Artemis (11), Artemidy (5), Artemida (1), Artemidzie (1), Artemidą (1), łuczniczka (1) *epithet* | 20 / 0 | sample (seed 7): 5 of 5 confirmed — No song argument names her, so there is no known passage. |  |
| greek/ares | Ares (13), Aresa (4), Aresowi (1), Aresową (1), Mars (1) | 20 / 0 | known: odyseja p. 224 — The argument of song 8 (p. 213): "Pieśniarz Demodokos śpiewa przygody Aresa i Afrodyty"; the song of Demodok on pp. 224 to 228.; known: odyseja p. 227 — The argument of song 8 (p. 213): "Pieśniarz Demodokos śpiewa przygody Aresa i Afrodyty"; the song of Demodok on pp. 224 to 228. |  |
| greek/aphrodite | Afrodyta (2), Afrodyty (2), Afrodytę (2), Afrodytą (3), Afrodycie (3), Kipryda (1) *epithet*, Kitera (1) *epithet*, Kiterze (1) *epithet* | 15 / 0 | known: odyseja p. 224 — The argument of song 8 (p. 213): "Pieśniarz Demodokos śpiewa przygody Aresa i Afrodyty"; the song of Demodok on pp. 224 to 228.; known: odyseja p. 226 — The argument of song 8 (p. 213): "Pieśniarz Demodokos śpiewa przygody Aresa i Afrodyty"; the song of Demodok on pp. 224 to 228. Here she is "Zewsowa Kipryda". |  |
| greek/hephaestus | Hefajst (5), Hefajsta (7), Hefajstos (5), Hefajście (1), Wulkan (1), Bożek ognia (1) *epithet*, chromy Bożek (1) *epithet*, Hefejsta (1) *ocr*, Hefajstes (1) *ocr*, Helajsta (1) *ocr* | 24 / 0 | known: odyseja p. 224 — The argument of song 8 (p. 213): "Pieśniarz Demodokos śpiewa przygody Aresa i Afrodyty"; the song of Demodok on pp. 224 to 228.; known: odyseja p. 227 — The argument of song 8 (p. 213): "Pieśniarz Demodokos śpiewa przygody Aresa i Afrodyty"; the song of Demodok on pp. 224 to 228. Here also "Bożek ognia". |  |
| greek/hermes | Hermes (12), Hermesa (10), Hermesie (1), Hermejas (5), Hermejem (1), Hermeju (1), Merkury (1), Merkurego (1), Argobójca (3) *epithet*, Argobojczy (1) *epithet*, Argusobójcy (1) *epithet*, Bóg Killeny (1) *epithet*, ermejas (1) *ocr*, xHermes (1) *ocr* | 40 / 0 | known: odyseja p. 159 — The argument of song 5 (p. 157): Zews "posyła Hermesa z rozkazem do Kalipsy".; known: odyseja p. 568 — The argument of song 24 (p. 567): "Hermes przybywa po dusze pomordowanych zalotników"; first page of the song, where the stored text has "ermejas Bóg Killeny".; known: odyseja p. 227 — The argument of song 8 (p. 213): "Pieśniarz Demodokos śpiewa przygody Aresa i Afrodyty"; the song of Demodok on pp. 224 to 228. Hermes answers Apollon. |  |
| greek/dionysus | Dyonizos (2), Dionisos (1), Bachus (1) | 4 / 0 | sample (seed 0): 4 of 4 confirmed — All four hits were read: two in the poem (songs 11 and 24), two in the glossary. No known passage: no argument names him. |  |
| greek/hades | Hadesa (2), Aidesa (1), Hadesowe (2), Hadesową (1), Hades (5) *ambiguous*, Hadesu (8) *ambiguous*, Hadesie (2) *ambiguous*, Hadu (1) *ambiguous*, Pluton (1) | 7 / 16 | known: odyseja p. 290 — The argument of song 11 (p. 287): the offering to the dead at the way down "do Hadesu"; Kirke's order repeated: "Moce, tak Aidesa jak i Persefony błagać".; sample (seed 0): 23 of 23 confirmed — All 23 hits were read. Seven name the god (Hadesa, Aidesa, the adjective, the glossary); sixteen are the realm or the glossary headword and stay flagged ambiguous. |  |
| greek/hestia | absent; searched: Hest…, Histi…, West…, Vest… | – | – | No name of the goddess is printed. The hearth ("ognisko") is sworn by as a thing ("świadkiem to ognisko"), not as a goddess; the glossary has no entry for her. |

### eneida

Virgil, *Eneida*, translated by Franciszek Dmochowski; one volume `eneida`. Scan pp. 0 to 33 are front matter (`notes`), pp. 34 to 459 the poem with its prose arguments and, from p. 444, fragments ("Ułomki").

- **Names.** Roman: Jowisz, Juno, Neptun, Cerera, Minerwa or Pallas, Apollo or Feb, Dyana, Mars, Wenus, Wulkan, Merkury or Merkuryusz, Westa, Janus, Saturn.
- **Known passages.** From the arguments of the books: Jupiter, Juno, Apollo, Mars, Venus, Vulcan, Mercury.
- **Samples.** Juno, Neptune, Minerva, Diana: seed 7, five hits each, all confirmed. Ceres (9), Vesta (5), Janus (5), Saturn (11): all hits read. Janus: four of five name the god; the fifth is "Jana Kochanowskiego" in the front matter (hence the one warning of `verify`).
- **Verified by reading hits only (no known passage):** Neptune, Ceres, Minerva, Diana, Vesta, Janus, Saturn.
- **Tolerant hits.** All eleven read; all true.
- **Misses found by the probes and fixed.** "Oycicc bogów", "Luno", "Jurtonę" (recognition errors); "woynowładzcy" (Mars), "ogniowładca" (Vulcan).
- **Known and not found.** In the italic arguments: "TVe* nery" (Wenery, scan p. 34) and "A poili n a" (Apollina, scan p. 196).
- **Ambiguous forms.** "Pallas": the goddess in books 1 and 2 only; from book 8 it is the son of Ewander (27 hits flagged). "wszechwładca" (once "wszechwładcy morza" is Neptune). "Marsow…" (adjective). "Jana" (also Jan Kochanowski). "Febe" (Diana as the moon; `unsure`).
- **Recognition forms.** "Gererze", "Wełta", "Grady wie": the correct spelling never occurs in that case, so the damaged one is the recorded form, flagged `ocr`.
- **Words not separated.** "Cerera" for bread (five of nine hits) and "Wulkan" for fire count as the god's name.
- **Absent.** None. Bachus and Pluton occur but are not among the Roman fourteen.

Recall probes:

- `eneida` scan p. 34: The argument of book 1, set in italics and badly recognised. Found: Junony, Junonie, Jowiszem, Jowisz, Wenus, and "IV en us" by the tolerant search. Not found: "TVe* nery" (Wenery, cut over two lines with wrong letters).
- `eneida` scan p. 46: Read in full (Wenus before Jowisz, book 1). The one naming phrase, "Oyciec bogów i ludzi", is found. Not searched: the addresses "panie" and "luba córko".
- `eneida` scan p. 196: The argument of book 6. Not found: "A poili n a" (Apollina, broken into four pieces by the recognition). "Plutona" is named, but he is not among the Roman fourteen.
- `eneida` scan p. 285: Read in full (the forge, book 8). All mentions found, also "ogniowładca" twice, added after it was seen here. Not searched: "z boginią" (Wenus).
- `eneida` scan p. 333: Read in full (the council, book 10). Missed at first: "Oycicc bogów" (a recognition error), added to the variants. "Jowifz" is found by the tolerant search.

| God | Forms (hits) | Hits: sure / to read | Verification | Notes |
|---|---|---|---|---|
| roman/jupiter | Jowisz (44), Jowisza (27), Jowiszem (2), Jowiszu (6), Jowiszowi (1), Jowiszowa (1), Jowiszowey (2), Jowiszowym (1), oyciec bogów (2) *epithet*, oyca bogów (1) *epithet*, bogów oyca (1) *epithet*, król bogów (1) *epithet*, wszechwładca (1) *epithet, ambiguous*, wszechwładcy (2) *epithet, ambiguous*, Oycicc bogów (1) *epithet, ocr* | 90 / 5 | known: eneida p. 46 — The argument of book 1 (p. 34): Wenus pleads "przed Jowiszem"; "Jowisz, odkrywszy wyroki przyszłe, cieszy iey żale". On this page he is only "Oyciec bogów i ludzi".; known: eneida p. 333 — The argument of book 10 (p. 332): "Jowisz zwoławszy bogów na radę do zgody ich zachęca"; first page of the book.; known: eneida p. 140 — The argument of book 4 (p. 130): "Jowisz na prośbę Jarby … Merkuryusza do Eneasza wysyła"; here "Usłyszał oyciec bogów". |  |
| roman/juno | Juno (34), Junona (4), Junony (20), Junonie (4), Junonę (4), Junonył (1) *ocr*, Jnnona (1) *ocr*, Luno (1) *ocr*, Jurtonę (1) *ocr* | 70 / 0 | known: eneida p. 39 — The argument of book 1 (p. 34): the storm "od Eola wiatrów króla na prośbę Junony puszczoną"; Juno comes to Eol.; known: eneida p. 257 — The argument of book 7 (p. 234): Juno "Jędzę z piekieł wywołuie dla zamieszania pokoiu"; here "Tak Jędzy rozkazała Jowiszowa żona" and "Juno rękę ostatnią do woyny przykłada".; sample (seed 7): 5 of 5 confirmed |  |
| roman/neptune | Neptun (7), Neptuna (10), Neptunie (2), Neptunem (1), Neptunowi (1), Neptuńskie (1), władca morza (1) *epithet*, wszechwładcy morza (1) *epithet* | 24 / 0 | sample (seed 7): 5 of 5 confirmed — No argument names him, so there is no known passage. The calming of the storm in book 1 (p. 42) was looked up by the place in the book and has "Neptun". |  |
| roman/ceres | Cerera (1), Cerery (3), Cererę (1), Gererze (1) *ocr*, Gererę (1) *ocr*, Gerery (1) *ocr*, Gerera (1) *ocr* | 9 / 0 | sample (seed 0): 9 of 9 confirmed — All nine hits were read. Four name the goddess or her temple; five stand for bread or grain ("Niosą Cererę mokrą", "w plecionych koszykach Cerera", "Kosze Cerery"). |  |
| roman/minerva | Minerwy (10), Pallady (5), Palladę (2), Pallas (27) *ambiguous*, Trytońska (2) *epithet* | 19 / 27 | sample (seed 7): 5 of 5 confirmed — The 27 hits of "Pallas" are flagged: only the two in books 1 and 2 are the goddess. |  |
| roman/apollo | Apollo (13), Apollina (2), Feb (5), Feba (20), Febie (2), Febowi (3), Febus (5), Febowe (1), Febowy (1), Fehie (1) *ocr*, febowi (1) *ocr* | 54 / 2 | known: eneida p. 197 — The argument of book 6 (p. 196): Eneasz "radzi się Apollina wyroczni"; first page of the book, "do Feba wyniosłey świątyni".; known: eneida p. 199 — The argument of book 6 (p. 196): the prayer at the oracle, "Febie, nad Troiańskiemi zawsze czuły ięki". |  |
| roman/diana | Dyana (3), Dyany (5), Dyanie (2), Dyaną (1), Trywii (1) *epithet*, Febe (1) *epithet, unsure*, Dyan (1) *ocr* | 13 / 3 | sample (seed 7): 5 of 5 confirmed — No argument names her. |  |
| roman/mars | Mars (9), Marsa (20), Marsem (2), Marsowi (2), Marsie (1), Marsowe (1) *ambiguous*, Marsowey (1) *ambiguous*, Marsowym (2) *ambiguous*, Marsowy (1) *ambiguous*, Gradywa (1) *epithet*, Grady wie (1) *epithet, ocr*, woynowładzcy (1) *epithet*, Marsowćy (1) *ambiguous, ocr* | 37 / 6 | known: eneida p. 370 — The argument of book 11 (p. 369): Eneasz "wznosi pomnik dla Marsa"; first page of the book, where the god is only "woynowładzcy" (missed at first, form added). |  |
| roman/venus | Wenus (23), Wenera (1), Wenery (8), Wenerze (2), Wenerą (1), Cyprydzie (1) *epithet*, fVenus (1) *ocr*, enus (1) *ocr* | 38 / 3 | known: eneida p. 283 — The argument of book 8 (p. 268): "Wulkan nakłoniony prośbami żony swoiey Wenery".; known: eneida p. 333 — The argument of book 10 (p. 332): the council of the gods; Wenus answers Jowisz. |  |
| roman/vulcan | Wulkan (4), Wulkana (6), Wulkanow (1), Wulkanowey (1), Wulkanowy (1), Wulkańską (1), Wulkańskę (1), Mulcyber (1) *epithet*, Mulcybera (1) *epithet*, ogniowładca (3) *epithet* | 20 / 1 | known: eneida p. 283 — The argument of book 8 (p. 268): "Wulkan nakłoniony prośbami żony swoiey Wenery dla pasierba swoiego broń sporządza".; known: eneida p. 285 — The argument of book 8 (p. 268): the forge; the god is "ogniowładca" twice here. |  |
| roman/mercury | Merkury (3), Merkurego (1), Merkuremu (1), Merkuryusza (2) | 7 / 0 | known: eneida p. 141 — The argument of book 4 (p. 130): "Jowisz … Merkuryusza do Eneasza wysyła".; known: eneida p. 153 — The argument of book 4 (p. 130): "Eneasz powtórnie od Merkuryusza przestrzeżony w nocy"; the dream figure is "Merkuremu podobny". |  |
| roman/vesta | Westy (2), Wełta (1) *ocr*, Welty (1) *ocr* | 4 / 1 | sample (seed 0): 5 of 5 confirmed — All five hits were read; three are recognition variants (Wełta, Welty, Wefty). No argument names her. |  |
| roman/janus | Janus (1), Janusa (1), Jana (3) *ambiguous* | 2 / 3 | sample (seed 0): 4 of 5 confirmed — All five hits were read. Four name the god; "Jana Kochanowskiego" in the front matter does not, and the form stays flagged ambiguous. |  |
| roman/saturn | Saturn (2), Saturna (3), Saturnowi (1), Saturnie (1), Saturnowa (2), Saturnowe (1), Saturnowych (1) | 11 / 0 | sample (seed 0): 11 of 11 confirmed — All eleven hits were read. No argument names him. |  |

### przemiany

Ovid, *Przemiany*, translated by Bruno Kiciński; volumes `przemiany-1` to `przemiany-3`. Latin and Polish on facing pages (only the Polish pages are searched); after each book the translator's notes (`notes`); in volume 1 also the outline "Osnowa Przemian" (scan pp. 40 to 51) and at the ends the lists of contents. 56 % of all hits are in the notes.

- **Names.** Roman names in the poem: Jowisz, Juno, Neptun, Ceres, Minerwa or Pallas, Apollo or Feb, Dijana, Mars, Wenus, Wulkan, Merkury, Westa, Janus, Saturn; Bachus and Pluton. The notes add the Greek names ("po grecku Zeus", Hefajstos, Hermes, Artemis, Atene, Demeter, Hestja, Kronos, Ares, Afrodyte), recorded with the same god.
- **Shared names.** Twelve Greek gods point at the Roman god (`see`). `greek/dionysus` and `greek/hades` have their own forms.
- **Known passages.** From the lists of contents ("Spis przedmiotów") and the outline; printed page + 51 (volume 1), + 7 (volume 2), + 11 (volume 3) = scan page of the Polish text. Set for Jupiter, Juno, Neptune, Ceres, Minerva, Apollo, Diana, Mars, Venus, Vulcan, Mercury, Dionysus, Hades.
- **Samples.** Neptune, Ceres, Mars, Vulcan, Vesta, Janus, Saturn, Hades: seed 7, five hits each, all confirmed.
- **Verified by sample only (no known passage):** Vesta (only two of 18 hits are in the poem), Janus, Saturn.
- **Tolerant hits.** All sixteen read. One is not a mention: "Apollo-" at a line end in a note (scan p. 302 of volume 2, a longer word), flagged `line-break`. The rest are true.
- **Misses found by the probes and fixed.** "Jurto", "M erkury", "G rady wie" (recognition errors); "Bóg Bogów"; the by-names of Bachus (Lyea, Nizea, Tyonejem, Niktela, Eleleja, Jacha); "władca ciemny" (Pluton); "Erycyna" (Wenus).
- **Ambiguous forms.** "Febe" (Diana, also the moon and a Titaness in the notes), "Marsowe" ("pole Marsowe", "Marsowe zapasy"), "Cytery" (the island and the goddess), "Orku" (the underworld and its god).
- **Known false hit.** "syn Mai" (Mercury) matches once inside "syn Mai'sa" in a note.
- **Words left out on purpose.** "Hestija" (a Hesperid), "Plutony" (a nymph), "Orka", "Brom" (a centaur), "Jan", "Jana", "Janie", "Feby", "Dijona".
- **Absent.** None.

Recall probes:

- `przemiany-1` scan p. 40: The outline of books 1 and 2 (pp. 40 to 42) read in full. Missed at first: "Jurto" (Juno, a recognition error), "M erkury" and "Bóg Bogów" (Jowisz); all three added.
- `przemiany-1` scan p. 280: Read in full (the hymn that opens book 4). Missed at first: the by-names Lyea, Nizea, Tyonejem, Niktela, Eleleja, Jacha; added. Not searched: "ognioroda", "dwurodcę" (fire-born, twice-born).
- `przemiany-1` scan p. 382: Read in full (book 5). Missed at first: "władca ciemny" (Pluton) and "Erycyna" (Wenus); added. Not searched: "tego Bożka, któremu berło piekieł losem się dostało" (Pluton) and "morskiego samowładcę państwa" (Neptun).
- `przemiany-2` scan p. 16: Read in full (the two webs, book 6). All mentions found, the by-names too ("król Bogów", "Bóg morza", "żonę władcy nieba").
- `przemiany-3` scan p. 350: The closing prayer of book 15, read around a sampled hit. Missed at first: "G rady wie" (Gradywie, Mars, in three pieces); added as a recognition form.

| God | Forms (hits) | Hits: sure / to read | Verification | Notes |
|---|---|---|---|---|
| greek/zeus | see roman/jupiter | 320 / 2 | – |  |
| greek/hera | see roman/juno | 121 / 2 | – |  |
| greek/poseidon | see roman/neptune | 80 / 0 | – |  |
| greek/demeter | see roman/ceres | 57 / 0 | – |  |
| greek/athena | see roman/minerva | 110 / 2 | – |  |
| greek/apollo | see roman/apollo | 194 / 3 | – |  |
| greek/artemis | see roman/diana | 72 / 5 | – |  |
| greek/ares | see roman/mars | 59 / 4 | – |  |
| greek/aphrodite | see roman/venus | 128 / 6 | – |  |
| greek/hephaestus | see roman/vulcan | 39 / 0 | – |  |
| greek/hermes | see roman/mercury | 62 / 0 | – |  |
| greek/dionysus | Bachus (39), Bachusa (64), Bachusie (5), Bachusowi (5), Bachusem (2), Bacha (3), Bachusowych (1), Bachusowym (1), Dijonizos (2), Liber (2) *epithet*, Lenejem (1) *epithet*, Leneju (1) *epithet*, Bromjusza (1) *epithet*, Ewana (1) *epithet*, syn Semeli (1) *epithet*, syna Semeli (1) *epithet*, Bóg wina (2) *epithet*, Jacha (1) *epithet*, Jachus (1) *epithet*, Lyea (1) *epithet*, Nizea (1) *epithet*, Tyonejem (1) *epithet*, Niktela (1) *epithet*, Eleleja (1) *epithet* | 139 / 1 | known: przemiany-1 p. 250 — The list of contents of volume 1 (p. 413 and 414): "Penteusz opiera się czci Bachusa — 527 — 197"; the leaf after the printed page given.; known: przemiany-1 p. 280 — The list of contents of volume 1 (p. 413 and 414): "Córki Minijasza nie chcą obchodzić święta Bachusa — 1 — 229"; first page of book 4.; known: przemiany-3 p. 20 — The list of contents of volume 3 (p. 10): "Midas wszystko w złoto przemienia — 85 — 9". |  |
| greek/hades | Plutona (18), Plutonowi (5), Plutonu (1), Pluto (1), Orkus (2) *epithet*, Orku (1) *epithet, ambiguous*, król piekieł (1) *epithet*, władcy piekieł (1) *epithet*, władco piekła (1) *epithet*, władca ciemny (1) *epithet* | 31 / 1 | known: przemiany-1 p. 382 — Book 5, the rape of Prozerpina (the song of the Muse), found by the place in the book: "król piekieł" rides out, Wenus sends Amor against him.; known: przemiany-2 p. 318 — The list of contents of volume 2 (p. 383): "Orfeusz i Eurydyka", first tale of book 10: "Nawet i władcy piekieł serce się rozczula".; sample (seed 7): 5 of 5 confirmed |  |
| greek/hestia | see roman/vesta | 18 / 0 | – |  |
| roman/jupiter | Jowisz (120), Jowisza (144), Jowiszowi (13), Jowiszem (12), Jowiszu (3), Jowiszowe (1), Zeus (2), Jupiter (1), Kroniona (1) *epithet*, ojciec bogów (3) *epithet*, bogów ojcu (2) *epithet*, król bogów (8) *epithet*, króla bogów (1) *epithet*, władca bogów (1) *epithet*, wszechwładcy bogów (1) *epithet*, władca niebios (1) *epithet*, władcy nieba (2) *epithet*, gromowładcy (1) *epithet*, Gromowładey (1) *epithet, ocr*, bóg bogów (1) *epithet*, Jowiszaby (1) *ocr* | 320 / 2 | known: przemiany-1 p. 64 — The list of contents of volume 1 (p. 412): "Zgromadzenie Bogów — w. 165, str. 13"; the page before it in the Polish text, with "ojciec Bogów".; known: przemiany-1 p. 232 — The list of contents of volume 1 (p. 413 and 414): "Jowisz kocha Semelę — 259 — 181".; known: przemiany-1 p. 158 — The list of contents of volume 1 (p. 413 and 414): "Jowisz kocha Kalistę — 415 — 107". |  |
| roman/juno | Juno (56), Junona (2), Junony (32), Junonę (13), Junonie (11), Junoną (5), królowa bogów (1) *epithet*, Jurto (1) *ocr* | 121 / 2 | known: przemiany-1 p. 96 — The list of contents of volume 1 (p. 412): "Io pod strażą Argusa — 635 — 45"; Juno asks for the heifer.; known: przemiany-1 p. 164 — The list of contents of volume 1 (p. 413 and 414): "Juno prosi Bogów morskich, aby tych nowych gwiazd do państw swoich nie wpuszczali — 515 — 113".; known: przemiany-1 p. 308 — The list of contents of volume 1 (p. 413 and 414): "Juno gniewna na Inonę schodzi do piekieł — 421 — 257". |  |
| roman/neptune | Neptun (28), Neptuna (36), Neptunem (7), Neptunie (3), Neptunowi (3), bóg morza (2) *epithet*, Reptunem (1) *ocr* | 80 / 0 | known: przemiany-1 p. 316 — The list of contents of volume 1 (p. 413 and 414): "Ino i Melicert w Bogów morskich — 539 — 265"; The outline "Osnowa Przemian" (volume 1, pp. 40 to 43): "na prośbę Wenery … przez Neptuna".; known: przemiany-2 p. 16 — The list of contents of volume 2 (p. 382): "Spór Arachny z Minerwą"; the web of Minerwa shows her contest with Neptun (found by the place in the tale).; sample (seed 7): 5 of 5 confirmed |  |
| roman/ceres | Ceres (18), Cerera (3), Cerery (28), Cererze (4), Cererę (2), Cererą (1), Demeter (1) | 57 / 0 | known: przemiany-1 p. 384 — The rape of Prozerpina in book 5, found through "król piekieł" on the page before: "córka Cerery".; sample (seed 7): 5 of 5 confirmed |  |
| roman/minerva | Minerwa (19), Minerwy (24), Minerwą (6), Minerwie (5), Minerwę (4), Pallas (22), Pallada (5), Pallady (12), Palladzie (3), Palladę (3), Trytonja (3) *epithet*, Atene (3), Mincrwy (1) *ocr* | 110 / 2 | known: przemiany-2 p. 12 — The list of contents of volume 2 (p. 382): "Spór Arachny z Minerwą o pierwszeństwo w sztuce przędzenia — w. 1, str. 3"; here "Pallas zmienia się w babę".; known: przemiany-1 p. 182 — The list of contents of volume 1 (p. 413 and 414): "Aglaura dręczona przez zazdrość — 809 — 133"; The outline "Osnowa Przemian" (volume 1, pp. 40 to 43): "na którą Minerwa zesłała zazdrość". |  |
| roman/apollo | Apollo (52), Apollina (41), Apollinowi (5), Apollinem (1), Apollinie (1), Apolla (5), Apollem (2), Feb (37), Feba (33), Febie (6), Febowi (3), Febem (1), Febowe (1), syn Latony (1) *epithet*, syna Latony (1) *epithet*, Apolhnern (1) *ocr*, Apollinn (1) *ocr*, Appollina (2) *ocr* | 194 / 3 | known: przemiany-1 p. 84 — The list of contents of volume 1 (p. 412): "Smok Piton — 442 — 33" and "Dafne w wawrzyn — 457 — 33".; known: przemiany-1 p. 170 — The list of contents of volume 1 (p. 413 and 414): "Apollo zabija kochankę swoją Koronidę — 605 — 119".; known: przemiany-2 p. 36 — The list of contents of volume 2 (p. 382): "Marsyasz Satyr … odarty ze skóry przez Feba — 385 — 29"; here also "syna Latony". |  |
| roman/diana | Dijana (21), Dijany (22), Dijanie (8), Dijanę (5), Dijaną (4), Dijanny (1), Dijanną (1), Diana (2), Diany (1), Dianę (1), Artemis (1), Cyntja (1) *epithet*, Cyntyją (1) *epithet*, Febe (4) *epithet, ambiguous*, Bijana (1) *ocr*, Bijany (1) *ocr*, Dyjany (1) *ocr* | 72 / 5 | known: przemiany-1 p. 226 — The list of contents of volume 1 (p. 413 and 414): "Akteon zmieniony w jelenia — 135"; the bath, two leaves before the printed page 177 that the list gives for his death.; known: przemiany-1 p. 158 — The list of contents of volume 1 (p. 413 and 414): "Jowisz kocha Kalistę — 415 — 107"; The outline "Osnowa Przemian" (volume 1, pp. 40 to 43): "Kalistę Nimfę Dijany". |  |
| roman/mars | Mars (18), Marsa (27), Marsowi (2), Marsem (1), Marsowe (3) *ambiguous*, Gradywa (3) *epithet*, Gradivus (1) *epithet*, GradywemjiyS (1) *epithet, ocr*, Mawors (1) *epithet*, Ares (2), G rady wie (1) *epithet, ocr*, Mayors (1) *epithet, ocr*, Maisowi (1) *ocr* | 59 / 4 | known: przemiany-1 p. 292 — The list of contents of volume 1 (p. 413 and 414): "Sieci Wulkana — 173 — 241"; The outline "Osnowa Przemian" (volume 1, pp. 40 to 43): "jak Wulkan Wenerę z Marsem w siatkę schwytał". Mars is also "Gradywem" here.; sample (seed 7): 5 of 5 confirmed |  |
| roman/venus | Wenus (52), Wenery (31), Wenerę (8), Wenerze (7), Wenerą (5), Cypryda (4) *epithet*, Cyprydy (3) *epithet*, Cyprydą (2) *epithet*, Cyprydo (1) *epithet*, Cytereja (2) *epithet*, Cyterejo (2) *epithet*, Cytereję (1) *epithet*, Cytery (2) *epithet, ambiguous*, Afrodytę (2), Afrodyto (1), Afrodyty (1), Erycyna (1) *epithet*, Wener (1) *ocr*, Wenerv (1) *ocr*, Cyprydol (1) *epithet, ocr*, zWenerą (1) *ocr*, Cytcreja (1) *epithet, ocr* | 128 / 6 | known: przemiany-1 p. 292 — The list of contents of volume 1 (p. 413 and 414): "Sieci Wulkana — 173 — 241".; known: przemiany-1 p. 316 — The list of contents of volume 1 (p. 413 and 414): "Ino i Melicert w Bogów morskich — 539 — 265"; Wenus asks Neptun. |  |
| roman/vulcan | Wulkan (12), Wulkana (22), Wulkanem (1), Mulcyber (2) *epithet*, Hefajstos (1), Hefestos (1) | 39 / 0 | known: przemiany-1 p. 292 — The list of contents of volume 1 (p. 413 and 414): "Sieci Wulkana — 173 — 241".; sample (seed 7): 5 of 5 confirmed |  |
| roman/mercury | Merkury (35), Merkurego (10), Merkuremu (4), Merkurym (3), Hermes (3), syn Mai (5) *epithet*, Bóg Cylleński (1) *epithet*, erkury (1) *ocr* | 62 / 0 | known: przemiany-1 p. 176 — The list of contents of volume 1 (p. 413 and 414): "Battus w kamień probierczy — 681 — 125".; known: przemiany-1 p. 178 — The list of contents of volume 1 (p. 413 and 414): "Merkury kocha Hersę — 715 — 127". |  |
| roman/vesta | Westa (3), Westy (7), Westę (4), Westo (2), Hestja (2) | 18 / 0 | sample (seed 7): 5 of 5 confirmed — Only two hits are in the poem (book 15: "Boska Trojanów Westo!", "Westo! Febie!"); both were read. The rest are in the notes. No list names her. |  |
| roman/janus | Janus (2), Janusa (4), Janusowi (1) | 7 / 0 | sample (seed 7): 5 of 5 confirmed — Both hits in the poem (book 14, the spring by the temple of Janus) were read. No list names him. |  |
| roman/saturn | Saturn (5), Saturna (16), Saturnem (1), Kronos (1), Krona (1) | 24 / 0 | sample (seed 7): 5 of 5 confirmed — No list names him. |  |

### poetic-edda

*The Poetic Edda*, translated by Henry Adams Bellows (1923); one volume `poetic-edda` from the Internet Archive, English only. Scan pp. 0 to 40 are front matter and the general introduction (`notes`), pp. 41 to 597 the poems with Bellows's introductions and footnotes on the same pages (`text`), pp. 598 to 635 the pronouncing index (`notes`). Printed page + 40 = scan page.

This source was filled after the volume arrived, as a trial of the procedure on an English volume. It was done faster than the four Polish sources: fewer probes, and samples for four gods only.

- **Names.** Othin, Thor, Frigg, Freyja, Freyr, Loki, Baldr, Tyr, Heimdall, Njorth, Ithun, Bragi, Hel, Skathi. "Odin" once, in the introduction.
- **By-names.** Recorded where the footnotes or the index explain them: for Othin 24 (Valfather, Heerfather, Sigfather, Allfather, Ygg, Hor, Hropt, Grimnir, Harbarth, Vegtam, Gagnrath, Bolverk and others); for Thor Hlorrithi, Vingthor, Vingnir, Veur, Asathor and the kennings "son of Jorth", "husband of Sif", "Sif's husband", "Sif's mate"; for Loki Lopt, Lægjarn, "brother of Byleist", "son of Laufey", "Laufey's son"; for Freyr "Beli's slayer".
- **Not recorded.** Some three dozen names of Othin that occur only in the list of names in the Grimnismol, stanzas 46 to 54 (scan pp. 143 to 145), and its footnotes: Gangleri, Herteit, Sanngetal and so on. The page is found through "Othin" and "Grimnir". "Grim" (also an adjective) and "Har" are left out for the same reason.
- **Known passages.** For all fourteen gods, from the index of proper names (Baldr also from the list of contents). Each place was looked up with `find --page`.
- **Samples.** Othin, Freyr, Njorth, Ithun: seed 7, five hits each, all confirmed. Bragi: all 27 hits read, 20 name the god.
- **Tolerant hits.** All sixteen read. True: "Sig father", "Frlgg" (now listed), "Nj orth", and the index headwords "Hröpt", "Thör", "Týr". Not mentions: four index headwords that begin "Thör'-" (Thora twice, Thorin, Thorir) and the piece "Hel-" of "Helgakvitha" at a line end (scan p. 335). All are flagged.
- **Misses found by the probes and fixed.** The kennings "the brother of Byleist" and "Beli's fair slayer"; the search for like phrases added the others above.
- **Known and not found.** One speaker label "Frey] a spake" (scan p. 201). The label "Frey j a spake" (five times) is recorded as a recognition form.
- **Ambiguous forms.** "Hel": the goddess and her realm, all 36 hits flagged. "Bragi": the god, a hero, a skald. "Hor": Othin, once a dwarf. "Thund": Othin, once a river. "Utgartha Loki": the giant of Snorri's story, recorded only so that these three hits are flagged.
- **Unsure forms.** "Rig" (35 hits): the old annotator says Rig is Heimdall, Bellows doubts it; the index prints "Rig, Heimdall (?)". "Hlin" (Frigg, "apparently"). "Lothur" (Loki, "apparently an older name"). "Rani" (Othin, "presumably").
- **Absent.** None.

Recall probes:

- `poetic-edda` scan p. 54: Voluspo 31 to 33 with notes: every mention marked (Herjan, Heerfather, Othin, Baldr, Frigg). No miss.
- `poetic-edda` scan p. 192: The introductory prose of the Lokasenna and its notes: all eleven of the fourteen gods named there are marked. "Frlgg" was found only by the tolerant search and is now a listed recognition error.
- `poetic-edda` scan p. 62: Voluspo 51 to 53 with notes. Missed: the kennings "the brother of Byleist" (Loki) and "Beli's fair slayer" (Freyr); both are now forms, with the other kennings the search for like phrases turned up (son of Laufey, Laufey's son, son of Jorth, husband of Sif, Sif's husband, Sif's mate, Allfather). "The joy of Frigg" (Othin) is not recorded: it is found as a mention of Frigg.

| God | Forms (hits) | Hits: sure / to read | Verification | Notes |
|---|---|---|---|---|
| norse/odin | Othin (408), Odin (1), Allfather (3) *epithet*, Valfather (6) *epithet*, Heerfather (11) *epithet*, Sigfather (4) *epithet*, Ygg (11) *epithet*, Hropt (6) *epithet*, Hroptatyr (4) *epithet*, Herjan (6) *epithet*, Bolverk (7) *epithet*, Gagnrath (7) *epithet*, Vegtam (6) *epithet*, Grimnir (11) *epithet*, Harbarth (40) *epithet*, Hnikar (7) *epithet*, Fjolnir (4) *epithet*, Feng (3) *epithet*, Veratyr (2) *epithet*, Vithrir (5) *epithet*, Tveggi (2) *epithet*, Sigtyr (2) *epithet*, Sithgrani (1) *epithet*, Hor (13) *epithet, ambiguous*, Thund (8) *epithet, ambiguous*, Rani (3) *epithet, unsure*, Harbartli (1) *epithet, ocr*, Sitkgrani (1) *epithet, ocr* | 559 / 28 | known: poetic-edda p. 43 — The index of proper names (scan pp. 599 to 635) lists printed p. 3 under "Oth'-in, chief of the gods"; printed page + 40 = scan page. Voluspo, stanza 1: "Thou wilt, Valfather", with the note "Valfather: Othin, chief of the gods".; known: poetic-edda p. 108 — The index of proper names (scan pp. 599 to 635) lists printed p. 68 under "Oth'-in, chief of the gods"; printed page + 40 = scan page. The introduction to the Vafthruthnismol: Othin seeks out the giant.; known: poetic-edda p. 161 — The index of proper names (scan pp. 599 to 635) lists printed p. 121 under "Oth'-in, chief of the gods"; printed page + 40 = scan page. The introduction to the Harbarthsljoth: Thor and the ferryman Harbarth.; sample (seed 7): 5 of 5 confirmed |  |
| norse/thor | Thor (213), Hlorrithi (15) *epithet*, Vingthor (7) *epithet*, Vingnir (4) *epithet*, Veur (4) *epithet*, Asathor (3) *epithet*, son of Jorth (2) *epithet*, husband of Sif (1) *epithet*, Sif's husband (2) *epithet*, Sif's mate (2) *epithet* | 253 / 5 | known: poetic-edda p. 161 — The index of proper names (scan pp. 599 to 635) lists printed p. 121 under "Thör, a god"; printed page + 40 = scan page. The introduction to the Harbarthsljoth.; known: poetic-edda p. 214 — The index of proper names (scan pp. 599 to 635) lists printed p. 174 under "Thör, a god"; printed page + 40 = scan page. The Thrymskvitha, stanza 1: "Wild was Vingthor when he awoke".; known: poetic-edda p. 180 — The index of proper names (scan pp. 599 to 635) lists printed p. 140 under "Thör, a god"; printed page + 40 = scan page. The Hymiskvitha: Thor and Tyr go to Hymir. |  |
| norse/frigg | Frigg (43), Hlin (3) *epithet, unsure*, Trigg (1) *ocr*, Frlgg (1) *ocr* | 45 / 3 | known: poetic-edda p. 54 — The index of proper names (scan pp. 599 to 635) lists printed p. 14 under "Frigg, a goddess"; printed page + 40 = scan page. Voluspo 33 to 34: Frigg weeps for Baldr.; known: poetic-edda p. 108 — The index of proper names (scan pp. 599 to 635) lists printed p. 68 under "Frigg, a goddess"; printed page + 40 = scan page. Vafthruthnismol: Othin asks Frigg for counsel.; known: poetic-edda p. 192 — The index of proper names (scan pp. 599 to 635) lists printed p. 152 under "Frigg, a goddess"; printed page + 40 = scan page. The introductory prose of the Lokasenna lists the gods at Ægir's feast. |  |
| norse/freyja | Freyja (67), Freyia (1), Frey j a (5) *ocr* | 73 / 0 | known: poetic-edda p. 50 — The index of proper names (scan pp. 599 to 635) lists printed p. 10 under "Frey'-ja, a goddess"; printed page + 40 = scan page. Voluspo 21 to 25 and the notes on the war with the Wanes.; known: poetic-edda p. 215 — The index of proper names (scan pp. 599 to 635) lists printed p. 175 under "Frey'-ja, a goddess"; printed page + 40 = scan page. Thrymskvitha: Thor and Loki ask Freyja for the feather-dress.; known: poetic-edda p. 257 — The index of proper names (scan pp. 599 to 635) lists printed p. 217 under "Frey'-ja, a goddess"; printed page + 40 = scan page. The introduction to the Hyndluljoth: Freyja and Ottar. |  |
| norse/freyr | Freyr (71), Beli's slayer (1) *epithet*, Beli's fair slayer (1) *epithet* | 73 / 0 | known: poetic-edda p. 62 — The index of proper names (scan pp. 599 to 635) lists printed p. 22 under "Freyr, a god"; printed page + 40 = scan page. Voluspo 53: "Beli's fair slayer"; the note names Freyr.; known: poetic-edda p. 147 — The index of proper names (scan pp. 599 to 635) lists printed p. 107 under "Freyr, a god"; printed page + 40 = scan page. The Skirnismol: Freyr sends Skirnir to Gerth.; known: poetic-edda p. 205 — The index of proper names (scan pp. 599 to 635) lists printed p. 165 under "Freyr, a god"; printed page + 40 = scan page. Lokasenna 43: "Ingunar-Freyr".; sample (seed 7): 5 of 5 confirmed |  |
| norse/loki | Loki (179), Lopt (7) *epithet*, Lægjarn (1) *epithet*, Lothur (3) *epithet, unsure*, brother of Byleist (4) *epithet*, son of Laufey (4) *epithet*, Laufey's son (2) *epithet*, Utgartha Loki (3) *ambiguous*, Lokl (1) *ocr*, Lotliur (1) *epithet, unsure, ocr*, Lœgjarn (1) *epithet, ocr* | 199 / 8 | known: poetic-edda p. 56 — The index of proper names (scan pp. 599 to 635) lists printed p. 16 under "Lok'-i, a god"; printed page + 40 = scan page. Voluspo 35: Loki bound, Sigyn by his side.; known: poetic-edda p. 191 — The index of proper names (scan pp. 599 to 635) lists printed p. 151 under "Lok'-i, a god"; printed page + 40 = scan page. The introduction to the Lokasenna.; known: poetic-edda p. 215 — The index of proper names (scan pp. 599 to 635) lists printed p. 175 under "Lok'-i, a god"; printed page + 40 = scan page. Thrymskvitha: Loki flies to Thrym. |  |
| norse/baldr | Baldr (61), Baldrs (15) | 76 / 0 | known: poetic-edda p. 54 — The index of proper names (scan pp. 599 to 635) lists printed p. 14 under "Baldr, a god"; printed page + 40 = scan page. Voluspo 32 to 33: the death of Baldr.; known: poetic-edda p. 55 — The index of proper names (scan pp. 599 to 635) lists printed p. 15 under "Baldr, a god"; printed page + 40 = scan page. The notes on the death of Baldr.; known: poetic-edda p. 237 — The index of proper names (scan pp. 599 to 635) lists printed p. 197 under ""Baldrs Draumar" in the list of contents (printed p. 195 for the poem)"; printed page + 40 = scan page. The poem Baldrs Draumar. |  |
| norse/tyr | Tyr (23) | 23 / 1 | known: poetic-edda p. 58 — The index of proper names (scan pp. 599 to 635) lists printed p. 18 under "Týr, a god"; printed page + 40 = scan page. The note on Voluspo 39 to 40: the chaining of Fenrir cost Tyr his hand.; known: poetic-edda p. 180 — The index of proper names (scan pp. 599 to 635) lists printed p. 140 under "Týr, a god"; printed page + 40 = scan page. Hymiskvitha: Tyr speaks of the kettle.; known: poetic-edda p. 203 — The index of proper names (scan pp. 599 to 635) lists printed p. 163 under "Týr, a god"; printed page + 40 = scan page. Lokasenna 37 to 40: Tyr and Loki. |  |
| norse/heimdall | Heimdall (51), Rig (35) *epithet, unsure*, HeimdalPs (1) *ocr*, Hcimdall (1) *ocr* | 53 / 35 | known: poetic-edda p. 43 — The index of proper names (scan pp. 599 to 635) lists printed p. 3 under "Heim'-dall, a god"; printed page + 40 = scan page. Voluspo 1: "Heimdall's sons".; known: poetic-edda p. 52 — The index of proper names (scan pp. 599 to 635) lists printed p. 12 under "Heim'-dall, a god"; printed page + 40 = scan page. Voluspo 27: the horn of Heimdall.; known: poetic-edda p. 218 — The index of proper names (scan pp. 599 to 635) lists printed p. 178 under "Heim'-dall, a god"; printed page + 40 = scan page. Thrymskvitha 14: Heimdall's counsel. |  |
| norse/njord | Njorth (42) | 42 / 1 | known: poetic-edda p. 118 — The index of proper names (scan pp. 599 to 635) lists printed p. 78 under "Njorth, a Wane"; printed page + 40 = scan page. Vafthruthnismol 38 to 39: whence Njorth came.; known: poetic-edda p. 201 — The index of proper names (scan pp. 599 to 635) lists printed p. 161 under "Njorth, a Wane"; printed page + 40 = scan page. Lokasenna 33 to 36: Njorth and Loki.; sample (seed 7): 5 of 5 confirmed |  |
| norse/idun | Ithun (13) | 13 / 0 | known: poetic-edda p. 142 — The index of proper names (scan pp. 599 to 635) lists printed p. 102 under "Ith'-un, a goddess"; printed page + 40 = scan page. The note on Bragi in the Grimnismol names Ithun, his wife.; known: poetic-edda p. 197 — The index of proper names (scan pp. 599 to 635) lists printed p. 157 under "Ith'-un, a goddess"; printed page + 40 = scan page. Lokasenna 16 to 18: Ithun speaks.; sample (seed 7): 5 of 5 confirmed |  |
| norse/bragi | Bragi (27) *ambiguous* | 0 / 27 | known: poetic-edda p. 142 — The index of proper names (scan pp. 599 to 635) lists printed p. 102 under "Brag'-i, a god"; printed page + 40 = scan page. Grimnismol 44: "Bragi of skalds".; known: poetic-edda p. 195 — The index of proper names (scan pp. 599 to 635) lists printed p. 155 under "Brag'-i, a god"; printed page + 40 = scan page. Lokasenna 8 to 15: Bragi and Loki.; sample (seed 0): 20 of 27 confirmed — All 27 hits were read, not a draw. Twenty name the god. Five are Bragi the brother of Sigrun (scan pp. 360 to 361), one is the skald Bragi Boddason (scan p. 142), one is the gloss "Bragi's Wood" of the place Bragalund (scan p. 356). The form stays flagged ambiguous. |  |
| norse/hel | Hel (33) *ambiguous* | 0 / 36 | known: poetic-edda p. 57 — The index of proper names (scan pp. 599 to 635) lists printed p. 17 under "Hel, goddess of the dead"; printed page + 40 = scan page. The notes on Voluspo 38 to 39: "the goddess Hel".; known: poetic-edda p. 236 — The index of proper names (scan pp. 599 to 635) lists printed p. 196 under "Hel, goddess of the dead"; printed page + 40 = scan page. Baldrs Draumar 2 to 3: "the house so high of Hel". |  |
| norse/skadi | Skathi (18) | 18 / 0 | known: poetic-edda p. 130 — The index of proper names (scan pp. 599 to 635) lists printed p. 90 under "Skath'-i, a goddess"; printed page + 40 = scan page. Grimnismol 11: Thrymheim, where Skathi dwells.; known: poetic-edda p. 207 — The index of proper names (scan pp. 599 to 635) lists printed p. 167 under "Skath'-i, a goddess"; printed page + 40 = scan page. Lokasenna 49 to 52: Skathi and Loki. |  |
