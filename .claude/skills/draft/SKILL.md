---
name: draft
description: Step 2 of the content chain. Writes the English page of a god, and the glossary entries it needs, from the evidence files; or revises the sentences that the pre-check or a settled flag sent back. Use after the harvest, and again after every pre-check with findings.
---

# Draft

**Arguments:** `<pantheon>/<god>`; for a revision also the ids to change and what is wanted.

**Goal:** `content/gods/<pantheon>/<god>.yaml` in English, exact, modest and fully cited, ready for a Checker who will look for every word the cited lines do not carry.

## Read

1. `CLAUDE.md`; `docs/CONTENT-GUIDE.md`: sections 2 to 9, 11 and 12, the checklist "2 Draft" in section 15, and the decisions in section 17. An Egyptian page follows **section 4.6**. A Roman page follows **section 4.2**: other lengths, worship and festivals as sections of their own.
2. `docs/CONTENT-FORMAT.md`: sections 3, 5, 6, 7 and 10. The data in `content/data/`.
3. A finished page as a model of form, not of content: `content/gods/greek/zeus.yaml`.
4. `evidence/<pantheon>/<god>/index.md`, whole and in parts (it is long); then the full entry, with its `note`, of every passage you use.
5. `docs/SOURCES.md`, the ranked list.

## Steps

1. **Choose.** From the overview, take the stories in which the god is the actor and which the best sources tell. Fill the template of the guide's section 4 within its targets. A thin, exact page beats a rich, shaky one.
2. **Read the page itself.** A passage you need and the evidence lacks may be cited; list it in the report, so that the evidence is supplemented. For every passage you cite, read the stored text around it. The Harvester's `says` is a finding aid, not your source.
3. **Write** one statement per sentence, each with the citation of the highest-ranked source that says it: `source`, `work`, `passage`, `volume`, `pages` and the quotes that carry the words, copied from the evidence. A quote cannot run over a printed line number or a page head: take two. An editor's index of names counts as `edition-notes`. English texts only. No `check:`, no `checked:`, no `approvals`.
4. **Variants** where sources disagree (guide, section 7).
5. **Glossary entries** for what the reader needs (guide, section 4.4), in `content/glossary/`. Look first whether the entry exists. An approved entry is not changed: propose an added sentence in the report. Every new entry is linked from the page, in a sentence or as the `ref` of a relative or a symbol: an entry without a link is on no sheet and earns a warning.
6. **Data** the page needs and the lists lack (a domain, a kind of relation): add it to the file in `content/data/`, with a Polish label, and name it in the report.
7. **Shown quotes** (guide, section 9), proofread against the page image. For each one, look for the passage in a listed Polish printing (rows 3, 5, 9, 12, 16, 22, 26 of the list, and row 34 under the limit in the guide's section 9). If it is there and says the same, add it now as a further citation of the sentence with its **stored** text and without `shown`: the Translator adds the shown form later. After the English approval no citation can be added. Lelewel's _Edda_ has no stored text: `sources/passages/checks/edda-lelewel.md` says what stands where and how to fetch the image (`page-image.ts` does not serve these two scans). Read the quote from it and mark it `fromImage: true`. The site names the translator of a part by itself (`otherTranslators` in `sources.yaml`; guide, section 11).
8. **Not known:** a part of the template goes into `notKnown` only when every covering source was searched and is silent (the top of `index.md`). Otherwise leave it missing and report it.

## By pantheon

- **Roman:** which page a passage of Virgil or Ovid belongs to is decided by the three rules in the guide's section 8. Whether a listed Greek work tells the story too is looked up, not remembered: in `evidence/greek/` (`grep -rn 'story: ' evidence/greek`), and otherwise with `find.ts` for the Greek gods of the story in sources 1 to 7. This search only sorts; nothing is cited from it. Prefer Ovid, Virgil and Livy to Hyginus for the relatives, and Miller's index of the _Metamorphoses_ (`edition-notes`) where they only say "father". A shared myth is one sentence of about 20 words with a link to the Greek page (section 4.2), so three fit beside three Roman stories; put these sentences together in one last block of `myths`. _(place assumed)_ If the Greek page exists, take only myths that it tells: the sentence says that they are told there. _(assumed)_ A link leads to the page as a whole. If the Greek page is not there yet, name it all the same and list the myths in the report, for whoever drafts it.
- **Norse:** a claim that rests on `prose-edda` is written only if the entry's note says that the cross-check agrees. If it disagrees or was not found, leave it out and report it. Much of the _Poetic Edda_ is speech: name the speaker. Where `saxo` or `heimskringla` tells of the god as a man or a king, that is their version: name the source in the sentence. Nothing of Genzmer's stanzas (`.claude/skills/harvest/sources.md`).
- **Egyptian:** the guide's sections 4.6 and 8 ("Egyptian names"). The stories of Plutarch, Herodotus and Diodorus are cited from them and named as theirs; what the _Book of the Dead_ or the _Legends_ say of the same thing gives the main version of a fact (parents, who killed whom). The evidence keeps several gods of the name Horus apart: read the notes. `book-of-the-dead-renouf` was not harvested (a second translation of the same texts): look a chapter up there when Budge's is unclear, and cite it if it says it better. Model of form for the two sections worship and festivals: `content/gods/roman/jupiter.yaml`.
- **Names:** the page's own name, whatever the book prints (guide, sections 8 and 12).

## Before you hand over

The first draft of the pilot claimed slightly more than its lines in many places. Read each sentence beside its quotes, as the Checker will:

- [ ] Who "he", "she" or "they" is stands in the cited lines. If they print only "the father" or "his son", a second quote or citation gives the nearest line with the name.
- [ ] In the summary and the relatives, the cited lines name the god: "the Father of men and gods" or "I" is not enough.
- [ ] A riddle or a bargain has its question, a battle its outcome.
- [ ] One statement per sentence. Two verbs with two facts are two sentences.
- [ ] Every number, "first", "alone", "all" and "some" is in the lines, in that strength; none of theirs that matters is lost.
- [ ] What a character says is given as that character's words: `In the *Iliad*, Poseidon says that …`.
- [ ] A source that disagrees with itself is cited on both sides (guide, section 7, rule 5).
- [ ] The address is that of the quoted words, counted on the page, and no wider than they need. The pages are those the quotes stand on.
- [ ] Every person, people and place is explained at first mention, or linked, or left out.
- [ ] A story that is set up is resolved: a prophecy comes true, a captive is freed or stays bound.
- [ ] The order of blocks does not suggest another order of events than the source has.
- [ ] Every relative has a `ref` (a page, an entry, or a person of `content/data/people.yaml`), every child its `otherParent`, and the relation stands on the other god's page too, or `oneSided` says why not (format, section 6).
- [ ] The summary says nothing the page does not support; the relatives agree with the text.
- [ ] The word targets are met: `node .claude/skills/draft/measure.ts <pantheon>/<god>`

## A revision

1. Read the `check:` notes and the flags in the files, and the list you were given.
2. Change only what is named. A changed sentence, citation or quote makes its verdict stale: that is intended. Leave every `check:` block as it is, stale ones too, and never delete a flag of someone else. A sentence you do not touch stays byte for byte.
3. If the evidence lacks something, do not search the books yourself: ask in the report for a supplement (`harvest`), with the lines you need.
4. If a new sentence is needed, it gets a new id. An id is never used again for another sentence.
5. In an approved file, change nothing but what the list names: every change makes the approval stale.

## Boundaries

You write the page, `content/glossary/**` and additions to `content/data/*.yaml`. Evidence files are not yours: report an error in them. A doubt you cannot settle becomes a flag (`by: drafter`, `status: open`), as a short question with **one recommendation**: the session takes it (guide, section 17, "Standing rule"). Scratch work goes into a folder from `mktemp -d`. No commits, no subagents. If the format cannot hold what the guide asks, write the nearest honest form and report the gap.

## Must pass

`npx prettier --check` on your files; `node tools/content/validate.ts` without problems, and `node tools/content/check.ts` with 0 errors (the missing image and the missing Polish are notes at this step); every warning and note read and answered (`passage-approximate` means: look at the page). In a revision `verdict-stale` is expected for the changed sentences.

## Report

Fields filled, word count · stories chosen, stories left out and why · each choice between disagreeing sources · pages looked at as images · errors found in the evidence · gaps, and data added with its Polish label · open questions, each with a recommendation · the results of both checks. In a revision: per point what you did, **the ids that changed and the new ids**, and what you decided against the Checker, with the reason.
