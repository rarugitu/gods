# Content format

How the content of the site is stored: one YAML file per page, holding every language of that page, with a citation on every sentence about mythology.

This file describes the format. How pages are *written* (lengths, tone, names, citation style) is in [`CONTENT-GUIDE.md`](CONTENT-GUIDE.md). The rules behind both are in [`PRD.md`](PRD.md), section 7.

**The examples here are invented.** Testus, Testia, the Mock Mountain and the books that describe them exist in no mythology and no library. They are the fixtures of the tests (`tests/unit/fixtures/content/sample/`), where each example can be read in full.

## 1. Aims

- **Data, not code.** Pantheons, languages, domains, kinds of relation and every other list are data files. A fourth pantheon or a third language takes data files and content, and no change to the code (section 12).
- **One sentence per item.** Every sentence has its own id, its text in each language and its citations. Review sheets, the pre-check and the translation all work sentence by sentence.
- **Readable changes.** A change to one sentence is a change to a few lines of one file, which reads well on GitHub.
- **Strict.** An unknown key, a missing text, a reference that leads nowhere: each is an error with the file, the line and what was expected.
- **Approved text cannot change unnoticed, and neither can the passage it was approved against.** An approval stores a fingerprint of what the reader sees and, in the default language, of the evidence of every citation (section 10).

## 2. Files, ids and addresses

```
content/
  data/                       the lists (section 4)
  gods/<pantheon>/<id>.yaml   god and group pages (section 6)
  glossary/<id>.yaml          glossary entries (section 7)
  images/<id>.yaml            image records, each with its image file next to it (section 8)
  pages/<id>.yaml             plain pages (section 9)
  quizzes/<id>.yaml           quizzes (section 14)
```

An **id** is lower-case letters and digits in words joined by single hyphens, starting with a letter: `zeus`, `mock-mountain`, `s1`. Ids are the same in every language and are never translated.

Every file states its own `id`, and it must be the file's name. A god page also states its `pantheon`, which must be its folder. So a copied file cannot keep the wrong identity unnoticed.

| File | Key | Address of the page |
|---|---|---|
| `content/gods/greek/apollo.yaml` | `greek/apollo` | `/<lang>/greek/apollo/` |
| `content/gods/roman/apollo.yaml` | `roman/apollo` | `/<lang>/roman/apollo/` |
| `content/glossary/mock-mountain.yaml` | `glossary:mock-mountain` | `/<lang>/glossary/#mock-mountain` |
| `content/images/testus-statue.yaml` | `image:testus-statue` | none |
| `content/pages/about.yaml` | `page:about` | by its `place` (section 9) |
| `content/data/sources-page.yaml` | `data:sources-page` | `/<lang>/sources/` |
| `content/data/people.yaml` | `data:people` | none |
| `content/quizzes/testian.yaml` | `quiz:testian` | `/<lang>/quiz/testian/` (section 14) |

The **key** names a file among all content. The pantheon is part of a god's key, so the two Apollos do not clash. Addresses start with the language code and are otherwise the same in every language, so the language switch stays on the same page. The site puts its address prefix (`/gods`) in front.

Three things follow, and the format check enforces them: no pantheon and no plain page with its own address may have the id `glossary`, `sources`, `gods`, `search` or `quiz`, which are the addresses of pages the site makes itself, and no such plain page the id of a pantheon; no glossary entry and no source may have the id `main`, which every page uses itself; file names are ids followed by `.yaml`.

## 3. Writing the YAML

- YAML 1.2. `no`, `yes` and `on` are ordinary words, and a date such as `2026-12-23` is text.
- Put a text in quotes when it starts with `[`, `{`, `*`, `"`, `'` or `&`, when it holds `: ` or ` #`, and when it is only digits (`passage: "453"`). A sentence that starts with a reference is the usual case: `en: "[[testia|Testia]] counts the trials."`
- Anchors and aliases (`&name`, `*name`) are not used. Neither are tags (`!name`): a value is what it looks like.
- A key appears once in a map. Unknown keys are errors.
- An empty list is an error: leave the key out when there is nothing to list.
- Every text is stored in Unicode form NFC, without white space at its ends. The loader brings texts into that form, so trailing spaces never matter.
- A text holds no control character (YAML lets one in only through an escape such as `"\x01"`). Line breaks and tabs are the exception.
- Comments (`# …`) are welcome. Nothing reads them.

## 4. Data files

All in `content/data/`. Every label is given in **every** language of `languages.yaml`; a missing one is an error. Except where an `order` is named, the order of a file is the display order.

### `languages.yaml`: the languages of the site

```yaml
en:
  name: English # the language's own name for itself
  default: true # exactly one: the language pages are drafted in and claims are reviewed in (section 10), and the fallback of the bare address
pl:
  name: Polski
```

The keys are BCP 47 codes. They are the first part of every address and the keys of every text.

### `pantheons.yaml`

```yaml
roman:
  name: { en: Roman, pl: rzymski } # short label, an adjective
  mythology: { en: Roman mythology, pl: Mitologia rzymska }
  gods: { en: Roman gods, pl: Bogowie rzymscy }
  order: 2 # position in lists; lower comes first; no two alike
  accent: accent-roman # the name of the accent colour among the design values
  sections: [worship, festivals] # optional: kinds of section that belong to this pantheon's page template
  familyNote: # optional: a remark on its sources, shown under its family tree; nothing about the gods, which would need a citation
    en: A text quoted in a modern book has the rank of that book.
    pl: Tekst przytoczony w nowożytnej książce ma rangę tej książki.
```

The key is the pantheon's id: the folder of its pages and the second part of their addresses.

### `domains.yaml`, `glossary-kinds.yaml`, `foreign-languages.yaml`

```yaml
sky:
  label: { en: Sky, pl: Niebo }
```

- `domains.yaml`: what a god can be the god of, for the page and the filters. Kept short; a domain is added when a page needs it. Beside its `label`, each has `means`: one line that says what it covers.
- `glossary-kinds.yaml`: `being`, `person`, `place`, `object`, `event`.
- `foreign-languages.yaml`: language tags for names and words that are in no language of the site (`grc`, `la`, `non`). The key is a BCP 47 tag; a script can be part of it (`grc-Latn`). The site marks such words with the tag in the HTML. The codes of `languages.yaml` are valid tags too.

### `relations.yaml`: kinds of relation

```yaml
parent:
  label: { en: Parents, pl: Rodzice } # the heading over relatives of this kind
  inverse: child # the same relation seen from the other side
child:
  label: { en: Children, pl: Dzieci }
  inverse: parent
  otherParent: consort # only on the kind that leads to a child: the kind that `otherParent` of such a relative names
sibling:
  label: { en: Siblings, pl: Rodzeństwo }
  inverse: sibling # a kind may be its own inverse
```

Two kinds that are each other's inverse must name each other.

### `people.yaml`: the people without a page

Whom the pages name as relatives, and who have no page and no glossary entry. The list gives each of them one id: two pages mean the same person by the same `ref`, and two people of one name stay two.

```yaml
people:
  testian/protos: # the key their page would have
    name: { en: Protos, pl: Protos } # as every page prints it
    is: unnamed # optional: `group` (several under one name) or `unnamed` (the sources give no name)
    distinct: The father of Testus; not the river of that name. # optional: who this is, where a name is used twice
    relatives: # optional: relations that no page can hold, those to another person of the list first of all
      - id: protos-father # unique in the file
        kind: parent
        name: { en: Archos, pl: Archos }
        ref: testian/archos # needed here, and with its pantheon
        cites: [ … ]
        check: { … }
checked: { … } # section 10
approvals: { … }
```

- A relative refers to such a person as to a page: `ref: protos`, or `ref: testian/protos` from another pantheon. The site shows plain text. When the person gets a page, the entry leaves the list and no `ref` changes.
- The list holds the main version only: a relation in it has no `variant`. A relation to a god with a page stands on that page, not here.
- The file is checked, stamped and approved like a page, under the key `data:people`.
- A root without the file has no such list, and the rules that need one do not run.

### `licences.yaml`, `sections.yaml`

```yaml
# licences.yaml: what an image's licence may be
cc0:
  label: { en: CC0 1.0, pl: CC0 1.0 }
  url: https://creativecommons.org/publicdomain/zero/1.0/ # optional

# sections.yaml: kinds of section besides summary, myths and variants
worship:
  title: { en: Worship, pl: Kult }
```

### `source-groups.yaml` and `sources.yaml`: how citations are printed

[`SOURCES.md`](SOURCES.md) stays the one list of sources: their ids, their order and their groups are read from it. These two files add only what a page needs to *print* a citation in each language.

```yaml
# source-groups.yaml: one entry per group of SOURCES.md
C:
  label: { en: "Works in other languages, in our own translation", pl: "…" }
  ourTranslation: true # we translate these sources ourselves
```

```yaml
# sources.yaml: one entry per source that is cited
testament: # a source id of SOURCES.md
  author: { en: Testor, pl: Testor } # optional
  works: # for a source that holds several works
    trials:
      title: { en: The Trials, pl: Próby }
    lamps:
      title: { en: The Lamps, pl: Lampy }
  translator: Translator # optional; printed after "trans." / "przeł."
  language: en # the language of the translation, by its code in languages.yaml; stands beside "translator"
  otherTranslators: # optional; the parts of the source that someone else translated
    - work: lamps # needed when the source holds several works
      passages: "3–4" # an address or a list of addresses, as a citation writes it
      translator: Another
handbook:
  author: { en: Mock, pl: Mock }
  title: { en: Handbook of Invented Gods, pl: Handbook of Invented Gods } # for a source that is one work
```

A citation is printed as *author, title, work, passage, translator, language of the translation*, each part where the entry has it: "Testor, *The Trials* 1, trans. Translator". The rules of the line (`formatCitation`):

- The title of a work is set off, in italics on the site. A work of a source that has a `title` of its own is a part of that book (a poem of a collection) and is printed plain after the title: "*Collected*, Part 3".
- The passage is printed in the words of the source's address scheme, in the language of the page: `11 p. 284` is "book 11, p. 284" and „pieśń 11, s. 284” (`CONTENT-GUIDE.md`, section 11). A named part of a volume (`edition-notes`: `iliada-1 preface`) is printed under the heading it has in the book. An address whose scheme has no words stays in figures, in its canonical form, and a passage without a scheme, or not an address of it, is printed as it is stored. One that opens with a number follows the title after a space ("*The Trials* 1"); any other follows after a comma ("*Ballada o próbach*, stanza 1").
- The translator follows the word for "translated by", which is an interface text of the site (`notes.translatedBy`: "trans.", „przeł.”). It is **the translator of the passage cited**: the one of `otherTranslators` whose `passages` hold it, and `translator` everywhere else. A citation that runs over a boundary names both, in the order of the text: "*Eneida* 9.800–10.5, trans. Dmochowski, Jakubowski".
- The language of the translation follows in brackets when it is not the language of the page: "trans. Siemieński (Polish)", „przeł. Evelyn-White (ang.)”. The short word is an interface text (`notes.languages`, one for every other language of the site). The format check refuses a `language` that is no language of the site, one without a `translator`, and one that the source's row in `SOURCES.md` does not name.
- One pair of brackets closes the line. Under a quote in our own translation the mark joins the language there: „przeł. Evelyn-White (ang.; cytat w przekładzie własnym)”.

A source needs its entry before the first page cites it. An entry needs at least one of `author`, `title` and `works`. For the listed sources the work ids are those of the passage schemes (`sources/passages/schemes.json`); a test compares the two files (`tests/unit/review-data.test.ts`).

**A source with more than one translator.** `passages` compares numbers level by level, and an address of fewer levels holds everything below it: `10–12` is books 10 to 12 of the *Eneida*, `p. 33–45` is thirteen pages. The format check refuses an entry without a main `translator`, a work the source does not have, passages it cannot read, and two parts that overlap; and a citation whose passage it cannot read in a source that has `otherTranslators`, because its translator cannot be told. A test compares every name that is printed with the translators the passage indexes record. Two sources use it: `eneida` (books 10–12: Jakubowski) and `edda-lelewel` (`ed-1828`, pp. 33–45: Brodziński, by the owner's decision, although the next poem, which is Lelewel's, begins at the foot of p. 45: quote that one from p. 46 on).

**What an entry cannot say.** Who edited one volume among the editors' notes, and who wrote an article of a dictionary. A citation names neither (`CONTENT-GUIDE.md`, sections 11 and 17); each needs an extension of this file's format and is not built.

### `sources-page.yaml`: the texts of the Sources page

The page `/<lang>/sources/` prints the rows of [`SOURCES.md`](SOURCES.md) in their order. That file stays the authority, and it is written in one language. This one holds what the page needs besides. It is optional: without it the site has no Sources page. Its format and its rules are in `tools/lib/sources-page.ts`.

```yaml
writtenIn: en # the language of SOURCES.md: its own words are printed there and never repeated here
title: { en: Sources, pl: Źródła } # the heading of the page and the name of the links to it
limits: { died: 1955, published: 1930 } # the last years the public-domain rule allows
intro: # before the list
  - title: { en: "…", pl: "…" } # optional
    text: # paragraphs
      - { en: "… died in {diedLimit} or earlier …", pl: "…" }
notes: [ … ] # after the list, in the same form
basis:
  dates: { en: "… {died} … {published} …", pl: "…" } # {died}, {published}: the last years of the row
  own: # for a source whose row does not give both years, or that needs more words
    smith: { en: "…", pl: "…" }
providers: { archive.org: Internet Archive, polona: Polona }
languages:
  Latin: { tag: la, label: { pl: łaciński } } # a name in the column "Language"
cells: # the translation of every other cell, under the words of the cell
  "Homer, *Iliad*":
    pl: "Homer, *Iliada*"
```

**A cell of `SOURCES.md` that changes has no translation any more**, and the format check and every build stop until it has one: the page cannot go on saying the old thing. An entry for a cell that is no longer there is an error too. A translation has the numbers of its cell and names the same people with their years, the author and title are those of `sources.yaml`, and a number in any other text of the file must stand in `SOURCES.md`. No source may break the limits. The names of pantheons come from `pantheons.yaml`; a cell that only names people and years needs no translation.

`tools/check/sources-page.ts` then compares the built page with `SOURCES.md`, row by row: every source, order, rank, title, translator, year and link, and the heading of the group each source stands under.

**The file is checked and approved like a plain page**, under the key `data:sources-page`: it may carry `flags`, `checked` and `approvals` (section 10), and the page is public only when it is approved in every language. Until then the footer and the start page leave it out, and `page:sources` shows its plain words. The other data files carry no approval.

## 5. Texts, sentences and citations

### Texts in every language

A text that readers see is a map from language code to text:

```yaml
name:
  en: Testus
  pl: Testus
```

**A file holds every text of a language, or none of them.** A page drafted in English has only `en` texts and passes the format check; it is reported as "not written in pl yet". Once one `pl` text is there, every text of the file needs its `pl`. A half-translated page is an error.

A few texts are often the same in every language (the address of a passage, a creator's name). They may be written once, as plain text, or per language:

```yaml
passage: "1–2"
passage: { en: stanza 1, pl: strofa 1 }
```

### Claims

The text of a page is a list of **claims**. A claim is one sentence:

```yaml
- id: s2 # stable; unique in the file; never reused for another sentence
  text: # one line per language
    en: He keeps the lamp on the [[glossary:mock-mountain|Mock Mountain]], and his sister [[testia|Testia]] counts the trials.
    pl: Strzeże lampy na [[glossary:mock-mountain|Górze Atrap]], a jego siostra [[testia|Testia]] liczy próby.
  cites: # at least one citation …
    - source: testament
      work: trials
      passage: "1"
      volume: testament-1
      pages: [1]
      quotes:
        - text: Testia his sister counted the trials, and none was lost.
  check: { … } # the pre-check's verdict (section 10)
  flags: [ … ] # doubts to be settled (section 10)
```

A sentence that says nothing about mythology (it only points to another page, say) carries the reason instead of citations:

```yaml
- id: s4
  text:
    en: "The Mockish people knew him too: see [[mockish/testus|the Mockish Testus]]."
    pl: "Znał go także lud atrap: zobacz [[mockish/testus|Testusa atrapowego]]."
  exempt: Navigation. The pairing itself is cited under the relatives.
```

A claim has `cites` or `exempt`, never both and never neither. (On a plain page about the site itself, neither is needed: section 9.)

### Inline marks

A sentence may hold four marks. They do not nest.

| Mark | Meaning | Shown as |
|---|---|---|
| `[[target\|words]]` | A reference to a page, an entry or an outside address | A link with these words when the target exists, is written in the reader's language and may be shown; the plain words otherwise |
| `{{tag\|words}}` | Words in another language, with their tag | The words, marked with the language in the HTML |
| `*words*` | The title of a work | Emphasis |
| `\[` `\]` `\{` `\}` `\*` `\|` `\\` | A plain character | The character |

Targets:

| Target | Points to |
|---|---|
| `greek/zeus` | The god or group page `content/gods/greek/zeus.yaml` |
| `zeus` | The same, in the pantheon of the file the sentence is in. Only in a god or group page and in the introduction of a pantheon |
| `glossary:typhon` | A glossary entry |
| `page:about` | A plain page |
| `page:sources`, `page:glossary` | The Sources page and the glossary, which the site makes itself: a link while the build has the page, the plain words otherwise. The Sources page is there only when it is approved. No plain page can have one of these ids |
| `https://…` | An outside address |

**The words are always given**, because they are what the reader sees: the name in the right case (`[[testus|Testusa]]`), or other words entirely. So a page **may name a god who has no page yet**: `[[nulla|Nulla]]` shows "Nulla" as plain text today and becomes a link on the day `nulla.yaml` exists, with no change to this file. The format check lists such references as notes ("does not exist yet"), not as problems; a mistyped id shows up in that list. The pantheon of a target must exist.

A single `[` or `]` is a plain character, which the square brackets of quotes rely on. Names, titles, labels and alt texts are plain: marks in them are errors.

### Citations

```yaml
cites:
  - source: testament # a source id of SOURCES.md
    work: trials # a work of that source, from data/sources.yaml; needed when the source holds several
    passage: "1–2" # where in the work, as an address of the source's scheme (below)
    volume: testament-1 # the volume of the source library (sources/library/)
    pages: [1] # scan page indexes in that volume, from 0, rising
    quotes: # optional
      - text: >- # word for word, as the STORED text of the volume has it
          Testus was the first of the sample gods, and he kept
          the lamp of trials upon the Mock Mountain.
        page: 1 # optional: the one scan page it is on, when the citation names several
        shown: # optional: the languages whose pages show this quote
          en: {} # as it stands
          pl: # in other words:
            text: Testus był pierwszym z bogów prób i strzegł lampy prób na Górze Atrap.
            ours: true # our own translation; the page marks it as ours
```

What is stored and what is derived:

| Part of "Testor, *The Trials* 1–2, trans. Translator" | Comes from |
|---|---|
| The source and its rank | `source`, looked up in `SOURCES.md` |
| Author, title of the work | `data/sources.yaml`, by `source` and `work`, in the language of the page |
| Translator | `data/sources.yaml`, by `source`, `work` and `passage` |
| The language of the translation, on a page in another language | `language` in `data/sources.yaml` |
| The passage | `passage`, in the words of the address scheme (`sources/passages/schemes.json`), in the language of the page |
| The scan page, for the review sheet and the quote check | `volume` and `pages` |
| "our translation" after the note of a statement | A statement all of whose sources are in a group with `ourTranslation: true` (`data/source-groups.yaml`): `restsOnOurTranslation` |
| "our translation" after a shown quote | `ours: true` on what the language shows of the quote, from a source in a group with `ourTranslation: true` |
| "quote in our translation" after a shown quote | `ours: true`, from any other source: a published translation in another language |

**The passage is an address.** Every listed source has an address scheme (`sources/PASSAGES.md`), and `passage` is written in the scheme's canonical form: `"453–506"`, `"1.6.1–3"`, `"11 p. 284"`, `Zeus`. For a source with several works the work stands in `work` and not in the passage. The content check reads the passage of the default language, looks it up in the passage index as it is written and then with the work in front of it, and compares the scan pages it finds with `pages`. Every passage of a list must exist and sit on one of the cited pages, and both ends of a range must be passages the index holds. The original text of a work is cited as the translated work (`source: originals`, `work: theogony`, `passage: "453–506"`): the check finds the source that prints that work with its original and looks up `hesiod theogony 453–506`. An address in the canonical form is the same in every language, so it is written once, as plain text; the per-language form is for a source without a scheme, as in the fixtures. The site prints the address in words, in the language of the page ("book 11, p. 284", „pieśń 11, s. 284”): the same words as the passage tool, from the same data. What is stored, and every fingerprint, is the address.

What the check reports about a passage (`RULES` in `tools/lib/content-rules-core.ts` has every code):

| Code | When | Severity |
|---|---|---|
| `passage-address` | The index puts the passage on another page or in another volume, or does not hold it | error, in a draft too |
| `passage-form` | The passage is not an address of the source's scheme | warning |
| `passage-not-indexed` | A dictionary headword that the index, which lists only some entries, does not have: look at the page image | warning |
| `passage-approximate` | The index agrees but cannot be exact: an estimated page, a break in the printed numbering, a section it places without seeing | note |
| `passage-unchecked` | Nothing can be said by the state of the index: the volume is not indexed, or the source has no scheme | note |
| `passage-check-failed` | The check itself failed: the index is stale, cannot be read, or was written by hand and changed after it was sealed. Nothing is known about the address, so it is never a pass | error, in a draft too |

In some volumes the line numbers of a text are an estimate on every page. `passage-approximate` then stands on every passage from it and says nothing about the single one, so the content check and the evidence check print one line per file and volume, with the number of passages. Read those passages on their scan pages. The counts and `--json` hold every note, and a note with any other reason is always printed on its own: so is a passage that the index puts on a neighbouring page, where only the margin of error allows the cited one.

The site marks "our translation" once per statement, as the PRD words it. The review sheet marks every citation of a group with `ourTranslation`, and lists a statement that rests only on such sources under "Needs attention".

**Quotes** do two jobs:

1. **Evidence.** `text` is the passage the claim rests on, word for word as the *stored* text of the volume has it, recognition errors included. The quote check finds it in the library; the review sheet shows it next to the claim. Line breaks and runs of spaces in it do not matter. It starts and ends with a whole word of the page: letters cut out of longer words ("mortal gods" from "immortal gods") are not a quote. A quote without `shown` is evidence only and never appears on the site.
2. **Shown quotes.** `shown` names the languages whose pages print the quote, and in which words:

| Case | Written as |
|---|---|
| The page prints the words of the edition, in the edition's language | `shown: { en: {} }`. Give `text` when the printed words differ from the stored ones: a recognition error corrected against the page image, which wins |
| A Polish page prints a listed Polish translation of 1800–1924 | The citation's `text` is **as printed** (the quote check compares it with the library). `shown.pl.text` is the same passage **in modern spelling, with changed names in square brackets**: this is what the page prints |
| A page prints our own translation, because no listed translation in its language exists | `shown.<lang>: { text: …, ours: true }` |

```yaml
- source: ballad # a listed Polish printing
  passage: { en: stanza 1, pl: strofa 1 }
  volume: ballad-1
  pages: [0]
  quotes:
    - text: Probus, pierwszy z bogow prob, strzegł lampy # as printed
      shown:
        pl:
          text: "[Testus], pierwszy z bogów prób, strzegł lampy" # as shown
```

A quote is plain text: inline marks are not read in it. A quote that runs over a page break is cited as two quotes.

**Verse** keeps its lines where the `text` under `shown.<lang>` has them, in the words of the edition and in our own translation. Write it as a block (`|-`), one line of the poem to a line:

```yaml
shown:
  en:
    text: |-
      Testus was the first of the sample gods,
      and he kept the lamp
```

The page and the review sheet print these lines one under the other. Spaces at the ends of a line and empty lines are dropped. So write prose on one line, or folded (`>-`): a line break in a block is a line break on the page. `shown: { en: {} }` prints the stored `text` as one paragraph, because its line breaks are those of the scan; verse therefore always needs a `text` of its own under `shown`.

**Shown words against stored words.** Where a page shows the words of the edition (no `ours`, in a language of the volume), the content check compares `shown.<lang>.text` with the stored `text`, word by word:

| Code | When | Severity |
|---|---|---|
| `shown-differs` | A word is another one, is missing or was added. The finding prints both words and the scan page | warning |
| `shown-bracketed` | A word stands in square brackets, or words are left out and marked `[...]`: the finding says which stored words the mark stands for. Read them: a "not" can hide there | note |

No finding: punctuation and typographic marks, note marks of the scan, line breaks and words divided at the end of a line, and the spelling changes of the content guide, section 10.1 (as data in `tools/lib/content-spelling.json`). The data is narrower than the list where a change makes another common word (*usnął*, *uznał*; *nie raz*, *nieraz*); such a change is a finding though the list allows it. A corrected recognition error is a finding, because a script cannot tell it from a changed word. The Checker compares the word with the page image and answers the warning in the report of the pre-check. The format has no field for that answer, so the warning stays.

**Text that is never quoted.** A volume may hold words of a translator who is not cleared for use. They are listed in `sources/passages/excluded/` (`sources/PASSAGES.md`, "Text that is never used"): today the stanzas by Genzmer in the German *Jüngere Edda*. A quote taken from one, shown or not, is an error in a draft too (`quote-excluded`), here and in the evidence files; the prose beside it may be quoted.

**A quote from a volume without recognised text.** The fetch plan marks a scan that has no text in the library (`"text": "none"`: the two scans of Lelewel's *Edda*). No script can find a quote there, so the quote is read from the page image and says so:

```yaml
quotes:
  - text: Words read from the page image, letter for letter.
    fromImage: true # only on a quote of a volume without recognised text
```

The content check lists such a quote as "to be proofread against the page image" instead of searching for it. Without the mark the quote is an error, and so is the mark on a quote of a volume that has recognised text: it is not a way round the quote check. The mark is evidence: the fingerprint of an approval in the default language covers it (section 10). No other fingerprint does.

## 6. God page and group page

`content/gods/<pantheon>/<id>.yaml`. A group (the Sample Sisters) is the same file with `type: group`; its members are relatives of a kind such as `member`.

```yaml
id: testus # the file's name
pantheon: testian # the file's folder; an id of data/pantheons.yaml
type: god # god | group

name: # the one main name per language
  en: Testus
  pl: Testus
original: # the name in its own language and script
  text: Τέστος
  lang: grc # a tag of data/foreign-languages.yaml or a language of the site
otherNames: # other spellings, each with the language it is in
  - text: Probus
    lang: la
    cites: [ … ] # optional for name forms

domains:
  - domain: trials # an id of data/domains.yaml; each once
    cites: [ … ] # needed
    check: { … }

symbols:
  - id: staff
    name: { en: checkered staff, pl: laska w kratę }
    cites: [ … ]
  - id: mountain
    name: { en: Mock Mountain, pl: Góra Atrap }
    ref: glossary:mock-mountain # optional: the symbol's glossary entry, whether it exists yet or not
    cites: [ … ]

relatives:
  - id: rel-testia
    kind: sibling # an id of data/relations.yaml
    name: { en: Testia, pl: Testia } # as the page prints it, in each language
    ref: testia # optional: the relative's page or glossary entry, whether it exists yet or not
    cites: [ … ]
  - id: rel-protos
    kind: parent
    name: { en: Protos, pl: Protos } # no ref: a plain name
    cites: [ … ]
  - id: rel-nulla
    kind: parent
    name: { en: Nulla, pl: Nulla }
    ref: nulla # no page yet: plain text until there is one
    variant: mother-nulla # this relation belongs to that variant, not to the main version
    oneSided: The page of Nulla has five variants already. # optional: why the page of the relative does not record the relation; not shown
    cites: [ … ]
  - id: rel-filius
    kind: child
    name: { en: Filius, pl: Filius }
    ref: filius
    otherParent: rel-uxor # the id of a union in this file, or `none`, or `unknown`
    cites: [ … ]

summary: # claims (section 5); at least one
  - id: s1
    text: { … }
    cites: [ … ]

myths: # the main myths, each a titled list of claims
  - id: relighting
    title: { en: The relighting of the lamp, pl: Ponowne zapalenie lampy }
    claims:
      - id: m1
        text: { … }
        cites: [ … ]

variants: # versions that differ from the main one
  - id: keeper-testia
    of: s1 # the id of the claim, myth, symbol or relative of the main version it differs from
    title: { en: Testia as the keeper, pl: Testia jako strażniczka } # optional
    noRelative: Nobody is added; the version only leaves the father out. # optional: why no relative carries a variant that is about one; not shown
    claims:
      - id: v1
        text: { … }
        cites: [ … ]

sections: # optional further sections; kinds from data/sections.yaml, each once
  - kind: rites
    claims: [ … ]

notKnown: [symbols, variants] # template parts the listed sources say nothing about

image: testus-statue # the id of an image record

flags: [ … ] # doubts about the page as a whole (section 10)
approvals: { … } # section 10
```

Rules the format check enforces:

- **Ids.** The ids of claims, myths, variants, symbols and relatives share one space in the file and are unique in it. A statement is addressed as *file key* + *id* (`testian/testus` `s1`); a domain as `domain:<id>`.
- **Relatives.** `name` is always given, so the page reads the same before and after the relative gets a page. When `ref` leads to a file that exists, the name must be that file's main name in each language. `ref` is a god or group page or a glossary entry.
- **Symbols.** A symbol may have a `ref` too, to a glossary entry only (`glossary:<id>`). It is held to the same rule: when the entry exists, the name of the symbol must be the entry's term in each language; when it does not, the reference is listed as a note and the name is plain text until it does. The site and the review sheet show it as a link. A page that names an entry this way refers to it, as one whose sentence links to it does, so the entry may be approved `with` that page.
- **Variants.** `of` names something of the main version: not a variant, not a claim inside one, not a relative marked with a `variant`. "The main version cites the highest-ranked source" is then a comparison of two sets of citations: those of what `of` names (for a myth, all its claims) and those of the variant's own claims and of the relatives marked with it. The loader gives both sets (`variantTargets`, `variantStatements`, `bestRank`).
- **The other parent.** `otherParent` stands on a child alone. It names the union (a relative of the kind `consort`) that the child comes from; `none` is a birth from one parent alone, as a listed source tells it; `unknown` says that the listed sources name no other parent. A union marked with a `variant` serves only a child of the same variant.
- **Family trees** read `relatives` (`tools/lib/family.ts`): the entries without `variant` are the main line, those with one are the other versions, each with its source. A relation that stands on two pages is one relation with the citations of both. Where the page of a child names its parents, that is the main line: a parent whom only another page adds with `oneSided` (Cybele, whose page calls Jupiter her child) is another version, with its source. Without a page of the child, the pages of others count before `people.yaml`. The relations of `people.yaml` join in for the people the pages lead to.

Rules the content check enforces, because the trees and the comparison read the pages together (`tools/lib/content-rules-relations.ts`):

- **A relation is read from both pages.** Each relation to a god with a page has its inverse there, and it is of the main version on both or of a variant on both. Where one page does not record it, the other says why in `oneSided`; the relation counts all the same.
- **Every child says who its other parent is,** and the page of the child, or of the other parent, says the same.
- **One variant is one version of the family.** It gives at most two parents, and two parents with pages have a union on one of the two pages. Two separate alternatives are two variants.
- **A variant about a relative** is carried by a relative with its id, or says in `noRelative` why there is none.
- **Every relative has a `ref`:** to a page, a glossary entry or a person of `people.yaml`. One name is one person, unless `distinct` says otherwise.
- **A glossary entry lists the pantheon** of every page that refers to it, introductions included.
- **The reasons are read too.** The verdict of a relative covers `oneSided`; the stamp and the approval in the default language cover `noRelative` and `distinct`. The review sheet prints all three.

The rest of what the format check enforces:

- **The first sentence of `summary`** is also the description in the head of the page, which a search engine may show: plain text, without its links and marks.
- **The page template** is: `original`, `otherNames`, `domains`, `symbols`, `relatives`, `myths`, `variants`, `image`, and the `sections` its pantheon lists in `pantheons.yaml`. `name` and `summary` are always needed. A part is either filled or listed in `notKnown`, never both; a part that is neither is *missing* and the page is not done (`templateStatus`). The site prints "not known from the sources" for a part listed in `notKnown`.
- **Names of the other pantheon.** In sentences, titles, and the names of symbols and relatives, a name that belongs only to a god of a pantheon paired with the page's own is a warning (`name-other-pantheon`, from the content check). Two pantheons are paired by the relatives that lead from one to the other. The names come from the pages and from the name map (`sources/names/`), with the inflected forms these give; a form that no data gives is not found. No finding: a name both pantheons share, the page's own names and `otherNames`, a relative of the kind that pairs the two, a person of `people.yaml` (names such as Earth, Adonis or Cronos stand in several mythologies, and the list cannot tell which use is meant), a reference to that god's page, the title of a work (`*…*`) and a quote.
- A Roman page with one line that points to the Greek page is a claim with a reference, cited or `exempt` as the content guide says.

## 7. Glossary entry

`content/glossary/<id>.yaml`: a being, a person, a place, an object or an event that the stories mention and that has no page.

```yaml
id: mock-mountain
kind: place # an id of data/glossary-kinds.yaml
term:
  en: Mock Mountain
  pl: Góra Atrap
original: { text: …, lang: … } # optional, as on a god page
otherNames: # optional
  - text: mons fictus
    lang: la
pantheons: [testian] # optional: the pantheons whose stories mention it

claims: # short; each cited
  - id: g1
    text:
      en: The Mock Mountain is where [[testian/testus|Testus]] keeps the lamp of trials.
      pl: Góra Atrap to miejsce, w którym [[testian/testus|Testus]] strzeże lampy prób.
    cites: [ … ]

approvals:
  en:
    by: checks # who gave it: checks | owner (section 10)
    date: 2026-12-23
    fingerprint: sha256:5c1f…
    with: testian/testus # the page it was approved with: the page that first needed it
```

A glossary entry belongs to no pantheon, so a reference in it always names the pantheon (`[[testian/testus|…]]`).

## 8. Image record

`content/images/<id>.yaml`, with the image file in the same folder. An image file without a record is an error, and so is a record without its file.

```yaml
id: testus-statue
file: testus-statue.png # the id and .jpg, .jpeg, .png, .webp, .avif or .svg
title: # of the work
  en: Testus with his staff
  pl: Testus z laską
creator: Fixture Workshop # plain, or per language
date: { en: about 1650, pl: ok. 1650 }
origin: https://museum.example/objects/1 # the page of the holding institution the image was taken from
licence: public-domain # an id of data/licences.yaml
institution: Example Museum of Fixtures # the museum or library that holds the work
credit: Example Museum of Fixtures, object 1 # the credit line, following the institution's record
alt: # what the image shows, for readers who do not see it
  en: A marble figure of a bearded god who holds a checkered staff.
  pl: Marmurowa figura brodatego boga, który trzyma laskę w kratę.
aiGenerated: false
approvals: { … } # section 10
```

An AI-generated image has `aiGenerated: true`, and the site then labels it visibly in every language. It records how it was made instead of where it came from, and may cite the passages that describe what it shows:

```yaml
aiGenerated: true
ai:
  tool: Fixture Painter 1
  date: 2026-12-23
  prompt: A woman counting beside a lamp, in the style of an engraving.
  cites: [ … ] # optional: the attributes shown, as the sources describe them
```

**The size of the file.** Store the largest file the institution offers, up to about 4,000 pixels on the long side, and do not change it: the approvals cover its sha256. The site does not serve a large file: the build makes smaller versions of it (`tools/lib/images.ts`), and the page lets the browser choose one:

| Stored image | What the site serves |
|---|---|
| wider than 1600 pixels | `<id>.480.webp`, `<id>.960.webp`, `<id>.1600.webp` |
| up to 1600 pixels wide | the widths of that list below its own, and its own width: `testus-statue.png` of 1000 pixels gives `testus-statue.480.webp`, `testus-statue.960.webp`, `testus-statue.1000.webp` |
| an SVG | the stored file, as it is |

`<id>` is the id of the record, which is also the name of the stored file (the format check holds them together). A version is the whole picture: nothing is cut, sharpened or enlarged. Its colours are converted to sRGB by the profile of the file, and everything else in the file (EXIF, texts, the profile) is left out. An SVG keeps what is in it.

`origin` and `institution` are needed unless the image is AI-generated; `ai` is needed when it is, and an error when it is not.

## 9. Plain page

`content/pages/<id>.yaml`: home, about, privacy, the introduction to each mythology, "not found".

```yaml
id: intro-testian
place: pantheon # where the page sits (below)
pantheon: testian # with place: pantheon only
subject: mythology # site | mythology
title:
  en: Testian mythology
  pl: Mitologia testyjska
body: # blocks, in order
  - type: heading
    text: { en: The sample gods, pl: Bogowie prób }
  - type: paragraph # its sentences
    claims:
      - id: i1
        text:
          en: The Testians told of sample gods, the first of whom was [[testus|Testus]].
          pl: Testyjczycy opowiadali o bogach prób, z których pierwszym był [[testus|Testus]].
        cites: [ … ]
  - type: list # its items, one claim each
    claims: [ … ]
approvals: { … }
```

| `place` | Address | How many |
|---|---|---|
| `home` | `/<lang>/` | one |
| `pantheon` | `/<lang>/<pantheon>/`: the introduction to that mythology | one per pantheon |
| `page` | `/<lang>/<id>/` | any |
| `not-found` | none: the page shown for an address that does not exist, in every language at once. Until the file may be shown, the interface texts stand in for it | one |

**`subject` decides whether citations are needed.** It is a field, not a list in the code:

- `subject: site`: the page is about the site itself (about, privacy, home, "not found"). Its sentences need neither `cites` nor `exempt`.
- `subject: mythology`: every sentence is a claim like any other, with `cites` or `exempt`. The introductions to the mythologies are of this kind: the format check refuses a page with `place: pantheon` and another subject.

The sentences of a plain page are claims too, each with its id, so that they are translated and reviewed one by one.

## 10. Verdicts, flags, approvals

### The pre-check's verdict

Every statement (a claim, a domain, a symbol, a relative) may carry the verdict of the pre-check. So may every question of a quiz, whose verdict covers more (section 14).

```yaml
check:
  verdict: partly # supported | partly | not-supported
  note: The passage says that she counted the trials, not that she still does. # needed unless "supported"
  date: 2026-12-23
  fingerprint: sha256:3f0c2a9d51b7e846 # of what was checked
```

The `fingerprint` ties the verdict to what the checker compared: the statement in the default language (of a relative or a symbol its `ref` too; of a relative also whom `otherParent` leads to, the reason in `oneSided`, and in `people.yaml` the person it stands under), its citations (source, work, passage, volume, pages) and its quoted passages. It is `sha256:` and the first 16 hex digits of a sha256, and is printed by

```
node tools/content/validate.ts --check-fingerprint <file key> <ref>
```

When the sentence, a citation or a quoted passage changes afterwards, the stored fingerprint no longer matches and the verdict is **stale** (`checkState`). A translation, a flag or what pages show of a quote does not make it stale.

**An approved file has a current verdict on every statement that needs one.** A statement needs a verdict when it carries citations and is not a name form: a claim with `cites`, a domain, a symbol, a relative. An exempt sentence and a sentence of a page about the site carry no citations and need none for this rule; an approval by the checks asks for one on them too (below). In a file that carries an approval, the content check fails for a verdict that is missing (`verdict-missing`), stale (`verdict-stale`) or `not-supported` (`verdict-not-supported`), in draft mode and in release mode alike, and the file is not ready for the release. In a file without an approval a missing verdict is not reported while the page is written, and is a warning in release mode. So a verdict cannot be taken out of an approved file to hide that it went stale.

**What `supported` means without a citation.** Of an exempt sentence: the reason in `exempt` holds, and the sentence states nothing about mythology. Of a sentence about the site: it agrees with `PRD.md`, `PLAN.md` and the site as it is. The checker says so with the same block, and the `fingerprint` is computed in the same way.

A verdict is the checker's, never the owner's. It is not part of what an approval covers, and a new verdict never makes a stale approval valid again.

### Flags

A flag is a doubt that somebody has to settle. It may stand on a statement or on the file as a whole. Questions of content are settled by the recommended option, by a standing rule of the owner (`CONTENT-GUIDE.md`, section 17).

```yaml
flags:
  - note: Is the present tense acceptable here? # in plain words, with a recommendation
    by: checker # optional: the role that raised it
    lang: pl # optional: the language whose text it is about
    date: 2026-12-23
    status: resolved # open | resolved
    answer: Yes, summaries are written in the present tense. (standing rule of the owner, 2026-12-24) # what was decided, and by whom or by which rule
```

An open flag stands against an approval by the checks in the language it names; one that names no language stands against every language.

### The stamp of a checker

A verdict is about one statement. A page has more on it: names, titles, headings, other spellings, terms, the quotes as shown and our own translations of them, the place of a variant, the order of it all; and a translation or an image record has no verdicts at all. So the last act of a checker is a stamp on the file, one for each language:

```yaml
checked:
  en:
    date: 2026-12-24
    fingerprint: sha256:9d4be0f1… # what validate.ts --fingerprint prints for "en"
  pl:
    date: 2026-12-24
    fingerprint: sha256:41c7a2e8… # the same for "pl"
    of: sha256:77b09f3d… # what it was compared with: the English text and the stored quotes it shows
```

It says: a fresh checker has read everything a reader of this language sees of this file, as it is now, and stands by it. The Checker of the pre-check gives it in the default language, the agent of the language check in any other.

**What no stamp and no approval covers:** the words of the interface in `src/i18n/*.yaml`. A page prints them around its own text. On the Sources page, for example, the word before the year of a death (`died`) comes from there, so a change to it makes neither the stamp nor the approval of that page stale. A fresh agent reads these words in both languages before the release (`PLAN.md`, task 6.1).

```
node tools/content/stamp.ts <file key> <language>
```

The tool refuses while a text is missing, while a flag is open that names the language or none, and in the default language while a statement has no current verdict `supported`; also when the file has a current stamp already. **Only the checker runs it**, never the Drafter, the Translator or the session; `approve.ts` never writes a stamp.

| State (`stampState`) | Means |
|---|---|
| current | The text is the one that was read; for a translation, the text in the default language too |
| stale | The text has changed since. In the default language also when the evidence of a citation has |
| outdated | A translation only: its own text is the same, but what it was compared with (`of`) has changed: the text in the default language, or a stored quote it shows |

`of` is `textFingerprint(doc, <language of the translation>)`: what a reader sees in the default language and the **stored `text` of every quote that has a `shown` in the language of the translation**, because the shown words are made from it. The volume, the scan pages and the quotes that the translation does not show stay out. So a corrected scan page does not send a translation back to be checked; a changed sentence, title or shown quote does, and so does a stored quote behind a modernised spelling or a translation of our own. The content check warns of a stamp that is not current (`stamp-stale`). No fingerprint covers a stamp. The format check asks for `of` on a translation and refuses it in the default language.

**The Sources page** (`data:sources-page`) has no statements, so it has no verdicts: the stamp is all that says it was checked. In the default language it means that every text agrees with `SOURCES.md`, `PRD.md` and the site as it is. A translation is stamped and approved as for any other file.

### Approvals and fingerprints

An approval is recorded per file and language, and says who gave it:

```yaml
approvals:
  en:
    by: checks # checks | owner; needed on every approval
    date: 2026-12-23
    fingerprint: sha256:9d4be0f1… # sha256: and 64 hex digits
```

| `by` | Means | Counts while |
|---|---|---|
| `checks` | A separate checker read the text, found every statement supported and stamped it, and all checks passed. **No person is said to have read the text** | the fingerprint matches **and** every condition below holds |
| `owner` | The owner approved this text in plain words | the fingerprint matches |

By the owner's decision of 2026-12-24 files are approved by the checks (`PRD.md`, section 7; `PLAN.md`, section 12, decision 9). `by: owner` stays for what the owner has approved in person, and no tool writes it.

**The conditions of an approval by the checks** (`approvalConditions`):

1. The file holds every text of the language.
2. In the default language: **every statement has a current verdict `supported`**, exempt sentences and sentences about the site included, for nobody else reads those. `partly` is not enough, with a flag or without.
3. **The stamp of a checker is current**: on this very text and, for a translation, on the text in the default language as it is now. It covers what has no verdict: name forms (which mostly have no citation either), titles, headings, terms, shown quotes, alt texts and every translation.
4. In any other language: the approval in the default language counts.
5. No flag is open that names the language or names none.
6. An image: the record has its origin, its institution, its licence, its alt text in the language, and the image file. An **AI-generated image** has no origin that a check could rely on, so only the owner can approve it.
7. A god or group page: every part of the template is filled or listed in `notKnown`.
8. A quiz: every file its questions are about or rest on is publishable in the language (section 14).

The content check, the site and the tools ask the same question (`approvalState`) in every run. When one no longer holds, the approval does not count: the check fails (`approval-conditions`, in draft mode and in release mode), the file is not public, and a public build stops.

**Recording one:**

```
node tools/content/approve.ts <file key> <language>
```

The tool writes `by: checks`, the date, the fingerprint and, for a glossary entry, `with`, and changes no other line. It refuses and names what is missing while a condition does not hold, while the format check fails, while the file has an error of the content check **by the rules of the release**, or while the addresses of citations cannot be checked. What concerns another language only, and the missing approval of the image, do not hold it back. The warnings that are left are printed. An approval that counts is left as it is, whoever gave it. One that no longer counts is replaced, also one by the owner: the new approval is the checks'. `--dry-run` writes nothing; `--with <pantheon>/<god>` names the page of a glossary entry, which is otherwise found by the rule of the review sheets. Both tools read the new text with the loader before they touch the file, put it in place in one step, and leave a file alone that was edited in the meantime. What no script can see is who gave the verdicts and the stamp: that the checker was a fresh agent is for the session to see to (`.claude/skills/god-page/SKILL.md`).

```
node tools/content/validate.ts --fingerprint <file key> <language>
```

**What is fingerprinted.** `fingerprint(file, language)` is `sha256:` followed by the sha256, in hex, of a canonical JSON text. It holds everything a reader of that language sees of that one file. In the **default language** it also holds the evidence of every citation.

What a reader sees, in every language:

| File | Covered |
|---|---|
| God or group page | id, pantheon, type; the main name in the language; the original form and the other spellings with their tags; domains; symbols and relatives (ids, kind, name in the language, `ref`, `variant`, `otherParent`; a symbol without a `ref` counts exactly as before symbols could have one); every claim of the summary, the myths, the variants and the sections (id, sentence in the language); the titles in the language; variant ids and `of`; `notKnown`; the id of the image; and **every citation** of all of these |
| Glossary entry | id, kind, term in the language, original form, other spellings, pantheons, the claims and their citations |
| Image record | id, file name, **the sha256 of the image file**, title, creator, date, origin, licence, institution, credit and alt text in the language, `aiGenerated`, the AI tool and the citations of an AI image |
| People without a page | of every person the key, the name in the language, `is`, the relations with their citations; in the default language `distinct` too |
| Plain page | id, place, pantheon, subject, title, every block and claim in the language, and their citations |
| Quiz | id, pantheon; of every question the id, `about`, the level, the question, the options (id, text, which is right) and the explanation in the language, `follows`, and the addresses in `from`, not the statements themselves |
| Sources page | the title and the whole page as it is printed in the language: the texts before and after the list with their numbers filled in, the headings of the groups, and of every row the work, the people, the language, the year, the pantheons, the basis, the links and the printing |

Of a citation it covers, in every language: source, work, the passage in the language, and the quotes that the language shows, in the words it shows them, with their `ours` mark.

**The evidence, in the default language only.** Of every citation of the file, in the order of the file, the fingerprint of the default language (`default: true` in `data/languages.yaml`) also covers:

- `volume`;
- `pages`, every index, in order;
- every quote of `quotes`, in order, shown on a page or not: its stored `text` word for word, its `page` and its `fromImage` mark.

This holds wherever a file carries citations: the name forms, domains, symbols, relatives and claims of a god or group page; the name forms and claims of a glossary entry; the claims of a plain page; the citations of an AI image.

Why the two differ: the check in the default language is the **claim review**. The checker compares every statement with its passages (`PRD.md`, section 7). So that approval is given for the passages as much as for the sentences, and it must not outlive them: when a stored passage is replaced, or a citation is pointed at another volume or scan page, the approval in the default language is **stale**, and the file is checked and approved again. The review in every other language covers language and name forms only. Its fingerprint covers what the reader sees and nothing of the evidence, so a corrected scan page does not send a translation back to be checked; the translation waits all the same, because a language is approved only after the default one (`approval-order`).

Which language is the default one is data. The loader writes it on every file it returns (`defaultLanguage`), and `coversEvidence(file, language)` says whether a fingerprint covers the evidence. No language is named in the code.

**Not covered, in any language:** the texts of other languages; `check`; `flags`; `checked`; `approvals`; the reason in `exempt`. Verdicts and flags are notes on the text, not part of it: the rule above guards the verdicts of an approved file.

**Not covered, in a language other than the default one:** the place of a passage in the library (`volume`, `pages`, a quote's `page`); the `fromImage` mark; quotes the language does not show; and the stored words of a quote for which the language shows words of its own.

The canonical JSON has its keys in code-point order and no white space; its strings are in NFC without white space at their ends; lists keep their order; a part that is left out counts as empty. The evidence of a citation stands under a key of its own, apart from the quotes a page shows, so that a stored quote and a shown one are never taken for each other. So the order of keys, the indentation and the quoting of the YAML never matter, and any change to a visible text in that language does, as does any change to the evidence in the default language. The JSON names its language and the version of these rules (`FINGERPRINT_VERSION`). The version is raised when the rules change in a way that would otherwise leave an old fingerprint valid for something it never covered; that is a deliberate act that makes every approval stale. Adding the evidence did not need it: the fingerprint of every file with a citation changed in the default language with the form itself, and nothing else changed. Tests change every value of a sample page in turn, in each language, and prove that exactly the values listed above change its fingerprint (`tests/unit/content.test.ts`, `tests/unit/content-fingerprint.test.ts`).

**One file, one fingerprint.** A fingerprint never reaches into another file, but for the Sources page: its rows are those of `SOURCES.md`, and its headings and pantheons those of `source-groups.yaml` and `pantheons.yaml`. A change there that a reader of the page sees makes its approval stale. A page's fingerprint covers *which* image it shows; the image's alt text and credit are covered by the image record's own approvals; a glossary entry has its own. What follows:

| State | Means | Function |
|---|---|---|
| approved | An approval is recorded for the language and its fingerprint matches the text and, in the default language, the evidence. If the checks gave it, its conditions hold | `isApproved`, `approvalState` |
| stale | An approval is recorded, but the text has changed since, or in the default language the evidence of a citation has | `approvalState`, `approvalSubject` |
| unmet | The checks approved the text as it is, but a condition of such an approval does not hold | `approvalState`, `approvalConditions` |
| publishable | The file is approved in the language, and so is the image a god or group page shows, and so is every file a quiz leads to | `isPublishable` |
| ready | The file is publishable in **every** language of the site | `isReady` in `src/lib/visibility.ts` |

**The public site shows a file only when it is ready.** The PRD says that a page is ready when both languages are approved, so a page approved in one language stays off the public site in every language, and the language switch never leads to a text nobody approved. The loader answers per language (`isPublishable`, `publicVisibility`); the site asks it of every language (`isReady`, `visibility`), and a reference to a file that is not ready shows its plain words.

An approval can be recorded only for a language in which the file holds every text. A glossary entry's approval also names the page it was approved with (`with`).

**A translation cannot lag behind.** The fingerprint of a translation covers the translation alone. When the default text is changed and approved again, it is the `of` of the stamp that no longer matches: an approval of the translation by the checks then does not count until a checker has compared the two again and stamped the translation.

## 11. The format check

```
node tools/content/validate.ts              check content/
node tools/content/validate.ts --complete   also fail while any file lacks a language
node tools/content/validate.ts --status     also list every file with its languages and approvals
node tools/content/validate.ts --root <dir> another project root (a folder with content/ and docs/SOURCES.md)
```

It prints one line per problem and exits with 1 when there is any:

```
content/gods/testian/testus.yaml:27 domains[0].cites[0].source: unknown source id "testamant" (known: testament, ballad, handbook, fragmenta)
content/gods/testian/testus.yaml:6 colour: unknown key "colour"; the keys allowed here are: id, pantheon, type, name, …
content/gods/testian/testus.yaml:113 summary[0].text: no text in "pl", though the file has "pl" texts (the first is name.pl); a file holds every text of a language, or none
```

The file, the line where it is known, the path inside the file, what is wrong and what was expected.

**What it checks:** the YAML; the shape of every file and unknown keys; ids and file names; that every text has the languages of its file and no unknown language; inline marks; that pantheons, domains, kinds of relation, kinds of section, glossary kinds, licences, language tags, images and the page a glossary entry was approved with exist; that every source id is in `SOURCES.md` and has its entry in `data/sources.yaml`; that every volume is in the source library; that a claim has citations or a reason; the rules of sections 6 to 10 and 14 marked as enforced.

When a data file has a problem, the content files are not checked until it is corrected: they would fail by the hundred for the same cause. A file that fails the shape check is reported once; references to it from other files are not reported again.

**What it leaves to the content checks** (`PLAN.md`, section 8), which are built on the same loader: that quotes are found word for word in the library on the cited pages; that the volume serves the cited source; that the main version cites the highest-ranked source; that approvals and verdicts match the text, and that the conditions of an approval by the checks hold; that an approved file has a verdict on every statement that needs one; that every page is written and approved in every language; that every part of the template is filled or marked; that a question of a quiz rests on approved pages and names the source it follows where versions differ; that an image record is complete in every language.

Two lists are notes, not problems: files that are not written in every language yet, and references to pages that do not exist yet.

## 12. Adding a pantheon or a language

**A pantheon:** add its entry to `data/pantheons.yaml` (names in every language, `order`, `accent`), add its accent colour to the design values, and put its pages in `content/gods/<id>/`. An introduction is a plain page with `place: pantheon`.

**A language:** add it to `data/languages.yaml`, add its label to every entry of the other data files, and give the site its interface texts (`src/i18n/<code>.yaml`). Existing pages are then "not written in it yet" and their approvals in the other languages stay valid; each page is translated by adding its texts in the new language. `sources-page.yaml` is the exception: it is one page of data and must have the new language at once.

**After the release a new language empties the public site.** A file is public only when it is approved in every language of the site (section 10). From the moment a language stands in `languages.yaml`, no file is, until it is translated, checked and approved in that language too: the next public build takes every page off the site and leaves the bare start pages. No check calls this an error, for each file is only not ready, as a draft is. So the language is added on a branch of its own, and the branch is merged when `node tools/content/check.ts --release` passes on it, not before.

**Another default language** is a different matter. The fingerprint of the default language covers the evidence (section 10), so moving `default: true` changes the fingerprints of every file with citations in both languages concerned: those approvals become stale, and the files are checked and approved again, the new default language claim by claim.

Neither a pantheon nor a language takes a change to the code. A test does both on the sample content (`tests/unit/content.test.ts`: `extended/` laid over `sample/`), and another fails if the code of the content tools (`tools/lib/content*.ts`, `tools/lib/review*.ts`, `tools/lib/scan-links.ts`, `tools/lib/sources-page.ts`, `tools/lib/sources-view.ts`, `tools/content/`) names a pantheon, a domain, a kind of relation or a language of the site, by its code or by its name.

## 13. For code

The site and every tool read content through `tools/lib/content.ts`, which has no side effects when imported and takes the project root as an argument.

```ts
import { loadContent, assertNoProblems } from "./tools/lib/content.ts";

const model = loadContent(); // or loadContent(root), or loadContent({ root, volumes })
assertNoProblems(model); // throws a ContentError that lists every problem
```

`loadContent` never throws for a fault in the content: every fault is in `model.problems`. A file that fails the shape check is left out of the model and named in `model.unreadable`. The code is split by job: `content.ts` (the loader, and everything re-exported), `content-schema.ts` (shapes and types), `content-yaml.ts` (YAML, places, messages), `content-data.ts` (data files), `content-checks.ts` (the checks of one file), `content-approvals.ts` (stamps, and which approvals count), `content-model.ts` (the other questions below), `content-inline.ts` (inline marks), `content-walk.ts` (walking over a file), `content-fingerprint.ts` (fingerprints), `content-quiz.ts` (quizzes).

| Need | Use |
|---|---|
| The lists | `model.languages`, `defaultLanguage`, `pantheons`, `domains`, `relations`, `glossaryKinds`, `foreignLanguages`, `licences`, `sectionKinds`, `sourceGroups`, `sourceLabels`, `sources` |
| The files | `model.gods` (by `<pantheon>/<id>`), `glossary`, `images`, `plainPages` (by id), `sourcesPage`, `quizzes` (by id); `docByKey`, `allFiles`, `pagesOfPantheon`, `introductionOf` |
| Languages of a file | `languagesOf`, `missingLanguages` |
| Addresses and links | `pathOf`, `resolveInline`, `resolveRef`, `parseInline`, `inlineToPlain` |
| Approvals | `fingerprint`, `coversEvidence`, `hasCoveredEvidence`, `approvalState`, `approvalSubject`, `isApproved`, `approvalConditions`, `stampState`, `stampConditions`, `textFingerprint`, `isPublishable`, `publicVisibility` |
| Statements and citations | `citables`, `claimLists`, `citeLists`, `citableText`, `citationParts`, `formatCitation`, `shownQuotes`, `shownQuotesOf`, `restsOnOurTranslation` |
| Ranks and variants | `rankOf`, `bestRank`, `variantTargets`, `variantStatements` |
| Verdicts | `judged` (the statements of a file, or the questions of a quiz), `checkFingerprint`, `checkState` |
| Quizzes | `model.quizzes`; `statementsOf` (the statements a question rests on, with their citations), `versionsOf`, `untiedVariants`, `filesOfQuiz`, `unapprovedFiles` |
| The page template | `templateStatus` |
| Problems | `model.problems`, `formatProblem`, `model.pending` |

The shapes are zod schemas with their TypeScript types in `tools/lib/content-schema.ts`.

## 14. Quiz

`content/quizzes/<id>.yaml`: questions with options to choose from, drawn from the pages. How they are written is in [`CONTENT-GUIDE.md`](CONTENT-GUIDE.md), section 18. The example can be read in full in `tests/unit/fixtures/content-rules/quiz/`.

```yaml
id: testian
pantheon: testian # left out in a quiz across mythologies
questions:
  - id: q-keeper # unique in the file
    about: [testian/testus] # the keys of the files where a reader finds the answer
    level: hard # easy | medium | hard
    text:
      en: Who keeps the lamp of trials in *The Trials* of Testor?
      pl: Kto strzeże lampy prób w *Próbach* Testora?
    options: # 3 or 4, in the order the site may show them
      - id: testus # unique in the question
        right: true # on exactly one; no other value is allowed
        text: { en: Testus, pl: Testus }
      - id: testia
        text: { en: Testia, pl: Testia }
      - id: protos
        text: { en: Protos, pl: Protos }
    explanation: # shown after the answer
      en: Testor makes Testus the keeper of the lamp; a later handbook names [[testian/testia|Testia]] instead.
      pl: U Testora lampy strzeże Testus; późniejsze opracowanie wymienia zamiast niego [[testian/testia|Testię]].
    from: # the statements the right answer rests on
      - page: testian/testus # a file key
        statement: s1 # a claim, a relative or a symbol by its id, or domain:<id>
    follows: # needed where versions differ
      source: testament
      work: trials # where the citation names one
      words: { en: in The Trials of Testor, pl: w Próbach Testora }
    check: { … } # the verdict (below)
    flags: [ … ] # as on a statement (section 10)
flags: [ … ] # on the file as a whole
checked: { … } # section 10
approvals: { … } # section 10
```

**One quiz for each mythology**, whose `id` is that of its `pantheon`: every file in `about` then belongs to that pantheon (a glossary entry lists it in `pantheons`). A quiz without `pantheon` goes across mythologies, may be about any page, and may not have the id of a pantheon. A quiz has no title: the site has the names of the mythologies.

**A question carries no citation.** The site takes the notes from the statements in `from`. A statement may come from a god or group page, a glossary entry or a plain page with `subject: mythology`; it needs citations, and a name form is not one. Every file in `about` has at least one statement in `from`; `from` may name others besides, and the reader of the question is not sent there.

**Texts.** The question and the explanation may hold inline marks (section 5). A reference (`[[…]]`) is allowed in the explanation only, for a link in the question could lead to the answer; it always names the pantheon, as in a glossary entry. Options and `follows.words` are plain text.

### Whose version

The data of a page tells that versions differ on a statement (`versionsOf`) when the page has a variant that

- holds the statement, or is the `variant` of the relative; or
- names in `of` the statement, or the myth the statement stands in; or
- gives the god another parent, and the statement is a parent of the main version. A variant with one parent, `of` one parent of the main version, replaces that one only and leaves the other alone. Any other variant with a parent counts against both, because nothing says which is meant. Relatives of other kinds are open lists: one more child or union takes nothing from the rest, so they count by the first two rules only.

A question that rests on such a statement says whose version it asks for: in its own words, and under `follows`. The content check asks for it (`quiz-source`, an error in every mode): `source` and `work` must be those of a citation of **every** such statement in `from`. The format check asks that `words` stand in the question of the same language letter for letter, marks left out, so that the reader sees them too. Whether they name that source in good English or Polish is for the checker. Where no versions differ, `follows` may be left out; if it is there, one statement in `from` cites it.

**Naming the source may not be enough.** One book can tell two versions: the main version and the variant then cite the same `source` and `work`. The content check warns of it (`quiz-source-shared`), and the checker sees that the wording fits one version alone, by naming the hymn, the chapter or the occasion.

**What no script can tell.** `of` names one statement, but the same fact often stands on the page more than once. A variant `of` a parent does not reach the sentence of the summary that names the parents, and no variant can be `of` a domain. So a question may rest on a disputed statement without any finding of the check. The checker therefore gets the variants that the rules above do not tie to the question, of every page in `from`:

```
node tools/content/validate.ts --quiz-variants quiz:<id> [question id]
```

It prints for each question the page, the id of the variant, what it is `of`, and its title or first words, and marks one that cites the source the question follows. The review sheet shows the same list under each question. Whether one of them makes another option right is for the checker to read. The same goes for two pages that tell a thing differently where neither has a variant for it: that stands in no list.

### The verdict

A checker judges each question as a whole, and the verdict stands on it as on a statement (section 10): the right option is right by the statements in `from`, every other option is wrong by the pages, the explanation says nothing more than they do, and the source is named where it must be.

```
node tools/content/validate.ts --check-fingerprint quiz:<id> <question id>
```

prints its fingerprint. It covers, in the default language, `about`, the question, the options, the explanation and `follows`; and **of every statement in `from` what a verdict on that statement covers**, its text, citations and quoted passages, and the same of everything that the variants above say. So a page that changes there, or whose variant there is new or says something else, makes the verdict of the question stale, though no line of the quiz has changed: the approval by the checks no longer counts, and the content check fails until the question is judged again. The level is not covered; the stamp covers it. The translation is covered by the stamp and the approval of its language, as on a page.

Not seen by any script: a page that changes in a statement which is not in `from`, or in a variant that is only in the checker's list, but which had made one of the other options wrong. Put a statement that rules out an option into `from` when the question hangs on it.

### Stamp, approval, checks

`stamp.ts`, `approve.ts`, `validate.ts`, `check.ts --status` and `review-sheet.ts` take `quiz:<id>` like any other key. The checker of the questions stamps the default language, the agent of the language check the others.

| Found by | What |
|---|---|
| Format check | an unknown page or statement; a statement listed twice; a file in `about` without a statement in `from`, or of another pantheon; not exactly one right option; fewer than 3 or more than 4 options; two options with the same text in a language (letter case, spaces and a full stop at the end apart); a question id or option id used twice; a language that is there in part; a reference in a question; `words` that are not in the question |
| `quiz-page-unapproved` | a question leads to a file that is not approved, or not with its image: a warning in a draft, an error in an approved quiz and for the release |
| `quiz-source` | versions differ and `follows` is missing, or names what the statement does not cite: an error |
| `quiz-source-shared` | the source and work in `follows` are cited for another version too: a warning, for the checker to look at the wording |
| `quiz-answer-position` | the right option has the same place in every question of a file with three or more: a warning, since the site may show the options in the order of the file |
| `verdict-missing`, `verdict-stale`, `verdict-not-supported`, `stamp-stale`, `approval-…`, `language-missing` | as for a page |

### The site

A quiz has a page of its own, `/<lang>/quiz/<id>/`, and `/<lang>/quiz/` leads to them all, in the order of the pantheons and the quiz across mythologies last ([`DESIGN.md`](DESIGN.md), section 4). A quiz has the name of its mythology (`mythology` in `pantheons.yaml`); one without `pantheon` has the name that the interface texts give (`quiz.mixed`). The site has one such quiz; no check stops a second, which would have the same name.

**What is public.** A quiz is ready when it is approved in every language and every file in `about` and `from` is ready too, with its image (`isReady` in `src/lib/visibility.ts`). The start page of the quizzes is there while one of them is public. The draft preview shows every quiz in the languages it is written in; its banner names what is missing, that of a page it leads to included.

**What a question shows:** its text and options; after the answer the explanation, the citations of the statements in `from`, each passage once and short as in the lists, the picture of the first file in `about` that has one, and a link to every file in `about` that the build shows. A round takes four easy, three medium and three hard questions. The page puts the questions and the options in a random order, so the order of the file does not matter to a reader with scripts.

**The search does not know the quizzes:** a question found by its words would come with its answer.

The check of the public build (`tools/check/built-site.ts`) looks for the question, the explanation and the notes of every quiz that is not public, wherever they stand. Options are looked for only before the release: they are mostly names, which public pages print anyway. A public build also stops at an approval of a quiz that no longer holds, as for every other file (`staleApprovals`, `unmetApprovals`).
