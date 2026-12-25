---
name: harvest
description: Step 1 of the content chain. Collects every passage that one listed source has about one god into evidence/<pantheon>/<god>/<source>.yaml, or plans a god's harvest over sources and agents. Use before a page is drafted, or when the Drafter or the Checker found a gap in the evidence.
---

# Harvest

**Arguments:** `<pantheon>/<god> <source>`, for example `norse/odin poetic-edda`; several sources mean one file for each. With the god alone you are the session that plans the harvest: read "For the session" first.

**Goal:** one evidence file, complete and trustworthy, for one god and one source. The Drafter writes the page from these files and from nothing else.

## Read

1. `CLAUDE.md` (rule 1 governs this work) and `evidence/README.md` (the format and its eight rules: follow them exactly).
2. `docs/CONTENT-GUIDE.md`: section 2, section 4.1 or 4.2 (Roman) for what a page needs, sections 7 and 8, and the row of your source in the table of section 11.
3. `sources.md` beside this file: how each source is searched and what to watch for in it.
4. `sources/passages/checks/<source>.md` (addresses and quirks), and the entry of the god in `sources/names/<source>.json` (the forms and their notes).
5. `sources/NAMES.md`, "Finding the passages of a god" and "Limits"; `sources/README.md`, "The text file".

## Tools

```
node tools/sources/find.ts <pantheon>/<god> --source <source> --content text --count
node tools/sources/find.ts <pantheon>/<god> --source <source> --content text --context 3
node tools/sources/find.ts <pantheon>/<god> --source <source> --content text --only check
awk 'BEGIN{RS="\f"} /^\[\[page 88 /' sources/library/<volume>/text.txt
node tools/sources/passages.ts resolve <source> "<address>"
node tools/sources/passages.ts page <volume> <scan page>
node tools/sources/page-image.ts <volume> <scan page> <file.jpg>
```

The `awk` line prints one scan page (here 88). `resolve` takes the address with the work in front (`theogony 453–506`); the evidence file has the work in `work` and the rest in `passage`. Fetch a page image only when the stored text is unclear and it matters.

## Steps

1. Run the counts and note them for `search`. An existing evidence file is supplemented, never written anew: keep its ids and its story labels.
2. Read every hit in context, the flagged ones too, and decide whether it is the god. Where the source has a continuous account (a poem, a chapter, an article), read it whole: the god is often only "he", "the father", a by-name. The name map misses some places: compare the hits with the book's own index, and in a bilingual edition search the facing original too (recognised Latin prints "luppiter", "lovis"). Long pages are easier to read when you write a range of them to a scratch file.
3. Keep a passage when it says something a page could state: a relation, a domain, a symbol, a by-name with its meaning, a deed, worship, a festival, a description, a disagreement. Skip oaths, formulas and bare mentions; record each by-name once. If only a footnote says that a figure or a by-name is the god, keep the passage with a note that says so; the footnote itself goes to `edition-notes`. If the lines name no god at all, keep it only when the scene leaves no doubt, and say so.
4. Give a long story one entry per step, each with its own narrow address, pages, `says` and quote, and the same `story` label. Before you make a label, look for one in use:
   `grep -rhoE 'story: .*' evidence | sort | uniq -c`
5. Write into `note` what the Drafter and the Checker will need:
   - who "he", "she" or "they" is, when the lines do not print the name: the nearest line that does, with its address and words;
   - who speaks, when a character says it, and to whom;
   - what a `variant` disagrees with; a damaged text; an address that you placed by reading.
6. Copy quotes from the stored text exactly, errors included. Take the words that carry the fact, with subject and verb. A quote starts and ends with a whole word: cut around a word broken at a line end, a printed line number or a marginal note, with two quotes if need be.
7. Record under `silent` each topic you searched for and did not find.
8. Set `coverage: full` only if every hit was read in context. Otherwise `partial`, and `unread` says exactly what was not read. `full` speaks of hits, not of pages: write into `search` which pages without a hit you read and which you only searched.
9. The topic `variant` stands on each passage that disagrees, with another source or within this one; the note names the other side.

A complete file is not a long one: with hundreds of hits, 30 to 150 passages are usual.

## Discipline

- Nothing from memory: no relation, no story, no identification the passage does not make. If you know something the page does not print, it stays out.
- Names are recorded as printed (`names`), whatever the pantheon. Nothing is corrected.
- What an editor says (footnote, introduction, index) never goes into the author's file. Report it; it is harvested as `edition-notes` (`sources.md`).
- Two passages that disagree are both kept. Choosing is the Drafter's work.

## Boundaries

You write `evidence/<pantheon>/<god>/<source>.yaml` for each source you were given, and nothing else: not `index.md`, not the file of another agent's source. Scratch work goes into a folder from `mktemp -d`. No commits, no subagents, no new dependencies. Other agents may be at work in the repository: leave their files alone.

## Must pass

`node tools/evidence/check.ts evidence/<pantheon>/<god>/<source>.yaml` with 0 errors. Read every note it prints: "cannot be exact" means that you look at the page. In `aeneid`, `fasti` and `metamorphoses` it stands on every passage, because the English lines are estimated: there you set each address by the facing Latin and look for the other notes among them. The check does not compare `says` or `names` with the page: that is your work.

## Report

Hits, read, kept, by topic · story labels, new ones marked · by-names · relations with addresses · where the source disagrees with itself · `silent` · coverage and what is unread · damaged text, doubtful addresses · editors' notes worth harvesting · what you did not verify.

## For the session

1. Count for every source: `node tools/sources/find.ts <pantheon>/<god> --count --content text`, and again with `--content notes`. Choose the sources with the table in `sources.md`.
2. Divide them over agents, one writer per file. When the pages of a whole pantheon are to be written and its books tell of many gods at once (the Egyptian books do), give an agent one book and all the gods: it reads the book once and writes one file for each god, `says` and quotes chosen for that god. Otherwise work god by god. One large source is one agent's work; two or three small ones fit together. `prose-edda` and `juengere-edda` go to one agent, because the first is checked against the second. At most three agents run at once. How to start an agent: `.claude/skills/god-page/SKILL.md`.
3. Give each agent the labels in use and, for stories you can foresee, the labels to use, with a word on what each covers where two stories are alike. For a god with a counterpart, take the labels of the counterpart's `index.md`. Agents that work side by side cannot see each other's.
4. When all have reported, make the labels one: list them with
   `grep -noE 'story: .*' evidence/<pantheon>/<god>/*.yaml`
   and read the passages before you call two stories the same. This is an edit of labels only.
5. Harvest `edition-notes` last, by one agent, from what the others reported.
6. After **every** change to an evidence file, write the overview again; the check fails while it is out of date:
   `node tools/evidence/check.ts --index <pantheon>/<god>`
   `node tools/evidence/check.ts <pantheon>/<god>`
7. Read "Sources" at the top of `index.md`: what is partial, what has no file yet, and which topics every source is silent on. Only the last may become `notKnown` on the page, and only when no covering source is missing or unread on that topic.
8. Commit the evidence by path, one commit per source or group.
