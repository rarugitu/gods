# Evidence files

An evidence file holds the passages that one source has about one god. The Harvester writes it (step 1 of the content chain, `docs/PLAN.md`, section 7); the Drafter writes the page from it and from nothing else (`docs/CONTENT-GUIDE.md`, section 2).

`node tools/evidence/check.ts` checks every file: the format, that each passage address resolves to the scan pages given, and that each quote stands word for word in the stored text of its page. It is a step of `npm run check`. `node tools/evidence/check.ts greek/zeus` checks the files of one god, and the path of a file checks that file alone. `node tools/evidence/check.ts --index greek/zeus` writes the god's `index.md` when its files pass; with `--check` it writes nothing and says whether the stored `index.md` is up to date.

## Where the files are

```
evidence/<pantheon>/<god>/<source>.yaml     one file per god and source
evidence/<pantheon>/<god>/index.md          written by the tool: what was harvested, by topic
```

`<pantheon>/<god>` is the page key (`greek/zeus`), `<source>` a source ID (`node tools/sources/list.ts`).

## One file

```yaml
god: greek/zeus
source: hesiod
harvested: 2026-12-23

# How the source was searched, so that "nothing found" can be trusted.
search:
  - how: "node tools/sources/find.ts greek/zeus --source hesiod: 275 hits, all read in context"
  - how: "The Theogony was read whole (hesiod-hymns, scan pages 90–165)"
# full: every hit of the name search in this source was read.
# partial: some were not; `unread` says which and why.
coverage: full
unread: ""

passages:
  - id: h1                  # its own in the file
    work: theogony            # as in content/data/sources.yaml; left out when the source has no works
    passage: "453–506"        # the address a citation would give (docs/CONTENT-FORMAT.md)
    volume: hesiod-hymns
    pages: [115, 117]         # scan pages of the translation, in ascending order
    topics: [parents, birth]
    says: >-
      Rhea bears Zeus to Cronos, who swallows his children; she hides
      Zeus in Crete and gives Cronos a stone to swallow.
    quotes:
      - text: "word for word from the stored text of the page"
        page: 115             # one of `pages`
    names: [Zeus, Cronos, Rhea]   # the forms this passage prints
    note: ""                      # optional: a doubt, a variant reading, a footnote of the editor

# Topics that were looked for in this source and not found.
silent:
  - topic: symbols
    how: "No hit names an animal, a plant or an object as the god's."
```

## Rules

1. **Only what the passage says.** `says` is a plain summary of the passage in the Harvester's words, with nothing added from memory or from another passage. A reader who has only `says` and the quotes must not learn anything the page does not print.
2. **Quotes are copied from the stored text**, recognition errors included (`node tools/sources/find.ts`, or the page text itself). Each passage has at least one quote: the words that carry what `says` states. A quote is short: up to about 40 words; several quotes for a long passage. A quote stands on one scan page, its `page`; words that run over a page break are given as two quotes. In a volume without recognised text the quote is read from the page image and marked `fromImage: true`: the check cannot search for it and lists it as "to be proofread against the page image". The mark on a quote of a volume that has recognised text is an error.
3. **The address is the scheme's address** (`node tools/sources/passages.ts resolve <source> "<address>"`), and `pages` are the scan pages of the edition's translation that the passage sits on. For an original text read beside its translation, `original: { passage, pages }` may be added: the address of the original, written as the translation's is, and its scan pages in the same volume.
4. **Topics** come from this list and nothing else:

   | Topic | What it covers |
   |---|---|
   | `names` | names, by-names and what they are said to mean |
   | `domains` | what the god rules or is god of |
   | `symbols` | animals, plants, objects and attributes |
   | `parents`, `siblings`, `consorts`, `children` | the family, each relation as the passage gives it |
   | `birth` | birth and childhood |
   | `myth` | a story in which the god acts; `story` names it |
   | `worship` | cult, temples, sacrifices, oracles |
   | `festivals` | named festivals and their dates |
   | `appearance` | how the god looks or is described |
   | `variant` | a passage that disagrees with another on a fact |
   | `other` | anything else worth keeping |

   A passage with the topic `myth` also has `story`: a short label in lower case, the same label in every source for the same story (`titanomachy`, `birth-of-athena`). `story` goes with the topic `myth` only. A passage with the topic `variant` says in `note` what it disagrees with.
5. **Sensitive content is harvested, not softened.** The guide's rules on wording (section 6) apply to the page, not to the evidence. `says` states plainly what happens.
6. **Editors' words are not the author's.** A footnote, an introduction or an index entry is harvested under the source `edition-notes`, in its own file, never under the author's source.
7. **Not found is recorded.** Every topic of the list that the source was searched for and has nothing on stands under `silent`. A page field may be marked "not known from the sources" only when every source that covers the pantheon is silent on it.
8. **Nothing is decided here.** Which passage a page uses, and which of two disagreeing sources it follows, is the Drafter's work by the rank of the sources. The Harvester keeps both.
