# The sources, as the harvest meets them

Which sources cover a pantheon is in `docs/SOURCES.md` ("Covers"); the quirks of each edition are in `docs/CONTENT-GUIDE.md`, section 2, and in `sources/passages/checks/`. This file adds only how to harvest them.

`find.ts --content text` keeps to the work itself; `--content notes` shows the editor's pages. A footnote on a page of the work counts as `text`: tell it apart by eye.

## Harvested for claims

| Source                    | Pantheon     | How                                                                                                                                                                                                                                                                                                                                                  |
| ------------------------- | ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hesiod`, `homeric-hymns` | Greek        | Read the _Theogony_ whole for a god's family; a hymn to the god whole. The Greek is noise: count lines on the page image if a number matters                                                                                                                                                                                                         |
| `iliad`, `odyssey`        | Greek        | Most hits are formulas. Work book by book; read whole the scenes in which the god acts, speaks or is spoken of at length                                                                                                                                                                                                                             |
| `apollodorus`             | Greek        | Only the upper part of the English pages is Apollodorus. The long footnotes are Frazer's                                                                                                                                                                                                                                                             |
| `aeneid`                  | Roman        | Scenes in which the god acts or is prayed to; rites and temples in Italy. The lines of an English page are those of the Latin page it faces, give or take two                                                                                                                                                                                        |
| `fasti`                   | Roman        | The main source for worship and festivals: read the days that concern the god whole, with the date. The numbers in the English margin count printed lines, not verses                                                                                                                                                                                |
| `metamorphoses`           | Roman, Greek | One printed name serves both gods (hits are `shared`). Record as printed; say in `note` where the scene is set and whether the poet speaks of Rome. Which page a story belongs to is decided by the guide's section 8, not here                                                                                                                      |
| `livy`                    | Roman        | Book 1 only: temples, vows, rites and who founded them                                                                                                                                                                                                                                                                                               |
| `plutarch`                | Roman        | **Not harvested for now**: the scan is a reprint of 1959 and is not quoted until the owner decides (guide, section 17, point 29). Name it in the report as missing, and mark nothing `notKnown` that Plutarch may cover                                                                                                                              |
| `poetic-edda`             | Norse        | Address: poem and stanza. Most poems are speech: say in `note` who speaks. A poem in the god's own mouth is read whole. Stanza numbers also open Bellows's notes at the foot of the page: those are his                                                                                                                                              |
| `prose-edda`              | Norse        | Never alone: see "The cross-check"                                                                                                                                                                                                                                                                                                                   |
| `saxo`, `heimskringla`    | Norse        | Histories: they tell of gods as men and kings. Record what they say as it stands. In the _Heimskringla_ only the _Ynglinga Saga_ has an address: read it whole (46 pages) and skip the later sagas. Not every "old man" in Saxo is named: read around the hits                                                                                       |
| `edition-notes`           | all          | Has no name map: search the volume of the edition with `--content notes`, and take the footnotes the other agents reported. One file for all volumes: `work` is the volume, `passage` the printed page (`work: poetic-edda`, `passage: "p. 129"`). Keep facts about the text and the names; leave theories of the editor out, or mark them in `note` |
| `smith`                   | Greek, Roman | Read the god's own article whole, and the articles of the relatives it names only as far as they speak of the god. The rest stays `partial`. The address is the headword. Put the ancient passages Smith names into `note`. What he gives as opinion goes under `other`, with a note                                                                 |
| `bulfinch`                | all          | A retelling: keep what group A does not say. Roman names stand for Greek gods                                                                                                                                                                                                                                                                        |
| `hyginus`                 | Greek, Roman | Latin. `says` is your own close English summary; quotes are the Latin as stored; note every uncertain reading. Shared with the Greek god: if `evidence/greek/<counterpart>/hyginus.yaml` exists, use it to find the fables, then read them yourself                                                                                                  |
| `juengere-edda`           | Norse        | German in Fraktur, badly recognised (long s as "f", K as "R"). As for Hyginus. **Genzmer's stanzas are excluded** (below)                                                                                                                                                                                                                            |

## Not harvested

- `iliada`, `odyseja`, `eneida`, `przemiany`, `edda-lelewel`: they supply Polish quotes only (guide, section 2, rule 8). The Drafter looks a passage up when a quote is chosen.
- `originals`: read beside the translation when a word is in doubt; an address can be added to an entry (`original`, in `evidence/README.md`, rule 3).

## The cross-check of `prose-edda`

Guide, section 2, rule 7. For every passage you keep from `prose-edda`:

1. Find the same passage in `juengere-edda`: `gylfe` against `gylfaginning`, `brage` and `poetical-diction` against `skaldskaparmal`. The chapter numbers are often the same or close: compare the content, never the number alone.
2. Write the result at the start of `note`, in one of these forms:
   - `Cross-check: juengere-edda gylfaginning 20 (scan page 76) agrees.`
   - `Cross-check: juengere-edda gylfaginning 20 (scan page 76) disagrees: …` with both readings;
   - `Cross-check: not found in juengere-edda.`
3. List every disagreement and everything not found in the report. The page does not use Anderson's reading there; the owner is asked.

## Genzmer's stanzas in `juengere-edda`

Excluded by the owner (guide, section 17, point 26): never quoted, translated or used as evidence. They are the stanzas that a footnote refers to "Thule 1" or "Thule 2"; the stanza on printed page 49; stanzas 13–16, 58, 59, 73–75 of "Die Dichtersprache" (part 2) and 100–102 of the "Strophenverzeichnis" (part 3). The prose is Neckel's and stays in use. When you cannot tell whose a stanza is, leave it out.
