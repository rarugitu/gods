# Content guide

Status: version 1.1, 2026-12-24. Version 1.0 was approved by the owner on 2026-12-23 (gate G2). The owner's decisions of that day on points 26, 27 and 29, and the standing rule of 2026-12-24 on questions and approvals, are recorded in section 17

This is the manual for the agents that draft, check and translate pages, and the yardstick the Checker judges by. It applies [`PRD.md`](PRD.md) (sections 3 to 9) and [`PLAN.md`](PLAN.md) (section 7). Where it disagrees with the PRD, the PRD wins and this guide is wrong.

Items marked *(assumed)* were chosen by Claude where the PRD is silent. They are collected as questions in section 17. The syntax of the content files is in [`CONTENT-FORMAT.md`](CONTENT-FORMAT.md); this guide says what to write and names the field it goes into, not how the field is marked up.

Examples with "X" and "Y" are schematic. Examples with real names come from the stored text of the listed printings; section 16 says where each kind of statement was checked.

## 1. Purpose and audience

- Readers are curious adults browsing out of interest. Write plain language with some depth, and assume no knowledge: no Greek, no Latin, no earlier reading.
- The site is for a general audience. Every sentence and image must be fit to read aloud in a museum gallery with a school group in the room. *(test assumed)*
- The site reports what the listed books say. It does not judge, explain away or update them.

## 2. Working from the sources

1. **Draft from the evidence file, never from memory.** The evidence file holds the passages the Harvester found for the god. If a sentence cannot point to a passage in it, the sentence is not written.
2. **A well-known "fact" that is not in the listed books is left out.** If it seems essential, it is still left out, and the report names it. Do not write it "for now".
3. **Read the passage, not its reputation.** Hesiod, *Theogony* 453–458 lists the children of Rhea and Cronos as "Hestia, Demeter, and gold-shod Hera and strong Hades [...] and the loud-crashing Earth-Shaker, and wise Zeus". The passage does not name Poseidon. A sentence that says "Poseidon" here needs a second passage that says who the Earth-Shaker is.
4. **Rank decides.** The order of [`SOURCES.md`](SOURCES.md) decides the main version, the first citation and what the family tree shows.
5. **Group A** (rows 1–27) carries the myths. **Group B** (rows 28–34: the editors' introductions and notes, Smith's *Dictionary*, Bulfinch, and four books on Egypt) supplies background and fills gaps. It never overrides group A, and it is named in the sentence (section 5). Keep background short and prefer what the ancient texts themselves say.
6. **Group C** (rows 35–37: the original texts, Hyginus, Neckel and Niedner's German *Edda*) is read in our own translation. It ranks last, is used only where groups A and B are silent or need a cross-check, and is marked "our translation" (section 11).
7. **Anderson's *Prose Edda* (row 15)** is rated unreliable by a later bibliography (`SOURCES.md`). Every claim whose best support is `prose-edda` is compared with `juengere-edda` or the Old Norse text before it is written. If they agree, cite `prose-edda` and record the cross-check in the evidence file. If they disagree, do not use Anderson's reading: leave the claim out and report it. *(procedure assumed)*
8. **The Polish printings** (rows 3, 5, 9, 12, 16) supply Polish quotes. Claims are drafted from the English edition of the same work, and a difference between two translations of one work is not a variant. *(assumed)*
9. **Recognised text has errors.** The stored text of a scan is never edited. A quote that will appear on a page is proofread against the page image, and the image wins (section 10 lists typical errors).
10. **Typed-out copies** (Project Gutenberg) only help to find a passage. Claims and quotes come from the scan.
11. **Names and addresses come from the tools.** `node tools/sources/find.ts <pantheon>/<id>` lists where a source names a god, under every form it prints ([`sources/NAMES.md`](../sources/NAMES.md)); `node tools/sources/passages.ts resolve <source> "<address>"` gives the scan page of an address ([`sources/PASSAGES.md`](../sources/PASSAGES.md)).

### Known quirks of the stored editions

What the checks of the library found. The files named are in `sources/`; `checks/` is `sources/passages/checks/`.

| Edition | What to know | Written down in |
|---|---|---|
| `metamorphoses-1`, `metamorphoses-2` | Replaced on 2026-12-23 by scans of printings of 1929 | `FETCH-METHOD.md`, "Printing statements on the title pages" |
| `bulfinch` | Replaced on 2026-12-23 by a scan whose title page is dated 1855 | the same |
| `odyssey-1` | A leaf is missing, printed pages 309–310: no English of 9.76–104, no Greek of 9.105–131 | `checks/odyssey.md` |
| `hesiod-hymns`, `odyssey-2` | The Greek was recognised as noise. It can be read on the page image only, and no file can hold it as a checked quote yet (section 17) | `FETCH-METHOD.md`, "What the recognised text is like"; `checks/hesiod.md`, `checks/odyssey.md` |
| `apollodorus` | Frazer's notes fill much of nearly every page. They are cited as `edition-notes` by printed page, never as Apollodorus, and they use Roman names | `checks/apollodorus.md`; `names/apollodorus.json` |
| `iliada`, `eneida`, `przemiany` | The lines are the translator's own count. In `iliada` the head "w. 566" counts the lines before the page. The Latin pages of `przemiany` have a count of their own, with breaks: read it off the page image | `PASSAGES.md`, "What the Polish editions showed" |
| `edda-lelewel` | No recognised text: quotes are read from the page image (`fromImage`). The edition of 1807 names no author and is an abridgement of Mallet, not a translation of the Edda | `checks/edda-lelewel.md` |
| `saxo` | Saxo's own text names six of the fourteen gods: Odin, Thor, Balder, Frigga or Frigg, Frey, and "Proserpine" for Hel. The rest stand only in Powell's introduction and the index | `names/saxo.json` |
| `smith` | No entry for the Roman Apollo; "CERES" only points to Demeter; printed page 1 of volume III is not in the scan | `checks/smith.md` |
| `hyginus` | Fables 207–218, 226–237 and 262–268 are lost. Schmidt orders the fables his own way, so an address gives the printed page too | `checks/hyginus.md` |
| `juengere-edda` | Fraktur, recognised with many errors; printed pages 246–247 are scanned twice; some stanzas are Genzmer's (section 11) | `checks/juengere-edda.md` |
| No address | Cannot be cited: the other pieces of the Hesiod volume (the *Shield of Heracles*, the *Catalogues of Women*); the *Heimskringla* beyond the Ynglinga Saga; the "Strophenverzeichnis" and the grammatical treatise of the German *Edda* | `checks/hesiod.md`, `checks/heimskringla.md`, `checks/juengere-edda.md` |
| "Hades", "Hel" | Often the place, not the god; the name maps flag the forms `ambiguous`. Read every hit | `NAMES.md`; the name maps |

## 3. Writing claims

Content is stored one sentence per claim, each sentence with its own citations, English and Polish side by side.

**In the file** (`CONTENT-FORMAT.md`, section 5). A claim has an id, its text in each language, and either `cites` or `exempt` (the reason why the sentence needs no citation). A citation names the source, the work, the passage, the volume and the scan pages, and holds the supporting passage as a quote, word for word as the *stored* text has it, so that the quote check finds it and a reader sees claim and passage together on the review sheet. Links, foreign words and titles inside a sentence use the inline marks of that section.

**What needs a citation.** Everything on a god page, a group page, a glossary entry and an introduction is a statement about mythology or about a source, background included: plot, relatives, domains, symbols, worship, festivals, dates, where a story is told, what a name means, and that two gods are counterparts. Each item in the lists of domains, symbols and relatives is a claim too.

**What does not:** headings; a sentence that only points to another page (`exempt`, with the reason); the fixed marker "not known from the sources" (`notKnown`); other spellings of a name (a citation is optional there; section 12); image credits and alt text.

**Rules for a sentence:**

| Rule | Not this | This |
|---|---|---|
| One checkable statement per sentence | "X, who rules the sea, marries Y and builds the walls of Z." | Three sentences, each with its passage |
| A relative clause or a phrase in apposition is a claim | "X, the daughter of Y, …" when the cited passage does not give the parent | Drop the phrase, or add the passage that gives it |
| An adjective is a claim | "the jealous X" | Only if the passage says so |
| Cause and motive are claims | "X does this in revenge." | Only if the passage gives the motive |
| "Always", "only", "first", "most" are claims | "X is the oldest of the gods." | Only if the passage says so |
| Say who someone is at first mention | "Y helps him." | "Y, his sister, helps him." (and the passage must support "his sister") |

- **Length:** 12 to 20 words is the aim; 25 is the ceiling. *(assumed)*
- **Two passages on one sentence** are allowed when the statement needs both, for example a name from one and the deed from another. Every part of the sentence must rest on at least one of its citations. If a sentence needs three passages, split it. *(assumed)*
- **Narrow citations.** Cite the lines that carry the claim, not the whole episode. A range longer than about 60 lines or one chapter is too wide for a single sentence. *(assumed)*
- **Evidence is approved with the text.** The approval of the English page covers each citation's volume, scan pages and stored quotes (`CONTENT-FORMAT.md`, section 10). A change to any of them afterwards makes the approval stale, and the page is checked and approved again.

## 4. Page templates

A part of the template with nothing in the sources is listed in the file's `notKnown`, and the site prints "Not known from the sources." there (Polish wording: section 17). It is listed only after the Harvester has searched every source that covers the pantheon, and the evidence file records that search. Never fill a gap with a guess. A part that is neither filled nor listed is missing, and the page is not done.

### 4.1 God page (Greek and Norse)

| # | Field | What goes in | Target *(assumed)* |
|---|---|---|---|
| 1 | Name | Main name in each language, original form with its language, other spellings (section 12) | – |
| 2 | Pantheon | Greek, Roman, Norse or Egyptian | one value |
| 3 | Domains | What the god is god of, as short labels | 2–5, each cited |
| 4 | Symbols | Animals, plants, objects and attributes the sources give the god | 0–5, each cited |
| 5 | Relatives | Parents, siblings, consorts, children, as the highest-ranked source gives them | each cited; at most 12 children, those who appear on the page or have a page first |
| 6 | Summary | Who the god is, what the god rules, the place in the family, the one or two best-attested stories | 3–5 sentences, 60–100 words |
| 7 | Main myths | Blocks with a heading of up to six words; each block tells one story in order | 3–6 blocks of 3–8 sentences (60–160 words) |
| 8 | Variants | Alternatives to statements above (section 7) | 0–5, each 1–2 sentences |
| 9 | Quotes | Short word-for-word quotes (section 9), each a quote of a citation that is marked as shown | 0–3 |
| 10 | Citations | The notes at the foot of the page, generated from the sentences | – |
| 11 | Image | One image with its record (section 14) | 1 |

Running text of the whole page: 400 to 900 English words, never above 1,000. A thin page is fine; do not pad.

### 4.2 Roman god page

A Roman page carries the Roman side only (PRD, section 4). It is shorter: 200 to 500 words.

- **Name, domains, symbols, relatives:** only as the Roman sources give them (rows 8–13, and Roman matter in rows 28–30 and 36). Nothing is copied from the Greek page.
- **Summary:** 2–4 sentences on who the god is for the Romans.
- **Worship and festivals:** two sections of their own in the Roman page template (`content/data/pantheons.yaml`), each filled or listed in `notKnown`: temples, priests and rites in the first, feast days in the second, 2–6 sentences in all. *(length assumed; draft 0.1 proposed one block among the main myths: section 17)*
- **Stories found only in Roman sources:** 0–3 blocks, as in 4.1.
- **Shared myths:** one sentence per myth and a link to that myth on the Greek page; at most five. *(number assumed)* Pattern: "[Roman author] tells of [Roman god] the story of [myth]; it is told on the page of [Greek god]." In Polish: „[…]; można o tym przeczytać na stronie [greckiego boga].” The sentence cites the Roman passage. The pairing itself must be one a listed source makes (section 8).

### 4.3 Group page

For a group of gods, and for gods too thin for a page of their own. Fields as in 4.1, plus **Members**: each member's name and one to three cited sentences. Summary 3–5 sentences; 1–4 myth blocks; 300 to 700 words. Phase 1 has no group pages. The original form of a member's name is not a field: it stands on the member's own page, where there is one.

What the first group page, the Muses, has settled (2026-12-28):

- **A member** is a relative of the kind `member`, with a `ref`. The sentences about the members stand together in one myth block with a title of its own ("The nine sisters"), with ids such as `clio-1`. This block may be longer than others; it does not count among the 1–4.
- **`symbols` and `domains`** hold only what the sources give the group as a whole. The sign of one member stands in the sentence about that member.
- **A source of group B** that carries the whole block is named in its first sentence; the next ones may say "its" or "the list" as long as no other source comes between.
- **Relatives of one member** (the children of Calliope) stand in the sentences only.

### 4.4 Glossary entry

- **What earns an entry:** a giant, monster, hero, mortal, place or object that a page names and that has no page of its own, when the reader needs it to follow the sentence or it appears on two or more pages. *(test assumed)*
- **Gods do not get entries.** A god without a page yet is named with a few identifying words ("his father Cronos"), and those words are covered by the sentence's citation. One exception: a group of gods without a page of its own, such as the Titans, may have an entry. *(owner, 2026-12-24)*
- **Length:** headword in both languages, original form, 1–3 cited sentences, 20–60 words.
- **When:** drafted with the page that first needs it, checked with it and shown on the same sheet (plan, decision 8). Later pages reuse the entry and may propose one added sentence.

### 4.5 Introduction to a mythology

400 to 600 words in four to six headed sections: where the stories come from (which listed works, each statement about a work cited to its edition or to group B), the main gods with links, and how the world and its beginnings are told in the highest-ranked sources. Same rules as a god page: one claim per sentence, every sentence cited. *(shape assumed)*

The Norse introduction may have up to 750 words: the owner asked on 2026-12-28 for a paragraph on the nine worlds.

### 4.6 Egyptian god page

As 4.1, with two sections more: **worship** and **festivals**, as on a Roman page, each filled or listed in `notKnown`. The running text is 400 to 900 words in all, less for a god of whom little is told; 2 to 5 myth blocks are enough. *(this section assumed, 2026-12-25)*

- **Say whose story it is.** The Egyptian texts (rows 19–22) hint at most myths and tell few; the connected stories come from Greek writers (rows 23–27). So the first sentence of a block names the book: "Plutarch, a Greek writer, tells that …", "In the *Book of the Dead* the dead person says that …". A reader must see at any place whether Egypt or a visitor speaks.
- **Rank decides here too:** an Egyptian text gives the family and the main version where it says anything; Plutarch, Herodotus and Diodorus follow, then the books of group B.
- **What a Greek writer explains** (the god "is" the Nile, the moon, the corn) is his explanation, never a fact about the god. One such sentence at most, with his name in it.
- **Spells are spoken by someone.** Most of the *Book of the Dead* is said by or for a dead person, who often speaks as the god. The sentence says so where it matters.
- **Budge's descriptions of the pictures** in the *Book of the Dead* are printed among the texts. They count as row 19 for what a picture shows, and as his opinion for what it means.
- **Quotes from Budge:** he sets a quotation mark at the head of every printed line of a speech, and line numbers such as "(4)" stand in the text. Take a quote from one printed line, or two quotes. A mark over a letter that the stored text has lost is restored in a shown quote after a look at the page image; the note `shown-differs` it earns is answered by that.
- **One story, several pages.** The page of the god who acts tells a part in full, the others in a sentence with a link. Osiris's page has his reign, the chest, the torn body, his return and the judgment of the dead. Isis's page has Byblos, the birth and hiding of Horus, the scorpions, the sting and healing of Horus, and the secret name of Ra; Horus's and Thoth's pages give the healing one sentence each. Horus's and Set's pages share the war and the lawsuit: Horus's has the claim and the victory, Set's the plot and his defeat, and also his place in Ra's boat.
- **Length:** five myth blocks with worship and festivals reach 900 words. Plan four, and three for the smaller gods.
- **Budge, Breasted and Müller** are named in the sentence when it rests on them alone. Their datings and theories stay out.
- **Counterparts:** a relative of the kind `counterpart` and one sentence, only where a listed book itself makes the equation (section 8).

## 5. Tone and style

**Voice.** Plain and calm, like a good museum label. Name things; do not decorate them.

| Topic | Rule |
|---|---|
| Tense *(assumed)* | **Present** for what happens in a myth and for what a book says ("X carries Y off"; "Hesiod says"). **Past** for what people did: worship, festivals, history ("The Romans kept the feast of X on that day"). The reader can then tell story from history, and the present does not suggest that a myth took place |
| Person | Third person. No "you", no "we", no questions to the reader |
| Hedging | No filler: "it is said that", "perhaps", "famously", "of course", "interestingly". Keep a hedge only where the source itself hedges, and then name the source |
| Interpretation | None of our own, and none newer than the books: no symbolism, psychology, origins of myths or modern scholarship |
| Judgement | No moralising, no praise or blame, no humour at the gods' expense |
| Reading level | Everyday words; one idea per sentence; every special term explained in the sentence or linked to the glossary |
| English *(assumed)* | British spelling, as in the PRD ("colour", "licence", "recognise") |
| Numbers *(assumed)* | Words for one to ten, digits from 11; digits always in citations |
| Dates *(assumed)* | "BC" and "AD" in English, "p.n.e." and "n.e." in Polish; centuries as "8th century BC", in Polish "VIII w. p.n.e." |
| Italics | Titles of works (*Theogony*); a foreign word at first use, with its meaning. Names of gods are not italic |

**When the sentence must name its source** *(assumed)*. A plain statement with a citation is the default. Name the source in the sentence itself when:

1. the sentence is a variant (section 7): "In Homer, X is the child of Z.";
2. it gives an explanation, a meaning of a name, a date, or a comparison between gods, whichever book it comes from: "According to Smith's *Dictionary*, Vesta is 'identical with the Greek Hestia both in name and import'.";
3. it rests only on group B or group C;
4. the source itself reports hearsay ("some say"): keep the hedge and name the source.

## 6. Sensitive content

Violent and sexual myths are stated plainly and briefly, without graphic detail (PRD, section 7). The line:

- **Name the act in one neutral word, once.** Then move on.
- **No detail of the body:** no wounds, blood, pain, sexual detail or anatomical words beyond the act itself.
- **Do not soften.** Force is named as force. Do not turn an assault into romance or consent.
- **Do not sharpen.** Where the source only says that a god "lay with" someone or had a child by them, say that, and no more.
- **No comment:** no moral verdict, no blame for the victim, no titillation, no joke.

| Subject | Acceptable | Not acceptable |
|---|---|---|
| Sexual assault | "X rapes Y." | "X seduces Y." / "X has his way with Y." / "X ravishes Y." / any description of the act |
| Abduction | "X carries Y off by force." | "X sweeps Y away." / "X steals a bride." |
| Unstated consent | "X has a son by Y." | "X rapes Y." or "X and Y fall in love.", when the passage says neither |
| Killing | "X kills Y with a spear." | How the wound looks, what flows, how long the dying takes |
| Mutilation | "X cuts off Y's hand." | Any description beyond the act |
| Child death | "Cronos swallows each child as it is born." (Hesiod, *Theogony* 459–460) | Dwelling on the child's fear or pain |
| Suicide | "X kills herself." (one neutral word for the means if the story needs it) | Method in detail; words such as "tragically" or "chose to end" |
| Incest | "X marries his sister Y." | Comment, euphemism or emphasis |
| Slavery | "X is taken as a slave." / "a captive" | "servant", "companion" or "handmaid" for a person the source shows as owned or taken in war |

- An old translation's euphemism ("ravished", "forced") does not settle what happened. Follow what the passage describes. If it is unclear whether force is meant, write the neutral form and flag the sentence.
- Polish uses the same level: „gwałci”, „porywa”, „zabija”, „odbiera sobie życie”, „niewolnica”, „branka”.
- **Quotes obey the same line.** A graphic passage is cited, never quoted.

## 7. Variants

**A variant exists** when two sources give answers that cannot both be true to the same question: who the parents are, who did the deed, how someone died, in what order things happened.

**Not a variant:**

- a detail that only one source gives and no source contradicts. It goes into the main text with its own citation;
- a different name or spelling for the same figure. It goes into the name list;
- silence. A source that does not mention something does not disagree;
- a difference between two translations of the same work (section 2, rule 8).

**Rules:**

1. The **main version** comes from the highest-ranked source that speaks to the point. It is stated plainly in the summary, the relatives or the myth, and cites that source first. A check enforces this.
2. Each **alternative** goes into the Variants field as one or two sentences, attributed by name in the text and cited: "In Homer, X is the child of Z." Each entry says which statement on the page it differs from.
3. An alternative for a **relative** is also recorded with that relative, because the family tree draws it as a dashed link (phase 2).
   - One variant is one version of the family. Two alternatives that do not belong together (the father is X in one book, Y in another) are two variants.
   - A relation is recorded on the pages of both gods. Where a limit or a good reason keeps it off one of them, the other says why (`oneSided`).
4. Keep **at most five** variants. *(assumed)* First those about birth, parents, consorts and children; then death; then others, higher-ranked sources first. Lists of minor versions in a reference book are not copied out.
5. Two passages of the **same work** that disagree are both cited, and the sentence says so.
6. Do not blend. Never build one story from two versions.

**What makes a relation** *(settled by the recommended option, 2026-12-26, after the review of the data for phase 2)*:

- **"Father" in a hymn or a prayer** is a parent only when the passage tells of descent. A god who is praised as "father of the gods", or addressed as the son of several gods in one breath, has no parent by that line.
- **Insults, and claims the source itself rejects,** make no relation. What Loki says of Freyja and Freyr, and what Saxo argues against, may be told in a sentence.
- **The other parent of a child** is recorded with the child: the union it comes from, "none" where a source says that one parent bore it alone, "unknown" where the listed sources are silent.
- **Order.** The children of one family stand in one order on every page, that of the highest-ranked list. For the children of Cronos it is Hesiod's (*Theogony* 453–458): Hestia, Demeter, Hera, Hades, Poseidon, Zeus.
- **Typhaon and Typhoeus** are two: Smith says that Hesiod has two.
- **An Egyptian text quoted in a modern book** has the rank of that book.

**What makes a domain or a symbol:** a god has a domain when a source gives the god what the line `means` in `content/data/domains.yaml` says, and then on every page alike. A symbol is what a source gives the god as a sign or a steady attribute, not a thing used in one story. The same thing has the same id and the same name on every page.

## 8. Greek and Roman gods are kept apart; names in the text

**The page uses the god's own name, whatever the book prints** (PRD, section 7).

- On a Greek page the god is Zeus, even when the passage prints Jupiter, Jove or Jowisz. The citation still points to that passage.
- The same holds for everyone else in the story: a Greek figure keeps the Greek name (the *Iliada* of 1800 prints "Latona" for Leto).
- On a Roman page the god has the Roman name, even when a book prints the Greek one.
- Which name stands for which god in which book is recorded in the name map (`sources/NAMES.md`; section 12 gives the main cases). Do not decide it from memory.
- **Two gods are called counterparts only where a listed source says so**, and the sentence cites it. Example: Evelyn-White's note on Hestia at *Theogony* 454 reads "The goddess of the hearth (the Roman Vesta), and so of the house."
- The build warns when a Roman god's name stands on a Greek page outside quotes and name lists, and the reverse.

**Where does a passage of Virgil or Ovid belong?** *(test assumed)*

1. **Rome and Italy.** The passage is about Roman worship, a festival, a temple, a rite, a day of the calendar, or about Roman and Italian people and places → Roman page.
2. **Told in a Greek work too.** The same story (same persons, same event) is told in a listed Greek work (rows 1–7) → it is a shared myth. It goes on the Greek page under the Greek names; the Greek work gives the main version, and what Virgil or Ovid tells differently is a variant there. The Roman page gets one line and a link.
3. **Told only in Roman sources** (rows 8–13 and 23) → Roman page, under the Roman names, even when the story is set in Greece. This follows the PRD's words "stories found only in Roman sources"; see question 6 in section 17. The Greek page may carry one cited line and a link to it. *(assumed)*

**The two Apollos.** The Greek and the Roman god share a name and have separate pages, `greek/apollo` and `roman/apollo` (section 12). They differ in content: the Roman page holds what rules 1 and 3 give it. A reference from another pantheon's page names the pantheon.

**Norse names.** The main English names are the anglicised forms of the PRD (Odin, Thor, Njord). The page uses them whatever the edition prints: Bellows prints "Othin", Anderson "Loke" and "Balder". For other Norse names follow the same pattern *(assumed)*: *ð* becomes d, *þ* becomes th, accents and *ǫ* are dropped, and the ending *-r* is dropped after a consonant (Heimdall) but kept after a vowel (Freyr) and where it belongs to the stem (Baldr). Bellows states the rule for *-r* in his introduction. The original Old Norse form and the editions' spellings go into the name list.

**Egyptian names.** The page uses the main names of section 12 for the fourteen gods, whatever the book prints: Mead's "Typhon" is Set, Budge's "Amen" is Amun, Macaulay's "Dionysos" is Osiris where Herodotus says that he is. A quote shows the changed name in square brackets. A Greek or Roman god is named on an Egyptian page only in the sentence about the equation, with a link. Where a Greek writer never says which Egyptian god he means (Hephaestus, Hermes, Helios, Aphrodite), the passage is used only if another listed book makes the equation, and the sentence cites both. Other gods and places have these forms, English and Polish (genitive) *(assumed; modern forms, as the PRD asks)*: Geb, Geb (Geba); Nut, Nut (Nut); Shu, Szu (Szu); Tefnut, Tefnut (Tefnut); Nun, Nun (Nuna); Atum, Atum (Atuma); Khepri, Chepri (Chepriego); Apep, Apop (Apopa); Mut, Mut (Mut); Khonsu, Chonsu (Chonsu); Nefertem, Nefertem (Nefertema); Imhotep, Imhotep (Imhotepa); Khnum, Chnum (Chnuma); Ammit, Ammit (Ammit); Heliopolis, Heliopolis (Heliopolis); Memphis, Memfis (Memfis); Thebes, Teby (Teb); Abydos, Abydos (Abydos); Busiris, Busiris (Busiris); Bubastis, Bubastis (Bubastis); Hermopolis, Hermopolis (Hermopolis); Byblos, Byblos (Byblos); Nedyt, Nedyt (Nedyt; Budge prints Netat). Terms: Horus the Elder, Horus Starszy (Horusa Starszego); Un-nefer, Unnefer (Unnefera); Ennead, Enneada (Enneady); djed, dżed (dżedu; the books print Tet); Field of Reeds, Pole Trzcin (Pola Trzcin; Sekhet-Aaru); Field of Peace, Pole Pokoju (Pola Pokoju; Sekhet-hetep); the Two Lands, Oba Kraje (Obu Krajów); the *Book of the Dead*, *Księga Umarłych* (*Księgi Umarłych*); the Papyrus of Ani, Papirus Aniego; the Metternich Stele, Stela Metternicha; the Pyramid Texts, Teksty Piramid (Tekstów Piramid); right and truth, prawość i prawda; the company of the gods, zgromadzenie bogów; words of power, słowa mocy; a spell, zaklęcie; a scribe, skryba (so that *pisarz* stays free for Plutarch and the other writers); the boat of Ra, barka, any other boat, łódź; crook and whip, laska pasterska i bicz. The scribe Ani is Ani (Aniego, Animu, Anim) and does not begin a Polish sentence, because *ani* is also a conjunction; Nu, Usert, Sais, Mendes, Mut-hetep, Kebehet, Anupet, Antajopolis, Kynopolis, Siut, Epifi and Choiak are not declined. Lesser names: Amset (Amseta), Hapi (Hapiego), Duamutef (Duamutefa), Kebehsenuf (Kebehsenufa); Ramzes II (Ramzesa II), Hyksosi (Hyksosów), the king Apepa (Apepy; not the serpent Apop), Nebseni (Nebseniego), Hepzefi (Hepzefiego); Harpokrates (Harpokratesa), Makedon (Makedona), Hermanubis (Hermanubisa), Upuaut (Upuauta), Anteusz (Anteusza); Neb-er-tcher, Neb-er-dżer (not declined); Re-Harachte-Atum (Re-Harachte-Atuma); Hermopolis in Egyptian, Chemennu (not declined); Khepri, instrumental Cheprim; Thot, vocative Thocie. Men's names that end in a consonant are declined (Dżedbastet, Dżedbasteta), women's names are not. Amun-Ra, Amon-Ra (Amona-Ra); Hunefer (Hunefera), Maneton (Manetona), Aton (Atona), Setos (Setosa), Seker (Sekera), Mihos (Mihosa), Bata (Baty), Synaj (Synaju), Apt (Aptu, plural Apty), Stela z Kanopos (Steli z Kanopos); not declined: Ehi, Herakleopolis, Pachet, Sahure, Amonet, Nesi-Chonsu, Nebre, Pepi, Ptah-Seker-Asar, Dendera after "miasto"; the seven Hathors, siedem Hathor, with the verb in the singular. Horus the Child, Horus Dziecko (Horusa Dziecka); the winged disk, uskrzydlona tarcza; *jastrząb* where the book prints "hawk", *sokół* where it prints "falcon". An English mile in the words of a modern scholar is "mila angielska", without conversion; a mile in a myth is "mila". Titles: *The Destruction of Mankind*, *Zagłada ludzkości*; *The Book of Knowing the Evolutions of Ra*, *Księga poznania przemian Ra*; *The Legend of Ra and Isis*, *Legenda o Ra i Izydzie*; the *Book of Breathings*, *Księga Oddychania*. The Ancient (Old) Empire, Stare Państwo; the Fifth Dynasty, V dynastia; the hall of the two Maats, sala dwóch Maat; reed pen and palette, trzcinowe pióro i paleta; to be in Ra's place, zająć miejsce Ra. The books print Seb or Keb for Geb, Tem for Atum, Khepera for Khepri, Amit for Ammit, Annu for Heliopolis, Khensu for Khonsu, Ikhnaton for Akhenaten (Polish Echnaton), Tutenkhamon for Tutankhamun (Tutanchamon), Sanacharib for Sennacherib (Sennacheryb); a page may use the modern form for these without a citation of its own, as with Bellows's "Othin".

**Other figures.** A figure without a page has one main form per language *(assumed)*: in English the form of the highest-ranked English edition that names the figure (so "Cronos", as Evelyn-White prints, not "Cronus"); in Polish the form common in modern Polish.

## 9. Quotes

- A quote **illustrates**; it never carries a claim. The sentence beside it stands on its own citations.
- **Short and few** *(assumed)*: up to 40 words of prose or four lines of verse; up to three quotes on a god page, two on a Roman page, one in an introduction, none in a glossary entry.
- Every quote has its own citation and passes the sensitive-content line (section 6).

**English pages** quote the listed English edition **exactly as printed**: spelling, capitals, punctuation ("Othin" stays "Othin").

| Case | Rule |
|---|---|
| Words left out | `[...]` |
| A word changed or added | Square brackets: "[Zeus]" |
| Another pantheon's name in the passage *(assumed)* | Prefer another passage. If none will do, put the god's own name in square brackets, as in Polish quotes |
| Line-end hyphens, page headings, note marks | Not part of the text; left out without a mark |
| Verse | Line breaks kept. Prose is run on |
| First letter | Not changed. Start the quote where the capital already fits, or bracket the letter |

**Polish pages:**

1. Where a listed Polish translation of the work exists, quote it, by the rules of section 10: the *Iliada* (row 3), the *Odyseja* (row 5), the *Eneida* (row 9), the *Przemiany* (row 12), Lelewel's *Edda* (row 16, read from the page image), Śmieszek's Egyptian texts (row 22), the *Dzieje* of Herodotus (row 26). A translation in Święcicki (row 34) is quoted only where it follows a scholar named in `SOURCES.md`, "Notes on editions"; the note then says whom he follows. An Egyptian text for which he names nobody is not quoted (`sources/passages/checks/swiecicki.md` lists whom he follows where).
2. Otherwise translate the English quote ourselves and mark it as ours (`ours: true`). The site then closes its citation with „cytat w przekładzie własnym”, in one pair of brackets with the language of the translation (section 11).
3. If the Polish translator left the passage out, or renders it so freely that it no longer shows what the sentence says, use rule 2 and say so in the report. *(assumed)*

**A quote is kept in two forms** (`CONTENT-FORMAT.md`, section 5, "Quotes"):

- **Stored** (`text`): copied from the library's stored text, recognition errors included, for the quote check and the claim review. For a volume without recognised text (Lelewel's *Edda*) it is read from the page image and marked `fromImage`. A quote with this form only is evidence and never appears on the site.
- **Shown** (`shown`, per language): what a page prints. English: the words of the edition, corrected against the page image where the recognition erred. Old Polish: modern spelling by section 10. Our own translation: its words, marked `ours`.

The reading from the page image has no field of its own; the review sheet links to the scan page beside both forms.

## 10. Old Polish quotes

The listed Polish printings date from 1800 to 1924. Their quotes are shown in modern spelling and with the gods' modern names (PRD, section 7). **Only spelling changes.** The words, their forms, their order and the verse lines stay.

### 10.1 Spelling changes that are allowed

This list is closed. Each feature was seen in the scans; "scan" is the scan page of the volume.

| # | Old print | Becomes | Seen in |
|---|---|---|---|
| 1 | *y* for *j* after a vowel | śpieway → śpiewaj; tey → tej; woysku → wojsku | `iliada-1`, scan 24 |
| 2 | *i* for *j* before a vowel | iego → jego; maiąc → mając; iest → jest | `iliada-1`, scans 24, 28 |
| 3 | Capital *J* for *I* | Jż → Iż | `iliada-1`, scan 28 |
| 4 | *x* for *ks* | XIĘGA → KSIĘGA; xiążę → książę | `iliada-1`, scan 24; `przemiany-1`, scan 54; `odyseja`, scan 60 |
| 5 | *é* (and *ó* in *-óm*) | niczém → niczem; swéj → swej; dłużéj → dłużej; Grekóm → Grekom | `iliada-1`, scans 27, 28; `odyseja`, scan 57; `przemiany-1`, scan 100 |
| 6 | *y*, *j*, *ij* after a consonant in borrowed words and names | Pryama → Priama; tyarę → tiarę; Etyopy → Etiopy; OWIDJUSZA → OWIDIUSZA; Libja → Libia; Dijany → Diany; melodją → melodią | `iliada-1`, scan 24; `odyseja`, scan 57; `przemiany-1`, scans 41, 54, 100 |
| 7 | Long *s* (ſ) | mnóſtwo → mnóstwo; rycerſkie → rycerskie | `iliada-1`, scan 24 |
| 8 | Capitals without their mark | Ze → Że; Zaden → Żaden | `iliada-1`, scan 27 |
| 9 | Soft and nasal marks the old print leaves out; *l* for *ł*, where the same book prints *ł* in the word elsewhere | spi → śpi; spiewów → śpiewów; imie → imię; szczególowo → szczegółowo | `przemiany-1`, scan 100; Bronikowski's Herodotus, 2.171 |
| 10 | *s* for *z* before a consonant | roskaz → rozkaz; rospaczy → rozpaczy; wynalascy → wynalazcy | `przemiany-1`, scans 42, 45, 100 |
| 11 | Words written together | niedał → nie dał; niewidział → nie widział; Jużby → Już by; zemną → ze mną | `odyseja`, scans 57, 59; `przemiany-1`, scan 100 |
| 12 | Words written apart | Dla tego → Dlatego; dla czego → dlaczego | `iliada-1`, scans 27, 28 |
| 13 | Capitals on common words | Bóg → bóg (of a pagan god); Nimf → nimf; Bożków → bożków; Bogini → bogini | `odyseja`, scan 57; `przemiany-1`, scans 41, 100 |
| 14 | Spacing and quote marks | No space before , ; : ? !; the printed marks („ … „ or » … «) become „…” | `iliada-1`, scans 24, 27; `odyseja`, scan 58 |

The first letter of a verse line keeps its capital. Commas, dashes and full stops stay as printed. *(assumed)*

### 10.2 What is not changed

| Kept | Examples (as printed) |
|---|---|
| Vocabulary | zelżon, druchów, ninie, Znidź |
| Grammar and endings | Greki (for *Greków*), słowy, ramiony; the endings *-em*, *-emi*: "bardzo mi iest miłem" rhymes with "wzgardziłem" (`iliada-1`, scan 28), "z czarnemi oczyma", "sprzecznemi" |
| Word forms that sound different | ślachetny, nadgrodę (`iliada-1`, scan 27), mięszali (`odyseja`, scan 61), bohatyrami (`przemiany-1`, scan 47) |
| Word order | always |
| Verse lines | One line of verse is one line of the quote. A line the printer broke to fit round an ornament is still one line (`odyseja`, scan 56) |

When in doubt whether a difference is spelling or a different form, keep the printed form and list it in the report. *(assumed)*

### 10.3 Names of gods in old Polish quotes

| Case | Rule | Example |
|---|---|---|
| An old spelling of the same name | Modern form, no mark | Zews → Zeus; Pozejdon → Posejdon; Atene → Atena; Dyonizos → Dionizos (`odyseja`); Dyana, Dijana → Diana (`iliada`, `przemiany`); Wenera → Wenus (`eneida`) |
| A Roman name for a Greek figure, in a quote on a Greek page | The Greek name in square brackets, in the case the grammar needs | Jowisza → [Zeusa]; Jowiszowi → [Zeusowi]; Juno → [Hera]; Latony → [Leto] (`iliada`) |
| A Greek name for an Egyptian god, in a quote on an Egyptian page (the *Dzieje*, and the English Herodotus, Plutarch and Diodorus in the same way) | The Egyptian god's main name in square brackets, only where the book itself says which god is meant | Dionyzos → [Ozyrys] (`herodot`) |
| A byname the original also uses | Kept | Pallas, Feb, Kronid |
| On a Roman page | Roman names are the gods' own: modern spelling, no brackets | Juno → Junona |

Brackets may break the metre; that is accepted. If a quote would need more than two brackets, choose another line. *(assumed)*

**Worked example.** *Iliada*, book 1, lines 5–6 of Dmochowski's count (`iliada-1`, scan 24):

| Form | Text |
|---|---|
| Stored: `text` | `Walaiące się trupy rycerfkie wśród pola.` / `Tak wielkiego Jowisza spełniała się wola,` |
| On the page image (read, not stored) | Walaiące się trupy rycerſkie wśród pola. / Tak wielkiego Jowisza spełniała się wola, |
| Shown: `shown.pl.text` | „Walające się trupy rycerskie wśród pola. / Tak wielkiego [Zeusa] spełniała się wola,” |

### 10.4 Recognition errors to expect

The recognised text of these scans is wrong in regular ways. A drafter copies the stored form for the quote check, then reads the page image and writes the shown form from it.

| Error | Example (stored ← printed) | Seen in |
|---|---|---|
| ſt and ſk read as *ft*, *fk* | mnóftwo ← mnóſtwo; rycerfkie ← rycerſkie | `iliada-1`, scan 24 |
| *é* read as *e* | niczem ← niczém; wydrążonej ← wydrążonéj | `iliada-1`, scan 28; `odyseja`, scan 57 |
| *ż* read as *z* or *ź* (the *Przemiany* print it in an old shape) | ze ← że; źe ← że | `przemiany-1`, scan 41; `iliada-1`, scan 24 |
| Nasal and other marks lost or swapped | sepom ← sępom; Maź ← Mąż | `iliada-1`, scans 24, 27 |
| *m* read as *rn* | o tern ← o tem | `odyseja`, scan 57 |
| Letters mistaken | icogoż ← kogoż; 0DYSSEJA ← ODYSSEJA | `iliada-1`, scan 24; `odyseja`, scan 57 |
| Ornamental first letter missing | uzo! ← Muzo! | `odyseja`, scan 56 |
| Page heads, sheet marks and line numbers mixed into the text | "4 ILIADA W. 22"; "Aa"; a stray "5" | all three volumes |

The stored form is copied with its errors, so the quote check always finds it. The page image is what a person checks the shown form against.

## 11. Citation style

**Pattern** (PRD, section 7): the work, the passage, the translation. English: "Hesiod, *Theogony* 453–506, trans. Evelyn-White". Polish: „Hezjod, *Teogonia* 453–506, przeł. Evelyn-White (ang.)”.

**The stored address and the printed citation are two things.**

- **Stored.** A citation in a content file holds `source`, `work` (when the source holds several works), `passage`, `volume` and `pages` (`CONTENT-FORMAT.md`, section 5). The passage is written once, the same for every language, in the canonical form of the source's address scheme ([`sources/PASSAGES.md`](../sources/PASSAGES.md); `node tools/sources/passages.ts schemes`). Where an address below opens with a work id (`theogony 453–506`), the id goes into `work` and the rest into `passage`. The content check looks the address up in the passage index: it fails when the address is not on the cited scan page, and warns when the form is not canonical.
- **Printed.** The site builds the line; nobody writes it by hand. Author, title and work come from `content/data/sources.yaml` in the language of the page; the passage is printed in words where the address alone would not be understood (below); the translator follows "trans." or „przeł.”, and then, in brackets, the language of the translation when it is not the language of the page. The title of a work is in italics; a part of a book that has a title of its own (a poem of the *Poetic Edda*) is plain. A passage that opens with a number follows the title after a space, any other after a comma.
- **Words for a passage.** A printed page is "p. 284", in Polish „s. 284”, and a range of pages "pp. 45–46", „s. 45–46”. The book, chapter or fable of a source that is cited by page has its word before it ("book 11, p. 284", „pieśń 11, s. 284”), and so has a headword ("s.v. Zeus", „hasło Zeus”). A translator's own line count is given in words ("book 1, lines 22–47", „ks. 1, w. 22–47”), so that it is not taken for the lines of the original. A named part of a volume (row 28) is printed under the heading it has in the book, in the language of the book. Every other address is in figures. The words are data of the address schemes (`sources/passages/schemes.json`), the same that `passages.ts resolve` prints. A word and its number are never parted at the end of a line.

Rules:

- **Numbers:** in an address printed in figures, Arabic and joined by full stops (book.line, book.chapter.section), whatever the edition prints. *(assumed)* A page that the book numbers in Roman numerals keeps them ("p. xvii").
- **Ranges:** en dash, no spaces; the end names only the levels that change: 453–506; 1.6.1–3; 3.9.2–10.1.
- **Several citations on one sentence:** in rank order, separated by semicolons.
- **On Polish pages** the author and the work have their Polish names; an English book without a Polish edition keeps its title.
- **The language of a translation.** "(ang.)" follows an English translator on a Polish page and "(Polish)" a Polish one on an English page, in notes and under quotes alike. The language is the field `language` of the source in `sources.yaml`, the same as in `docs/SOURCES.md`; the short words are interface texts (`notes.languages`). A source that names no translator (rows 28–34) gets no such word, and a source of group C has the mark of our own translation instead.
- **Our translation** (group C). The site adds "(our translation)", in Polish „(przekład własny)”, to the note of a statement that rests only on group C, and to a quote from group C. The review sheet marks every group C citation.
- **A quote we translated from a translation.** On a Polish page a quote from an English edition is shown in our own words. It is marked „cytat w przekładzie własnym” ("quote in our translation"), so that the mark does not contradict the translator named before it. The language and this mark share one pair of brackets: „Hezjod, *Teogonia* 453–506, przeł. Evelyn-White (ang.; cytat w przekładzie własnym)”.
- **Stored, not shown:** the source ID, the volume and the scan page, which the review sheet links to. Printed page numbers in the library's lists have errors; the scan page is the reliable address.
- While rule 8 of section 2 holds, rows 3, 5, 9, 12, 16, 22, 26 and 34 are cited only under Polish quotes.

The table gives the example address of each scheme and the line the site prints for it today; a test compares the last two columns with the code (`tests/unit/review-data.test.ts`). Every scheme is confirmed by sample citations checked against page images (`sources/PASSAGES.md` for the Polish printings, `sources/passages/checks/<source>.md` for the others), except row 35, which is provisional.

| # | ID | Stored address | Addressed by | An English page prints | A Polish page prints |
|---|---|---|---|---|---|
| 1 | `hesiod` | `theogony 453–506` | Work, line of the Greek | Hesiod, *Theogony* 453–506, trans. Evelyn-White | Hezjod, *Teogonia* 453–506, przeł. Evelyn-White (ang.) |
| 2 | `iliad` | `1.1–7` | Book, line of the Greek | Homer, *Iliad* 1.1–7, trans. Murray | Homer, *Iliada* 1.1–7, przeł. Murray (ang.) |
| 3 | `iliada` | `1.22–47` | Book, Dmochowski's own line | Homer, *Iliada*, book 1, lines 22–47, trans. Dmochowski (Polish) | Homer, *Iliada*, ks. 1, w. 22–47, przeł. Dmochowski |
| 4 | `odyssey` | `1.1–7` | Book, line of the Greek | Homer, *Odyssey* 1.1–7, trans. Murray | Homer, *Odyseja* 1.1–7, przeł. Murray (ang.) |
| 5 | `odyseja` | `11 p. 284` | Book („pieśń”), printed page | Homer, *Odyseja*, book 11, p. 284, trans. Siemieński (Polish) | Homer, *Odyseja*, pieśń 11, s. 284, przeł. Siemieński |
| 6 | `homeric-hymns` | `2.1–3` | Hymn, line | *Homeric Hymns* 2.1–3, trans. Evelyn-White | *Hymny homeryckie* 2.1–3, przeł. Evelyn-White (ang.) |
| 7 | `apollodorus` | `library 1.6.1–3` | Book, chapter, section | Apollodorus, *The Library* 1.6.1–3, trans. Frazer | Apollodoros, *Biblioteka* 1.6.1–3, przeł. Frazer (ang.) |
| 8 | `aeneid` | `1.1–7` | Book, line of the Latin | Virgil, *Aeneid* 1.1–7, trans. Fairclough | Wergiliusz, *Eneida* 1.1–7, przeł. Fairclough (ang.) |
| 9 | `eneida` | `1.90–94` | Book, the translator's own line | Virgil, *Eneida*, book 1, lines 90–94, trans. Dmochowski (Polish) | Wergiliusz, *Eneida*, ks. 1, w. 90–94, przeł. Dmochowski |
| 10 | `fasti` | `1.1–7` | Book, line of the Latin | Ovid, *Fasti* 1.1–7, trans. Frazer | Owidiusz, *Fasti* 1.1–7, przeł. Frazer (ang.) |
| 11 | `metamorphoses` | `1.1–7` | Book, line of the Latin | Ovid, *Metamorphoses* 1.1–7, trans. Miller | Owidiusz, *Metamorfozy* 1.1–7, przeł. Miller (ang.) |
| 12 | `przemiany` | `1.105–112` | Book, Kiciński's own line | Ovid, *Przemiany*, book 1, lines 105–112, trans. Kiciński (Polish) | Owidiusz, *Przemiany*, ks. 1, w. 105–112, przeł. Kiciński |
| 13 | `livy` | `history 1.4.2` | Book, chapter, section | Livy, *History of Rome* 1.4.2, trans. Foster | Liwiusz, *Dzieje Rzymu* 1.4.2, przeł. Foster (ang.) |
| 14 | `poetic-edda` | `voluspo 45–46` | Poem, stanza in Bellows's numbering | *Poetic Edda*, Voluspo 45–46, trans. Bellows | *Edda poetycka*, Voluspo 45–46, przeł. Bellows (ang.) |
| 15 | `prose-edda` | `gylfe 20–22` | Part, Anderson's paragraph | Snorri Sturluson, *Prose Edda*, The Fooling of Gylfe 20–22, trans. Anderson | Snorri Sturluson, *Edda prozaiczna*, The Fooling of Gylfe 20–22, przeł. Anderson (ang.) |
| 16 | `edda-lelewel` | `ed-1828 p. 45` | Edition, printed page | *Edda (1828)*, p. 45, trans. Brodziński (Polish) | *Edda (1828)*, s. 45, przeł. Brodziński |
| 17 | `saxo` | `2 p. 54` | Book, printed page | Saxo Grammaticus, *Danish History*, book 2, p. 54, trans. Elton | Saxo Gramatyk, *Gesta Danorum*, ks. 2, s. 54, przeł. Elton (ang.) |
| 18 | `heimskringla` | `ynglinga-saga 4` | Saga, chapter | Snorri Sturluson, *Heimskringla*, Ynglinga Saga 4, trans. Laing | Snorri Sturluson, *Heimskringla*, Saga o Ynglingach 4, przeł. Laing (ang.) |
| 19 | `book-of-the-dead` | `chapters 125 p. 360` | Part (`chapters`, `other-texts`), chapter, printed page | *The Book of the Dead*, ch. 125, p. 360, trans. Budge | *Księga Umarłych*, rozdz. 125, s. 360, przeł. Budge (ang.) |
| 20 | `book-of-the-dead-renouf` | `17 p. 35` | Chapter, printed page | *The Egyptian Book of the Dead*, ch. 17, p. 35, trans. Renouf | *Egipska Księga Umarłych*, rozdz. 17, s. 35, przeł. Renouf (ang.) |
| 21 | `legends-of-the-gods` | `p. 43` | Printed page | *Legends of the Gods*, p. 43, trans. Budge | *Legends of the Gods*, s. 43, przeł. Budge (ang.) |
| 22 | `egipt-starozytny` | `p. 8` | Printed page | *Egipt starożytny*, p. 8, trans. Śmieszek (Polish) | *Egipt starożytny*, s. 8, przeł. Śmieszek |
| 23 | `isis-and-osiris` | `12` | Chapter | Plutarch, *On Isis and Osiris* 12, trans. Mead | Plutarch, *O Izydzie i Ozyrysie* 12, przeł. Mead (ang.) |
| 24 | `golden-ass` | `11.5` | Book, chapter | Apuleius, *The Golden Ass* 11.5, trans. Adlington | Apulejusz, *Złoty osioł* 11.5, przeł. Adlington (ang.) |
| 25 | `herodotus` | `2.42` | Book, chapter | Herodotus, *History* 2.42, trans. Macaulay | Herodot, *Dzieje* 2.42, przeł. Macaulay (ang.) |
| 26 | `herodot` | `2.42` | Book, chapter | Herodotus, *Dzieje* 2.42, trans. Bronikowski (Polish) | Herodot, *Dzieje* 2.42, przeł. Bronikowski |
| 27 | `diodorus` | `1 p. 20` | Book, printed page | Diodorus, *Historical Library*, book 1, p. 20, trans. Booth | Diodor, *Biblioteka historyczna*, ks. 1, s. 20, przeł. Booth (ang.) |
| 28 | `edition-notes` | `iliada-3 p. 159` | Volume, printed page | *Iliada (Dmochowski), vol. 3*, p. 159 | *Iliada (Dmochowski), t. 3*, s. 159 |
| 29 | `smith` | `Zeus` | Headword | Smith, *Dictionary of Greek and Roman Biography and Mythology*, s.v. Zeus | Smith, *Dictionary of Greek and Roman Biography and Mythology*, hasło Zeus |
| 30 | `bulfinch` | `3 p. 40` | Chapter, printed page | Bulfinch, *The Age of Fable*, ch. 3, p. 40 | Bulfinch, *The Age of Fable*, rozdz. 3, s. 40 |
| 31 | `gods-of-the-egyptians` | `vol-2 p. 114` | Volume, printed page | Budge, *The Gods of the Egyptians, vol. 2*, p. 114 | Budge, *The Gods of the Egyptians, t. 2*, s. 114 |
| 32 | `breasted` | `p. 30` | Printed page | Breasted, *Development of Religion and Thought in Ancient Egypt*, p. 30 | Breasted, *Development of Religion and Thought in Ancient Egypt*, s. 30 |
| 33 | `mueller` | `p. 92` | Printed page | Müller, *Egyptian Mythology*, p. 92 | Müller, *Egyptian Mythology*, s. 92 |
| 34 | `swiecicki` | `p. 300` | Printed page | Święcicki, *Historya literatury babilońsko-assyryjskiej i egipskiej*, p. 300 | Święcicki, *Historia literatury babilońsko-asyryjskiej i egipskiej*, s. 300 |
| 35 | `originals` | `przemiany 1.76–88` | As the translated work (provisional) | *Przemiany* 1.76–88 (our translation) | *Przemiany* 1.76–88 (przekład własny) |
| 36 | `hyginus` | `fabulae 139 p. 17` | Fable, printed page | Hyginus, *Fabulae*, fab. 139, p. 17 (our translation) | Hyginus, *Fabulae*, fab. 139, s. 17 (przekład własny) |
| 37 | `juengere-edda` | `gylfaginning 26` | Part, chapter | Snorri Sturluson, *Die jüngere Edda*, Gylfis Betörung 26 (our translation) | Snorri Sturluson, *Die jüngere Edda*, Gylfis Betörung 26 (przekład własny) |

Other addresses of the same schemes: `works-and-days 42–58` (row 1); `epitome 2.3` (row 7); `preface 6` (row 13); the prose pieces by printed page, `drap-niflunga p. 448` (row 14) and `poetical-diction p. 175` (row 15); `ed-1807` (row 16); a named part of a volume, `iliada-1 preface` (row 28); `genealogies p. 11` (row 36); `skaldskaparmal 41` (row 37). In row 18 only the Ynglinga Saga has an address. Smith's volume and page are stored, not shown.

**Where the print is not yet what this guide proposes.** `sources.yaml` holds one author and one title for a source, so the author of an original text and Smith's contributors are not printed (points 18 and 20 of section 17). Until these are built, the table above is what a reader sees.

**Translators by part.** Three sources have more than one translator:

- **Eneida (row 9).** Books 10–12 are W. Jakubowski's (`SOURCES.md`), and a citation of them names him.
- **Lelewel's *Edda* of 1828 (row 16).** Poems V ("För Skirnis") and VI ("Thryms quida"), printed pages 33–45, are verse translations by Kazimierz Brodziński, as their headings say (`checks/edda-lelewel.md`). A citation of these pages names him (the owner, section 17, point 27). Lelewel's own poem VII begins at the foot of page 45: quote it from page 46 on.
- **The German *Edda* (row 37).** The title page names Neckel and Niedner. A note on printed page 357 divides the work: the prose is Neckel's; the skaldic stanzas of parts 2 and 3 are mostly Niedner's; the stanzas that also stand in the volumes Thule 1 and 2, the stanza on page 49, stanzas 13–16, 58, 59 and 73–75 of part 2 and stanzas 100–102 of part 3 are Felix Genzmer's (`checks/juengere-edda.md`). His stanzas are excluded (the owner, section 17, point 26): the checks refuse a quote from any place listed in `sources/passages/excluded/juengere-edda.json`. A sentence that retells such a stanza without quoting it is for the Checker to find.

The translators of parts are in `sources.yaml` (`otherTranslators`); a citation that crosses a boundary names both.

## 12. Names and spellings of the gods

Everything in these tables was proposed by Claude. A doubtful form is settled by the recommended option (section 17).

- **Page key:** `<pantheon>/<id>` (`CONTENT-FORMAT.md`, section 2), so the two Apollos are `greek/apollo` and `roman/apollo`. The tables give the id; the heading gives the pantheon.
- **Main names** are the only forms used in running text. Polish names are declined; the genitive is given as a guide.
- **Original form:** Greek in Greek script, Latin, Old Norse in normalised spelling, or for an Egyptian god the reading of the hieroglyphs that Budge prints. A source ID after it means that a plain search found the form in the stored Greek or Latin pages of that source, accents and breathings ignored. No name map covers those pages.
- **Other spellings** are shown on the page and fed to the search. A source ID after a form means that the name map of that source records it, or a case form of it, for this god: found in the stored text and read in context (`sources/names/<source>.json`). "notes" means only in the editor's notes, introduction or index. A form without an ID, in any column, is **not yet verified in a listed source**.
- A Roman name in a Greek row is there because a listed book prints it for the Greek god. It is never used in the page's text.

### Greek

| ID | English | Polish (genitive) | Original (grc) | Other spellings |
|---|---|---|---|---|
| `zeus` | Zeus | Zeus (Zeusa) | Ζεύς (`apollodorus`, `iliad`) | Jupiter, Jove (`bulfinch`); Jowisz (`iliada`); Zews (`odyseja`) |
| `hera` | Hera | Hera (Hery) | Ἥρα (`apollodorus`) | Juno (`iliada`, `bulfinch`); Junona (`iliada`); Here (`odyssey`) |
| `poseidon` | Poseidon | Posejdon (Posejdona) | Ποσειδῶν (`apollodorus`) | Neptune (`bulfinch`; `apollodorus` notes); Neptun (`iliada`); Pozejdon (`odyseja`) |
| `demeter` | Demeter | Demeter (Demeter) | Δημήτηρ (`apollodorus`) | Ceres (`iliada`, `bulfinch`); Cerera (`iliada`); Deo (`homeric-hymns`) |
| `athena` | Athena | Atena (Ateny) | Ἀθηνᾶ (`apollodorus`); Ἀθήνη (`iliad`, `odyssey`) | Athene (`hesiod`, `iliad`, `odyssey`, `homeric-hymns`, `smith`); Pallas (`iliada`, `odyseja`); Minerva (`bulfinch`); Minerwa (`iliada`); Pallada (`iliada`, `odyseja`); Atene (`odyseja`) |
| `apollo` | Apollo | Apollo (Apollina) | Ἀπόλλων (`apollodorus`) | Phoebus (`hesiod`, `iliad`, `homeric-hymns`); Feb (`iliada`, `odyseja`); Apollon (`odyseja`) |
| `artemis` | Artemis | Artemida (Artemidy) | Ἄρτεμις (`apollodorus`) | Diana (`bulfinch`); Dyana (`iliada`); Artemis (as a Polish form: `odyseja`) |
| `ares` | Ares | Ares (Aresa) | Ἄρης (`iliad`) | Mars (`iliada`, `bulfinch`) |
| `aphrodite` | Aphrodite | Afrodyta (Afrodyty) | Ἀφροδίτη (`apollodorus`) | Venus (`bulfinch`); Wenus, Wenera (`iliada`); Cytherea (a byname: `hesiod`, `homeric-hymns`, `odyssey`) |
| `hephaestus` | Hephaestus | Hefajstos (Hefajstosa) | Ἥφαιστος (`iliad`) | Vulcan (`bulfinch`); Wulkan (`iliada`); Hefajst (`odyseja`); Hephaistos |
| `hermes` | Hermes | Hermes (Hermesa) | Ἑρμῆς (`apollodorus`) | Mercury (`bulfinch`); Merkury, Merkuryusz (`iliada`); Hermejas (`odyseja`) |
| `dionysus` | Dionysus | Dionizos (Dionizosa) | Διόνυσος (`apollodorus`) | Bacchus (`bulfinch`, `smith`); Bachus (`iliada`); Dyonizos (`odyseja`); Dionysos |
| `hades` | Hades | Hades (Hadesa) | ᾍδης | Pluto (`apollodorus`, `bulfinch`, `metamorphoses`); Aidoneus (`hesiod`, `iliad`, `homeric-hymns`); Pluton (`iliada`, `odyseja`) |
| `hestia` | Hestia | Hestia (Hestii) | Ἑστία (`apollodorus`) | Vesta (`bulfinch`; `hesiod` notes) |
| `cronos` | Cronos | Kronos (Kronosa) | Κρόνος (`apollodorus`) | Cronus (`apollodorus`, `smith`); Kronos (`smith`); Saturn (`bulfinch`, `iliada`; `odyseja` glossary) |
| `muses` | Muses | Muzy (Muz) | Μοῦσαι (`iliad`) | Musae, Pierides (`smith`); Camenae (`bulfinch`, `smith`) |
| `gaia` | Gaia | Gaja (Gai) | Γαῖα | Gaea (`odyssey`, `smith`); Ge (`smith`); Earth (`hesiod`, `iliad`, `homeric-hymns`, `apollodorus`); Gea (`odyseja`, `przemiany` notes); Ziemia (`przemiany`) |  (original not checked on a Greek page)
| `leto` | Leto | Leto (Leto) | Λητώ (`iliad`) | Latona (`apollodorus`, `bulfinch`, `iliada`, `metamorphoses`, `smith`) |
| `persephone` | Persephone | Persefona (Persefony) | Περσεφόνη (`apollodorus`) | Proserpina (`metamorphoses`, `smith`); Proserpine (`bulfinch`); Kore (`apollodorus` notes); Core, Cora, Persephoneia (`smith`); Prozerpina (`iliada`, `przemiany`) |
| `helios` | Helios | Helios (Heliosa) | Ἥλιος (`apollodorus`) | Helius (`hesiod`, `odyssey`); Hyperion (`iliad`, `odyssey`); Hyperionides (`smith`); Sol (`hyginus`, `smith`); Słońce (`iliada`, `przemiany`) |
| `hecate` | Hecate | Hekate (Hekate, acc. Hekatę) | Ἑκάτη (`apollodorus`) | Perseis, Brimo (`smith`) |
| `fates` | Fates | Mojry (Mojr) | Μοῖραι (`apollodorus`) | Moerae (`hesiod`, `smith`); Moirae (`smith`); Destinies (`hesiod`, `bulfinch`); Parcae (`hyginus`, `smith`); Parki (`iliada`, `przemiany`) |
| `titans` | Titans | Tytani (Tytanów) | Τιτᾶνες (`apollodorus`) | Titanides (`apollodorus`, `smith`); Titanes (`hyginus`); Tytany (`iliada`) |
| `furies` | Furies | Erynie (Erynii) | Ἐρινύες (`apollodorus`, `iliad`) | Erinyes (`hesiod`, `iliad`, `odyssey`); Erinnyes (`smith`, `bulfinch`); Eumenides (`apollodorus`, `metamorphoses`, `smith`, `bulfinch`); Furiae, Dirae (`smith`); Jędze (`iliada`); Erynny (`odyseja`, `przemiany`) |
| `pan` | Pan | Pan (Pana) | Πάν (`apollodorus`) | Lycaeus (`smith`) |
| `eos` | Eos | Eos (Eos) | Ἠώς | Dawn (`hesiod`, `iliad`, `odyssey`, `apollodorus`); Aurora (`metamorphoses`, `bulfinch`, `smith`); Erigeneia (`hesiod`); Pallantias, Pallantis (`metamorphoses`); Jutrzenka (`iliada`); Zorza (`przemiany`) |
| `prometheus` | Prometheus | Prometeusz (Prometeusza) | Προμηθεύς | son of Iapetus (`hesiod`, `metamorphoses`); syn Japeta (`przemiany`) |
| `thetis` | Thetis | Tetyda (Tetydy) | Θέτις (`apollodorus`) | Tetys (`iliada`, `odyseja`, `przemiany`); Tetis (`odyseja`); Neptunine (a byname: `smith`) |

- Murray's *Iliad* and *Odyssey* print "Pallas" only in "Pallas Athene". In `hesiod`, "Pluto" is a daughter of Ocean, not Hades.
- Hestia is not named in the *Iliad*, the *Odyssey* or their Polish translations (`absent` in those name maps).

#### Greek and Roman people without a page, in Polish

Settled with the data review of 2026-12-26 (translator and language checker) by modern Polish usage; `content/data/people.yaml` holds every name. The genitive stands in brackets.

| English | Polish | Note |
|---|---|---|
| Tritonis, Diomede, Iphimedeia, Euryte, Hybris | Trytonis, Diomede, Ifimedeja, Euryte, Hybris | Not declined |
| Chione, Cleobule, Calyce, Pleione | Chione, Kleobule, Kalyke, Plejone | Not declined |
| Anticlia, Philyra, Alcmena, Metis | Antyklea (Antyklei), Filyra (Filyry), Alkmena (Alkmeny), Metyda (Metydy) | |
| Ocresia, Eileithyia | Okrezja (Okrezji), Ejlejtyja (Ejlejtyi) | |
| Otus, Ephialtes, Halirrhothius | Otos (Otosa), Efialtes (Efialtesa), Halirrotios (Halirrotiosa) | |
| Amyclas, Typhaon | Amyklas (Amyklasa), Tyfaon (Tyfaona) | |
| Majesty (Ovid) | bogini Majestatu | A description, which shows the link with *maj* |
| Cerealia, the Circus | Cerealia (Cerealiów), Cyrk | The Circus in Rome has a capital letter |

### Roman

| ID | English | Polish (genitive) | Original (la) | Other spellings |
|---|---|---|---|---|
| `jupiter` | Jupiter | Jowisz (Jowisza) | Iuppiter (`aeneid`, `fasti`) | Jove (`aeneid`, `fasti`, `metamorphoses`, `bulfinch`); Juppiter (`smith`); Jupiter (as a Polish form: `przemiany` notes) |
| `juno` | Juno | Junona (Junony) | Iuno (`aeneid`, `fasti`) | Juno (as a Polish form: `eneida`, `przemiany`) |
| `neptune` | Neptune | Neptun (Neptuna) | Neptunus (`aeneid`, `metamorphoses`) | – |
| `ceres` | Ceres | Ceres (Cerery) | Ceres (`aeneid`, `fasti`) | Cerera (`eneida`, `przemiany`) |
| `minerva` | Minerva | Minerwa (Minerwy) | Minerva (`aeneid`, `fasti`) | Pallas (`fasti`, `przemiany`); Pallada (`eneida`, `przemiany`) |
| `apollo` | Apollo | Apollo (Apollina) | Apollo (`aeneid`) | Phoebus (`aeneid`, `metamorphoses`, `bulfinch`); Feb (`eneida`, `przemiany`) |
| `diana` | Diana | Diana (Diany) | Diana (`aeneid`, `fasti`) | Dyana (`eneida`); Dijana (`przemiany`) |
| `mars` | Mars | Mars (Marsa) | Mars (`fasti`, `livy`) | Mavors (`fasti`) |
| `venus` | Venus | Wenus (Wenus) | Venus (`aeneid`, `fasti`) | Cytherea (a byname: `aeneid`, `fasti`, `metamorphoses`); Wenera (`eneida`, `przemiany`) |
| `vulcan` | Vulcan | Wulkan (Wulkana) | Volcanus (`aeneid`, `fasti`) | Vulcanus (`smith`); Mulciber (`fasti`) |
| `mercury` | Mercury | Merkury (Merkurego) | Mercurius (`aeneid`, `fasti`) | Merkuryusz (`eneida`) |
| `vesta` | Vesta | Westa (Westy) | Vesta (`aeneid`, `fasti`) | – |
| `janus` | Janus | Janus (Janusa) | Ianus (`aeneid`, `fasti`) | – |
| `saturn` | Saturn | Saturn (Saturna) | Saturnus (`aeneid`, `fasti`) | – |
| `flora` | Flora | Flora (Flory) | Flora (`fasti`) | Chloris (`fasti`, `smith`) |
| `faunus` | Faunus | Faun (Fauna) | Faunus (`aeneid`, `fasti`) | Fatuus, Fatuellus (`smith`); Faunus as a Polish form (`eneida`, `przemiany`) |
| `carmentis` | Carmentis | Karmenta (Karmenty) | Carmentis (`aeneid`, `fasti`) | Carmenta (`livy`, `hyginus`, `smith`); Karmenta (as a Polish form: `eneida`, `przemiany` notes) |
| `anna-perenna` | Anna Perenna | Anna Perenna (Anny Perenny) | Anna Perenna (`fasti`) | Anna, Perenna (`fasti`, `smith`) |
| `liber` | Liber | Liber (Libera) | Liber (`aeneid`, `fasti`) | Bacchus (`aeneid`, `fasti`, `metamorphoses`); Liber pater (`smith`); Lyaeus (`aeneid`, `fasti`, `metamorphoses`); Lenaeus (`metamorphoses`) |
| `lares-and-penates` | Lares and Penates | Lary i Penaty (Larów i Penatów) | Lares et Penates | Lar (`aeneid`, `fasti`, `smith`); Lars (`bulfinch`); household gods (`aeneid`, `fasti`, `livy`, `metamorphoses`, `bulfinch`) |
| `quirinus` | Quirinus | Kwirynus (Kwirynusa) | Quirinus (`aeneid`) | Romulus (his name as a man: `fasti`, `metamorphoses`) |
| `cybele` | Cybele | Kybele (Kybele) | Cybele (`fasti`) | Cybebe, Magna Mater (`aeneid` notes, `smith`); Berecyntia, Dindymene (`smith`); Cybele (as a Polish form: `eneida`); Cybela (`przemiany`) |
| `aesculapius` | Aesculapius | Eskulap (Eskulapa) | Aesculapius (`hyginus`) | Asclepius (`hyginus`, `smith`); Coronides (`metamorphoses` notes); Phoebigena (`aeneid`); Asklepjos (`przemiany`) |
| `fortuna` | Fortuna | Fortuna (Fortuny) | Fortuna (`fasti`) | Fortune (`aeneid`, `fasti`, `metamorphoses`, `livy`); Fors Fortuna (`fasti`) |

- "Pallas" in the *Aeneid*, the *Eneida* and the *Metamorphoses* is also a man of that name, and the form is flagged `ambiguous` there. "Mavors" and "Mulciber" are recorded as bynames in `aeneid` and `metamorphoses`.
- Not named (`absent` in the name maps): Ceres, Minerva, Mercury and Saturn in Livy, book 1; Janus in Hyginus.

### Norse

Old Norse forms are in normalised spelling and are not yet verified in a listed source: no edition of the Old Norse text has been chosen for row 35. Lelewel's forms are not recorded, because his scans have no recognised text and no name map.

| ID | English | Polish (genitive) | Original (non) | Other spellings |
|---|---|---|---|---|
| `odin` | Odin | Odyn (Odyna) | Óðinn | Othin (`poetic-edda`); Woden (`bulfinch`; `saxo` notes, `heimskringla` notes); Wodan (`juengere-edda`; `prose-edda` notes); Odhin |
| `thor` | Thor | Thor (Thora) | Þórr | Tor |
| `frigg` | Frigg | Frigg (Frigg) | Frigg | Frigga (`saxo`, `bulfinch`; `heimskringla` notes) |
| `freyja` | Freyja | Freja (Frei) | Freyja | Freya (`heimskringla`, `bulfinch`; `saxo` notes); Frejja |
| `freyr` | Freyr | Frejr (Frejra) | Freyr | Frey (`prose-edda`, `saxo`, `heimskringla`, `bulfinch`, `juengere-edda`) |
| `loki` | Loki | Loki (Lokiego) | Loki | Loke (`prose-edda`, `heimskringla`; `saxo` notes) |
| `baldr` | Baldr | Baldur (Baldura) | Baldr | Balder (`prose-edda`, `saxo`, `juengere-edda`); Baldur (`bulfinch`); Baldor (`heimskringla`) |
| `tyr` | Tyr | Tyr (Tyra) | Týr | Tew (`saxo` notes) |
| `heimdall` | Heimdall | Heimdall (Heimdalla) | Heimdallr | Heimdal (`prose-edda`, `heimskringla`; `saxo` notes, `bulfinch` notes) |
| `njord` | Njord | Njord (Njorda) | Njǫrðr | Njorth (`poetic-edda`); Niord (`heimskringla`; `saxo` notes); Njörd (`juengere-edda`) |
| `idun` | Idun | Idun (Idun) | Iðunn | Ithun (`poetic-edda`); Iduna (`bulfinch`); Idunn |
| `bragi` | Bragi | Bragi (Bragiego) | Bragi | Brage (`prose-edda`); Braga (`heimskringla`) |
| `hel` | Hel | Hel (Hel) | Hel | Hela (`bulfinch`; `saxo` notes); Hael, Haele (`heimskringla`) |
| `skadi` | Skadi | Skadi (Skadi) | Skaði | Skathi (`poetic-edda`); Skade (`prose-edda`); Skada (`heimskringla`); Scathe (`saxo` notes) |
| `vidar` | Vidar | Widar (Widara) | Víðarr | Vithar (`poetic-edda`); Widar (`juengere-edda`) |
| `hod` | Hod | Hod (Hoda) | Hǫðr | Hoth (`poetic-edda`); Hoder (`prose-edda`); Hother (`saxo`); Hodur (`bulfinch`) |
| `norns` | Norns | Norny (Norn) | Nornir | Fates (`saxo`; `poetic-edda` notes) |
| `aegir-and-ran` | Aegir and Ran | Aegir i Ran (Aegira i Ran) | Ægir ok Rán | Æger (`prose-edda`); Hler (`prose-edda`; `poetic-edda` notes); Gymir (`poetic-edda`, `juengere-edda`); Ron (`poetic-edda`) |
| `valkyries` | Valkyries | Walkirie (Walkirii; lower case in a sentence) | Valkyrjur | Valkyrior (`bulfinch`); Walkyries (`saxo` notes); Wish-Maidens (`poetic-edda` notes) |
| `honir` | Honir | Honir (Honira) | Hœnir | Hönir (`poetic-edda`); Honer (`prose-edda`); Hoener (`prose-edda` notes); Hæner (`heimskringla`) |
| `vanir` | Vanir | Wanowie (Wanów) | Vanir | Wanes (`poetic-edda`; `saxo` notes); vans (`prose-edda`); Vanaland people (`heimskringla`) |
| `ull` | Ull | Ull (Ulla) | Ullr | Uller (`prose-edda`) |
| `asynjur` | Asynjur | Asynie (Asyń) | Ásynjur | Asynjes (`prose-edda`); Asinnen (`juengere-edda`) |
| `gefjon` | Gefjon | Gefjon (Gefjon) | Gefjun (normalised) | Gefjun (`poetic-edda`, `prose-edda`); Gefion (`heimskringla`) |

- Each English main form is recorded in the name map of at least one listed English edition, except Skadi: Bellows prints Skathi and Anderson Skade, and only the German edition prints Skadi.
- "Brage" in the *Heimskringla* is the skald Brage the Old, not the god. In the stored text of the German *Edda* "Frigg" is misread throughout ("Srigg").
- Not named (`absent`): Idun and Bragi in Saxo; Njord and Skadi in Bulfinch; Idun in the *Heimskringla*.

#### Other Norse names and terms in Polish

Settled with the pages of Odin and Baldr (translator and language checker, 2026-12-24) by modern Polish usage; no listed book gives them. The genitive stands in brackets.

| English | Polish | Note |
|---|---|---|
| Vili, Ve | Wili (Wilego), We | We is not declined |
| Vali, Vidar | Wali (Walego), Widar (Widara) | "Wali", "Wili" and "We" are also Polish words: never at the start of a sentence |
| Bur, Ymir, Mimir, Fenrir | Bur (Bura), Ymir (Ymira), Mimir (Mimira), Fenrir (Fenrira) | |
| Vafthrudnir, Gagnrad, Suttung, Ask | Wafthrudnir (Wafthrudnira), Gagnrad, Suttung (Suttunga), Ask (Aska) | |
| Hod, Hermod | Hod (Hoda), Hermod (Hermoda) | Without marks |
| Sindri, Ivaldi, Geri, Freki, Svadilfari | Sindri (Sindriego), Iwaldi (Iwaldiego), Geri (Geriego), Freki (Frekiego), Swadilfari (Swadilfariego) | Like Loki |
| Hugin, Munin | Hugin (Hugina), Munin (Munina) | |
| Jord, Rind, Gunnlod, Thok | the same | Women's names that end in a consonant are not declined |
| Bestla, Embla, Angrboda, Rinda | Bestla (Bestli), Embla (Embli), Angrboda (Angrbody), Rinda (Rindy) | |
| Sleipnir, Draupnir | Sleipnir (Sleipnira), Draupnir (Draupnira) | |
| Gungnir, Yggdrasil | the same | Not declined beside „włócznia”, „jesion” |
| Asgard, Midgard, Valhalla | Asgard (Asgardu), Midgard (Midgardu), Walhalla (Walhalli) | |
| Hlidskjalf, Ragnarok | the same | „w czasie Ragnarok”, „aż do Ragnarok” |
| Valkyries, runes | walkirie, runy | Lower case |
| hall; high seat; stronghold | dwór; wysoki tron; warownia | |
| poem of the *Edda*; wise-woman | pieśń; wieszczka | |
| dwarf; giant, giantess | karzeł; olbrzym, olbrzymka | |
| mead; mead of poetry; draught | miód pitny, then miód; miód poezji; haust | |
| editor of a printing | edytor | Not „wydawca”, which is a publisher |
| Aesir, Vanir | Asowie (Asów), Wanowie (Wanów) | Not „Azowie”: Lelewel prints „Asów”, and „Asgard” has the same s |
| Brisings; Brisingamen | Brisingowie (Brisingów); Brisingamen | Brisingamen is not declined |
| Mjolnir, Skidbladnir | Mjolnir (Mjolnira), Skidbladnir (Skidbladnira) | Accusative like the nominative, as with Draupnir |
| Midgard serpent | wąż Midgardu (węża Midgardu) | Lower case |
| Forseti, Nanna | Forseti (Forsetiego), Nanna (Nanny) | |
| Hyrrokkin, Hringhorni, Breidablik, Boe | the same | Not declined: "olbrzymka Hyrrokkin", "statek Hringhorni" |
| Hother, Gewar | Hother (Hothera), Gewar (Gewara) | |
| Sigtun | Sigtuna (Sigtuny) | "w Sigtunie" |
| Hel, goddess and realm | Hel | "u Hel", "od Hel", "do Hel"; "kraina Hel" where the place must be clear |
| hall of Hel | dwór | "we dworze" |
| Skirnir, Gymir | Skirnir (Skirnira), Gymir (Gymira) | |
| Beli, Gullinbursti | Beli (Beliego), Gullinbursti (Gullinburstiego) | Like Loki |
| Surt, Brokk, Hadding, Fiolner | Surt (Surta), Brokk (Brokka), Hadding (Haddinga), Fiolner (Fiolnera) | |
| Ottar, Angantyr, Thrym, Harbard | Ottar (Ottara), Angantyr (Angantyra), Thrym (Thryma), Harbard (Harbarda) | |
| Od | Od (Oda) | Also a Polish word: never at the start of a sentence |
| Hyndla | Hyndla (Hyndli) | |
| Gerd, Hnoss, Gerseme; Mardol, Horn, Gefn, Syr | the same | Women's names, not declined |
| Jotunheim, Alfheim, Folkvang | Jotunheim (Jotunheimu), Alfheim (Alfheimu), Folkwang (Folkwangu) | „w Jotunheimie” |
| Muspelheim, Svartalfaheim | Muspelheim (Muspelheimu), Swartalfaheim (Swartalfaheimu) | Like Jotunheim |
| Nidavellir | Nidawellir | Not declined |
| light elves, dark elves | jasne elfy, ciemne elfy | |
| Uppsala | Uppsala (Uppsali) | „w Uppsali” |
| Noatun, Barri, Sessrumnir | the same | Not declined: „w Noatun”, „w lesie Barri” |
| Yule; Fröblod | Jul; Fröblod | Not declined |
| tooth-gift; magic staff | dar za ząb; magiczna laska | |
| good seasons; women of rank | urodzajne lata; kobiety wysokiego stanu | |
| Magni, Modi, Meili, Thjalfi | Magni (Magniego), Modi (Modiego), Meili (Meiliego), Thjalfi (Thjalfiego) | Like Loki |
| Utgard-Loki | Utgard-Loki (Utgard-Lokiego) | Only the second part is declined |
| Aegir, Hymir, Skrymir, Hrungnir | Aegir (Aegira), Hymir (Hymira), Skrymir (Skrymira), Hrungnir (Hrungnira) | |
| Geirrod, Agnar, Fjorgvin | Geirrod (Geirroda), Agnar (Agnara), Fjorgwin (Fjorgwina) | |
| Grimnir | Grimnir (Grimnira) | „pod imieniem Grimnir”, as with Gagnrad |
| Roskva, Jarnsaxa, Fulla | Roskwa (Roskwy), Jarnsaxa (Jarnsaxy), Fulla (Fulli) | |
| Sif, Thrud, Elli, Hlin, Gna | the same | Women's names, not declined |
| Fensalir | the same | Not declined |
| Longobards, Lombards; Gotland | Longobardowie (Longobardów), Lombardowie (Lombardów); Gotlandia (Gotlandii) | |
| feather dress; falcon guise | szata z piór; sokola szata | |
| goes through the air and over the sea | w powietrzu i po morzu | Freyr's boar, Gna's horse |
| Bifrost | Bifrost (Bifrostu) | Not declined beside „most” or „tęcza” |
| Gjallarhorn | the same | Not declined; „róg Gjallarhorn” |
| Niflheim | Niflheim (Niflheimu) | Like Jotunheim |
| Snorri Sturluson | Snorri Sturluson (Snorriego Sturlusona) | First name like Loki |
| mountain giants | górscy olbrzymi | |
| followers (of Surt) | drużyna | |
| Old Norse poems | pieśni staronordyjskie | |
| has power over victory in war | od (Tyra) zależy zwycięstwo w wojnie | The introduction and Tyr's page |
| Thjazi, Farbauti, Helblindi, Narfi | Thjazi (Thjaziego), Farbauti (Farbautiego), Helblindi (Helblindiego), Narfi (Narfiego) | Like Loki |
| Vali, Loki's son | Wali (Walego) | Like Odin's son; never at the start of a sentence |
| Kvasir, Honir | Kwasir (Kwasira), Honir (Honira) | |
| Byleist, Saeming | Byleist (Byleista), Saeming (Saeminga) | |
| Laufey, Sigyn | the same | Women's names, not declined |
| Vanaheim, Thrymheim | Wanaheim (Wanaheimu), Thrymheim (Thrymheimu) | „w Wanaheimie”, „w Thrymheimie” |
| lord of Noatun | pan na Noatun | Not „Pan Noatun” |
| ski-goddess | bogini nart | |
| Bragi Boddason | Bragi Boddason (Bragiego Boddasona) | The Norwegian poet |
| amends | zadośćuczynienie | |
| shoes for air and sea | buty, w których można biec w powietrzu i po morzu | |
| feast of Aegir | uczta Aegira, boga morza | |
| Garm, Sigurd, Eystein, Thiodolf | Garm (Garma), Sigurd (Sigurda), Eystein (Eysteina), Thiodolf (Thiodolfa) | |
| Sigrdrifa | Sigrdrifa (Sigrdrify) | |
| Gulltopp | Gulltopp (Gulltoppa) | „na koniu Gulltoppie” |
| Rig, Karl, Jarl, Thraell | Rig (Riga), Karl (Karla), Jarl (Jarla), Thraell (Thraella) | „ae” for „æ” |
| Dyggve, Gylfi | Dyggwe (Dyggwego), Gylfi (Gylfiego) | |
| Alvaldi, Buri, Yngvi | Alwaldi (Alwaldiego), Buri (Buriego), Yngwi (Yngwiego) | Like Loki |
| Bolthorn, Annar | Bolthorn (Bolthorna), Annar (Annara) | |
| Grid, Haustlong | Grid, Haustlong | Not declined |
| Proserpine | Prozerpina (Prozerpiny) | |
| Gleipnir | the same | Not declined: „pęta Gleipnir” |
| Gnipa cave | jaskinia Gnipa | The name is not declined |
| Himinbjorg, Himinberg, Eljudnir, Niflhel, Gjoll | the same | Not declined |
| Vigrid | Wigrid | Not declined: „równina Wigrid” |
| Modgud, Gullintanni, Ganglati, Ganglot, Heimdall's nine mothers | the same | Nominative only |
| Starvation, Hel's knife | Głód (Głodu) | |
| underworld | świat podziemny | |
| falcon dress | sokola szata | As „falcon guise” |

The rule behind it: *v* becomes *w*, and Old Norse marks are left out. A name that is not declined does not stand right before another name, or before a verb that could seem to belong to it.

### Egyptian

The hieroglyphs do not write the vowels, so every reading of them is a convention. The original form is the one that Budge prints in *The Gods of the Egyptians* (row 31) at the head of the god's chapter or section, read on the page images; its tag is `egy-Latn`. The introduction to Egyptian mythology says what these forms are. The other spellings are those of the listed books, marks over letters included where the page image shows them.

| ID | English | Polish (genitive) | Original (egy-Latn) | Other spellings |
|---|---|---|---|---|
| `ra` | Ra | Ra (Ra) | Rā | Re (`breasted`, `mueller`, `egipt-starozytny`); Re-Harakhte (`breasted`); Rā-Harmachis (`legends-of-the-gods`) |
| `osiris` | Osiris | Ozyrys (Ozyrysa) | Ȧs-Ȧr | Asar (`isis-and-osiris` notes); Un-nefer (`book-of-the-dead`); Oziris (`egipt-starozytny`); Osiris (as a Polish form: `egipt-starozytny`) |
| `isis` | Isis | Izyda (Izydy) | Ȧst | Eset, Aset (`mueller`); Izys (`swiecicki`) |
| `horus` | Horus | Horus (Horusa) | Ḥeru | Hor (`breasted`, `mueller`, `swiecicki`); Orus (`diodorus`); Oros (`herodotus`, `herodot`) |
| `set` | Set | Set (Seta) | Set | Seth (`mueller`, `isis-and-osiris`); Suti (`book-of-the-dead`); Sutech (`egipt-starozytny`); Typhon (`isis-and-osiris`, `diodorus`) |
| `nephthys` | Nephthys | Neftyda (Neftydy) | Nebt-ḥet | Nebt-ḥôt (`mueller`); Neftys (`swiecicki`) |
| `anubis` | Anubis | Anubis (Anubisa) | Ȧnpu | Anupu (`mueller`) |
| `thoth` | Thoth | Thot (Thota) | Teḥuti | Thout (`mueller`); Thoth (as a Polish form: `swiecicki`) |
| `hathor` | Hathor | Hathor (Hathor) | Ḥet-Ḥert | Hat-hor (`mueller`); Hator (`swiecicki`) |
| `ptah` | Ptah | Ptah (Ptaha) | Ptaḥ | – |
| `amun` | Amun | Amon (Amona) | Ȧmen | Amen (`book-of-the-dead`, `legends-of-the-gods`); Amon (`breasted`, `mueller`); Ammon (`herodotus`, `diodorus`); Ammun (`herodot`) |
| `sekhmet` | Sekhmet | Sachmet (Sachmet) | Sekhet | Sechit (`book-of-the-dead-renouf`); Sokhmet (`mueller`); Sekhet (as a Polish form: `swiecicki`) |
| `bastet` | Bastet | Bastet (Bastet) | Bast | Ubastet (`mueller`); Bastat (`swiecicki`); Bubastis (`herodotus`, `herodot`) |
| `maat` | Maat | Maat (Maat) | Maāt | Mat (`breasted`) |
| `nut` | Nut | Nut (Nut) | Nut (Gods of the Egyptians 2, p. 100) | Newet (`mueller` preface) |
| `shu` | Shu | Szu (Szu) | Shu | Shou (`mueller` notes) |
| `geb` | Geb | Geb (Geba) | Seb | Keb (`legends-of-the-gods`); Qeb (`mueller`); Gebeb (`mueller` notes); Seb (as a Polish form: `swiecicki`) |
| `atum` | Atum | Atum (Atuma) | Tem | Temu (`legends-of-the-gods`, `book-of-the-dead`); Tem (`book-of-the-dead`); Tmu (`book-of-the-dead-renouf`); Atumu (`mueller`); Ȧtem (`gods-of-the-egyptians`) |
| `two-ladies` | Two Ladies | Dwie Panie (Dwóch Pań) | Uatchti | Two Uraei-goddesses (`legends-of-the-gods` notes); Uatcheti goddesses (`gods-of-the-egyptians`) |
| `khnum` | Khnum | Chnum (Chnuma) | Khnemu | Khnemu (`book-of-the-dead`, `legends-of-the-gods`, `gods-of-the-egyptians`); Chnemu, Chnum (`book-of-the-dead-renouf`); Khnumu (`mueller`) |
| `khonsu` | Khonsu | Chonsu (Chonsu) | Khensu | Khensu (`book-of-the-dead`, `legends-of-the-gods`, `gods-of-the-egyptians`); Chonsu (`book-of-the-dead-renouf` notes); Khons (`mueller`) |
| `sobek` | Sobek | Sobek (Sobka) | Sebek | Sebek (`book-of-the-dead`); Sebak (`book-of-the-dead-renouf`); Sobk, Suchos (`mueller`); Souchos (`gods-of-the-egyptians`); Subk (`swiecicki`) |
| `neith` | Neith | Neit (Neit) | Net | Net, Nit (`gods-of-the-egyptians`); Neit (`breasted`; as a Polish form: `swiecicki`) |
| `min` | Min | Min (Mina) | Menu | Amsu (`book-of-the-dead`, `gods-of-the-egyptians`); Amsi (`book-of-the-dead-renouf`); Khem (`gods-of-the-egyptians`); Menu (`legends-of-the-gods`) |

- Greek and Roman names that the Greek and Latin writers use for these gods (Dionysus for Osiris, Demeter for Isis, Apollo for Horus, Hermes for Thoth, Hephaestus or Vulcan for Ptah) are not other spellings. The page tells the equation as a cited fact and links to the god (PRD, section 7).
- "Osiris" before a person's name in the *Book of the Dead* is the dead person. "Sekhet" there also opens the names of fields. "Bubastis" in Herodotus is the goddess and her city.
- Polish forms: Izyda, Neftyda and Ozyrys are printed in `swiecicki`, Sachmet, Thot, Ptah, Amon and Hathor in `egipt-starozytny`; Bastet and Maat follow modern usage.

## 13. Polish pages

- **Translated, not rewritten.** The Polish page is made from the approved English page, sentence by sentence: one Polish sentence for each English sentence, in the same order, with the same claims and the same citations. Nothing is added, dropped, merged or split. Only the quotes differ (section 9). In the file the Polish text stands beside the English under the same id, and a file holds every text of a language or none of them.
- **If the English seems wrong,** do not repair it in Polish. Flag it; the English page goes back to the Drafter and the Checker.
- **Names:** the Polish main forms of section 12, declined by Polish grammar. A name that cannot be declined gets a helping noun where the case would be unclear („bogini Hel”, „bogini Frigg”).
- **Register:** modern standard Polish, neutral and calm, the same tenses as the English. Do not imitate the old translations. No diminutives. No church words for pagan worship: write „świątynia”, „obrzęd”, „kapłan” (Dmochowski prints „kościoły” for temples: `iliada-1`, scan 25; that stays in his quote and out of our text).
- **Sensitive wording** stays at the English level: not softer, not harsher (section 6).
- **Typography:** „…” for quotes and »…« inside them; an en dash with spaces for an aside – like this – and without spaces in ranges (453–506); no space before a punctuation mark; abbreviations „przeł.”, „ks.”, „w.”, „s.”, „rozdz.”, „p.n.e.”.
- **Titles and authors** in their Polish forms (Hezjod, *Teogonia*; Wergiliusz, *Eneida*; Owidiusz, *Metamorfozy*).

**The language check** (a fresh agent) looks for:

1. a Polish sentence for every English sentence, and no extra one;
2. changed meaning: a claim added, lost, strengthened or weakened; an attribution dropped;
3. name forms and declension against section 12;
4. quotes: the right printing, the rules of section 10, brackets, the stored and the shown form both present;
5. the sensitive-content line;
6. typography, and English left in the Polish: word order, false friends, needless passives.

## 14. Images and alt text

**Checklist for the Image scout** (PRD, section 9):

1. Public-domain art first: painting, sculpture, engraving, vase.
2. The photograph or scan is itself public domain or CC0. A free licence with conditions does not qualify.
3. The holding museum or library names the god in its record. We do not identify figures ourselves. *(assumed)*
4. Art of the page's own pantheon where it exists: Greek art for a Greek page, Roman for a Roman page. *(assumed)*
5. Nudity as in museum art is allowed when it is not sexual. No sexual acts, no graphic violence.
6. The record holds title, creator, date, origin URL and licence, and alt text in English and Polish. Credits follow the holder's record.
7. The image is looked at, not judged from its record alone.
8. An AI image only when no suitable art exists. It carries a visible label in both languages ("AI-generated image", „Obraz wygenerowany przez AI”), and shows only attributes that a cited passage describes; the record lists each attribute with its citation. *(record assumed)*

**Alt text:**

- Describe what is seen, in one or two sentences, up to 30 words. *(length assumed)*
- Start with the kind of work as the record gives it, and name the work: "Marble statue of a seated, bearded man holding a staff: *[title from the record]*."
- No "image of". No story, no meaning, no mythology beyond the record's title. Do not repeat the credit line.
- Polish alt text is translated from the English, with Polish name forms.
- The alt text of an AI image begins with the label. *(assumed)*

## 15. Checklists

In the order of the content chain (`PLAN.md`, section 7). `<key>` is the page key, for example `greek/zeus`.

**1 Harvest** (Harvester)

- [ ] `node tools/sources/find.ts <key>` for every source that covers the pantheon; the hits flagged for reading were read.
- [ ] Each passage has its source, its canonical address and its scan page: `node tools/sources/passages.ts resolve <source> "<address>"`.
- [ ] The evidence file records what was searched and what was not found.

**2 Draft** (Drafter)

- [ ] Every sentence was written from a passage in the evidence file; one claim per sentence.
- [ ] Every sentence and list item has a narrow citation with its stored passage, in rank order, or `exempt` with a reason.
- [ ] The main version follows the highest-ranked source; alternatives are in Variants, attributed.
- [ ] The god's own name outside quotes; no counterpart without a source; groups B and C named in the sentence; `prose-edda` claims cross-checked.
- [ ] Sensitive passages: act named once, no detail, not softened, not quoted.
- [ ] Quotes within the limits, the shown form proofread against the page image.
- [ ] Every part of the template filled or listed in `notKnown`; lengths within the targets; glossary entries drafted.
- [ ] `node tools/content/validate.ts` and `node tools/content/check.ts` pass.

**3 Pre-check** (Checker: a fresh agent that sees only claims and passages)

- A verdict for each statement. With citations: `supported` (the passage says all of it), `partly` (some of it, or less strongly), `not-supported`. Any other verdict than `supported` has a note. An exempt sentence is `supported` when its reason holds and it states nothing about mythology; a sentence about the site when it agrees with the PRD, the plan and the site as it is.
- Flags for rule breaks: wrong pantheon's name; claim beyond the passage or from memory; altered quote; graphic or softened wording; missing attribution; a variant given as the main version, or two versions blended; citation too wide; interpretation or judgement.
- The Checker does not repair. It reports. A verdict is stored with the fingerprint of what was checked (`node tools/content/validate.ts --check-fingerprint <key> <statement id>`) and goes stale when the sentence, a citation or a stored quote changes.
- The Checker reads everything a reader sees, the parts without a verdict too: names and other spellings, titles, headings, terms, shown quotes, our own translations of quotes, the place of each variant. Its last act is the stamp: `node tools/content/stamp.ts <key> en`, for each file it has checked (`CONTENT-FORMAT.md`, section 10).
- No `not-supported` and no `partly` statement is left: each is mended until it is `supported`, or taken out.

**4 Approval** (the session, English). The sheet: `node tools/content/review-sheet.ts <key>` (`review/README.md`).

- Every open flag is settled by the recommended option and answered in the flag (section 17, "Standing rule").
- A last look at the sheet: is every statement supported, and the whole text stamped, by a Checker who was a fresh agent? Is the main version from the right source? Does the page read plainly, and would it suit a general audience?
- `node tools/content/approve.ts <key> en`, and the same for each new glossary entry and the image. It records an approval by the checks, or refuses and says why. It is not a review by the owner, and nothing may call it one.

**5 Polish** (Translator)

- [ ] One Polish sentence per English sentence; same claims, same citations; names from section 12, declined.
- [ ] Polish quotes from the listed printing by section 10, or our translation, marked as ours.
- [ ] Polish typography; nothing repaired silently; `node tools/content/validate.ts` no longer lists the page as not written in Polish.

**6 Language check** (a fresh agent): the six points of section 13, on every text the reader sees, then the stamp: `node tools/content/stamp.ts <key> pl`.

**7 Approval** (the session, Polish; the sheet: `node tools/content/review-sheet.ts <key> --lang pl`): the notes of the language check are settled; a last look at old-spelling forms that were kept and at bracketed names; then `node tools/content/approve.ts <key> pl`, and the same for the entries and the image.

**8 Image** (Image scout): the checklist of section 14; the record complete in both languages; the image itself looked at; then a Checker compares the record with the holder's page and the alt text with the picture, and stamps it (the language check does the same for the Polish); the session takes the best candidate that passes, the first in the scout's ranking.

**9 Ready** (script): `node tools/content/check.ts --status` shows the page approved in every language, with its image, and `node tools/content/check.ts --release` passes.

## 16. What was checked, and where

- **Addresses, printed citations, quirks, translators by part:** the documents named beside each; a test compares the printed lines with the code.
- **Name forms:** the name maps, read on 2026-12-23. Original forms: a plain search of the stored Greek pages of `apollodorus-1`, `iliad-1` and `odyssey-1` and the stored Latin pages of `aeneid-1`, `aeneid-2`, `fasti-1`, `metamorphoses-1` and `livy-1`.
- **Old Polish spelling** (section 10): eight page images looked at for draft 0.1 (`iliada-1` scans 24, 27, 28; `odyseja` scans 56, 57; `przemiany-1` scans 41, 54, 100); forms cited to other scans were seen in recognised text only. The real examples of sections 2, 5, 8 and 13 were found again in the stored text.
- **Not verified:** Old Norse forms; forms without a source ID; Lelewel's name forms; the Polish main names, which come from general usage and not from a listed book; the year of Felix Genzmer's death.

## 17. Decisions of the owner, and points settled by recommendation

### Standing rule of the owner, 2026-12-24

The owner's words: "Stop asking me such detailed questions about the gods and inaccuracies. I always go recommended option. So the rest this way." Asked later that day how pages get their approval from now on: "No approvals from me from now on. I'm no expert on gods. You go recommended options yourself". The option recommended to the owner, and thereby taken: every page, image, glossary entry and plain page counts as approved once a separate checker finds every statement supported and all checks pass; the About page says that the owner did not review each page; nothing goes public without the owner's final yes.

What follows for the work:

- **No question about the gods, a text or an image goes to the owner.** Whoever raises a doubt writes a flag with a recommendation. The session takes the recommended option and answers the flag: `status: resolved`, `answer: "<what was decided> (standing rule of the owner, 2026-12-24)"`. It does not write that the owner decided the point.
- **The rule settles choices, not facts.** It never makes a statement supported. Where the passage does not carry the sentence, the recommended option is to mend the sentence or to leave it out.
- **An approval by the checks is written `by: checks`** and never as a review by the owner (`CONTENT-FORMAT.md`, section 10).
- **Still the owner's:** the design, `PRD.md`, the list in `SOURCES.md` and doubts about the copyright rule, an AI-generated image, the approval of pull requests, the release.

### The points

Each is a rule the draft assumed, or a place where the guide and the tools differ. The owner approved the guide on 2026-12-23, so the recommended answer of each point is the rule, and what the guide says. Where a point left the answer to the owner, the decision is written under it. Where the tools do not yet do what a point says, that is a task for the plan, not an open question.

**Template and lengths**

1. Page length: 400–900 English words for a Greek or Norse god, 200–500 for a Roman god, with the field targets of section 4? *Recommended: yes, to be adjusted after the Zeus pilot.*
2. Roman pages: "Worship" and "Festivals" as two sections of their own, as the page template has them (`content/data/pantheons.yaml`), or one block among the main myths, as draft 0.1 proposed? *Recommended: two sections; the PRD names both, and the template then shows when the sources are silent on one.*
3. Glossary: an entry when the reader needs it to follow a sentence or the name appears on two pages; gods never get entries? *Recommended: yes.*
4. Introductions: 400–600 words in four to six sections? *Recommended: yes.*
5. Up to three quotes per god page (40 words of prose or four lines of verse), and up to five variants? *Recommended: yes.*

**Greek and Roman**

6. A story told only by Ovid or Virgil but set in Greece: Roman page under Roman names (the PRD's "stories found only in Roman sources"), or Greek page under Greek names? *Recommended: Roman page, as the PRD's words say, with a one-line link from the Greek page.*
7. Polish printings (*Iliada*, *Odyseja*, *Eneida*, *Przemiany*, Lelewel): used for Polish quotes only, with claims drafted from the English editions? *Recommended: yes.*
8. An English quote whose edition prints another pantheon's name: prefer another passage, and bracket the name as in Polish only when none will do? *Recommended: yes.*

**Old Polish quotes**

9. Keep the old endings *-em*, *-emi* ("miłem", "czarnemi")? *Recommended: keep; rhymes depend on them.*
10. Keep forms that sound different (ślachetny, nadgroda, mięszali, bohatyr)? *Recommended: keep.*
11. Modernise "spi", "spiewów", "imie" to "śpi", "śpiewów", "imię"? *Recommended: yes, as spelling.*
12. Leave commas, dashes and full stops as printed, changing only spacing and quote marks? *Recommended: yes.*
13. "Dios" for Zeus in Siemieński („córo Diosa”): bracket it as [Zeusa], or keep it? *Recommended: bracket; a modern reader will not know the form.*

**Citations: what is printed** (section 11)

14. Print the words the passage tool gives for pages, books, chapters and headwords (`passages.ts resolve`) instead of the stored address: "*Odyseja*, book 11, p. 284" and „*Odyseja*, pieśń 11, s. 284”; "ch. 3, p. 40" and „rozdz. 3, s. 40”; "s.v. Zeus" and „hasło Zeus”? *Recommended: yes.* **Settled by the recommended option (standing rule of the owner, 2026-12-24), and built:** the site prints these words.
15. The translators' own line counts (rows 3, 9, 12): in words („*Iliada*, ks. 1, w. 22–47”), or in figures as the site prints (*Iliada* 1.22–47)? *Recommended: in words, so that they are not taken for the lines of the original.* **Settled by the recommended option (standing rule of the owner, 2026-12-24), and built:** "*Iliada*, book 1, lines 22–47" and „*Iliada*, ks. 1, w. 22–47”.
16. Chapters of the *Heimskringla* and the German *Edda*: the bare number the site prints ("Ynglinga Saga 4"), as for Livy, or "ch. 4", as draft 0.1 had? *Recommended: the bare number.*
17. The Homeric Hymns: "*Homeric Hymns* 2.1–3", as the site prints, or "*Homeric Hymn* 2 (to Demeter) 1–3", as draft 0.1 had? *Recommended: as the site prints; naming the god needs a list of the 33 hymns in both languages.*
18. Smith: the full title, as the data now has it in both languages, or "Smith's *Dictionary*" in English citations? Print the contributor's initials? *Recommended: the full title in citations, the short form in running text; initials when the format can hold them.*
19. Editors' notes (row 28): by volume and page, as the site prints, or with the editor first ("Evelyn-White, note on Hesiod, *Theogony* 454, p. N"), as draft 0.1 had? *Recommended: by volume and page; the sentence already names the editor, because group B is named in the sentence.*
20. Original texts (row 35): print the author and the language, "Ovid, *Metamorphoses* … (Latin text; our translation)"? *Recommended: yes, settled with the provisional scheme before the first original is cited; the content check cannot yet look up the original of a source with several works.*
21. The German *Edda*: "(our translation)", as the site prints, or "(our translation from the German of Neckel and Niedner)", as draft 0.1 had? *Recommended: the short mark.*
22. "(ang.)" after an English translator on a Polish page and "(Polish)" after a Polish one on an English page? *(marker assumed)* *Recommended: yes; `sources.yaml` needs a field for it.* **Settled by the recommended option (standing rule of the owner, 2026-12-24), and built:** „przeł. Evelyn-White (ang.)”, "trans. Siemieński (Polish)"; the field is `language`.
23. "Our translation": on every group C citation, as the review sheet marks it, or only on the note of a statement that rests on group C alone, as the site does (the PRD's wording)? *Recommended: on every group C citation.* **It stays as the site does it,** on the note of a statement that rests on group C alone, because that is the wording of the PRD; the review sheet goes on marking every group C citation.
24. Our own Polish version of a quote from an English edition: „cytat w przekładzie własnym”, or „(przekład własny)” as for group C, which the site prints today? *Recommended: „cytat w przekładzie własnym”, so that „przeł. Evelyn-White” and „przekład własny” do not stand side by side unexplained.* **Settled by the recommended option (standing rule of the owner, 2026-12-24), and built:** „przeł. Evelyn-White (ang.; cytat w przekładzie własnym)”; a quote from group C keeps „(przekład własny)”.
25. Names the checks chose themselves: „Dzieje Rzymu, przedmowa”, *Epitome*; and the English titles of the Edda poems and parts on Polish pages ("Voluspo", "The Fooling of Gylfe")? *Recommended: yes to all.*

**Citations: translators and editions**

26. Felix Genzmer translated a set of stanzas in the German *Edda* (section 11); `SOURCES.md` does not name him. May they be used? The year of his death is **to be verified**: 1959 was recalled in the session and has not been checked in any catalogue. *Recommended: the owner checks it against the public-domain rule (PRD, section 8); until then nothing of these stanzas is quoted or translated.* **Decided by the owner, 2026-12-23:** Genzmer's stanzas are excluded. The book stays in use for the prose of Neckel and Niedner; the stanzas the note on its printed page 357 gives to Genzmer are never quoted, translated or used as evidence.
27. Kazimierz Brodziński translated poems V and VI of Lelewel's *Edda* of 1828; `SOURCES.md` names Lelewel alone. May they be quoted under his name? *Recommended: yes, once the owner has confirmed that the public-domain rule holds for him.* **Decided by the owner, 2026-12-23:** yes; a quote from printed pages 33–45 names Brodziński as its translator.
28. Extend `sources.yaml` to name the translator of a work or a range (*Eneida* 10–12, Lelewel's poems V and VI)? *Recommended: yes, before the first quote from such a part.*
29. The scans of `metamorphoses-1`, `metamorphoses-2` and `plutarch-1` are reprints of 1951, 1958 and 1959, and Bulfinch's title page has no year. Keep them, or fetch other scans? *Recommended: the owner decides against the public-domain rule; this guide assumes nothing.* **Decided by the owner, 2026-12-23:** the four scans are replaced by scans of printings from before 1931 with a dated title page. Where no such scan is found, the volume is not quoted until the owner decides. **Decided by the owner, 2026-12-24:** none was found for `plutarch-1`, and the source `plutarch` is removed from the list.
30. `odyssey-1` lacks the English of *Odyssey* 9.76–104. Accept the gap? *Recommended: yes, until a page needs those lines.*
31. Allow `fromImage` for the Greek pages of `hesiod-hymns` and `odyssey-2`, whose recognised text is noise? Today the mark is only for a volume without recognised text. *Recommended: yes, when the first original from them is cited.*

**Style**

32. Present tense for myths and for what books say, past tense for worship and history? *Recommended: yes.*
33. British English; "BC/AD" and „p.n.e./n.e.”; numbers in words up to ten? *Recommended: yes.*
34. Arabic numbers in all citations (*Iliad* 1.15, not I. 15)? *Recommended: yes.*
35. Anderson's *Prose Edda*: cross-check every claim against the German edition, and where they disagree leave Anderson's reading out and ask? *Recommended: yes.*
36. Norse names of figures without a page: d for *ð*, th for *þ*, no accents (Asgard-type forms), rather than Bellows's "th" forms? *Recommended: yes; it matches the PRD's own list.*

**Polish names** (the modern forms are settled by the recommended option)

37. Artemida or Artemis? *Recommended: Artemida.*
38. Dionizos, Hefajstos, Posejdon, Demeter (not declined)? *Recommended: as listed.*
39. Jowisz or Jupiter; Junona; Minerwa; Wenus; Westa; Wulkan; Merkury; Ceres (genitive Cerery)? *Recommended: as listed; "Jowisz" is the form of the listed Polish printings and still common.*
40. Odyn; Thor or Tor? *Recommended: Odyn, Thor.*
41. Freja, Frejja or Freyja; Frejr, Frey or Freyr? *Recommended: Freja and Frejr.*
42. Baldur, Baldr or Balder? *Recommended: Baldur.*
43. Frigg or Frigga; Idun, Idunn or Iduna; Njord or Njörd; Skadi; Heimdall; Hel? *Recommended: Frigg, Idun, Njord, Skadi, Heimdall, Hel, not declined where Polish has no pattern for them.*
44. The marker for an empty field in Polish: „Źródła tego nie podają”, as this guide proposed, or „Źródła o tym nie mówią.”, as the site prints? *Recommended: „Źródła tego nie podają”; the interface text then changes.*

**Audience and images**

45. The general-audience test: fit to read aloud in a museum gallery with a school group in the room? *Recommended: yes.*
46. Images: only works that the holding museum or library itself names as the god, and art of the page's own pantheon where it exists? *Recommended: yes.*
47. AI images: the label also opens the alt text, and the record lists each attribute shown with its citation? The Polish label: „Obraz wygenerowany przez AI”, as this guide proposed, or „Ilustracja wygenerowana przez AI”, as the site prints? *Recommended: yes to the rules; „Ilustracja…”, the site's word for every image.*

## 18. Quiz questions

The format is in [`CONTENT-FORMAT.md`](CONTENT-FORMAT.md), section 14. The rules of this guide hold for questions, options and explanations as for any sentence. These come on top:

**The question**

- **It is drawn from approved pages, not from the sources and not from memory.** Find the statement first, then ask for what it says. A reader who has read the pages in `about` can answer; nobody needs to have read anything else.
- One question asks for one thing, in one sentence if possible.
- **No trick questions.** No play on words, no detail that only looks important, no "which of these is *not*…" with a second negative in the options, no "all of the above" or "none of the above".
- No double negative. Prefer a question without any negative.
- The question does not give the answer away: not by a name in it, not by grammar (gender, number, "an"), and not by a right option that is longer or more careful than the others.
- **Where versions differ, the question names the source it follows**, in words a reader understands: "According to Hesiod, …", "In Ovid's *Metamorphoses*, …". The same words go into `follows.words`. The explanation may add in half a sentence that others tell it differently, when the page says so.
- Ask for what is worth knowing: who a god is, what they do, how a story goes. Not for line numbers, dates of editions or the spelling of names.

**The options**

- Three or four, and exactly one is right.
- **Wrong options are plausible and of the same kind as the right one:** a god among gods, an animal among animals, in the same form and of about the same length.
- **Every wrong option is demonstrably wrong according to the pages.** It is not enough that a page does not mention it: "not mentioned" is not "false". A question for *the* father, *the* weapon that killed him or *the* place where a story happens rules the others out by its own terms, because the page gives the one answer. A question such as "Which of these is a symbol of X?" does not, so its wrong options are things a page gives to somebody else, and no page or variant gives them to X.
- An option that is right in another version is a wrong option only where the question names the source it follows.
- No joke options, no names nobody could take for the answer.
- Vary the place of the right option over the file.

**The explanation**

- One or two sentences, shown whether the answer was right or wrong. It says why the right answer is right, and says nothing that the statements in `from` or the linked pages do not say.
- It does not praise, blame or address the reader.
- It may link to the page where the reader can go on.

**Level.** About a third of the questions of a file for each:

| Level | The answer is |
|---|---|
| easy | in the summary, the domains or the best known symbols of a page |
| medium | in a main myth, a relation or a less known symbol |
| hard | in a detail of a myth, in a variant, or found by putting two statements together |

**Sensitive content.** Section 6 holds without exception, and a question is stricter: violence and sexual acts are never the point of a question, never a wrong option for colour, and never the matter of a joke.

**Polish is written as Polish**, not carried over word by word (section 13). The options fit the question in case, gender and number. When a Polish ending would give the answer away, turn the sentence round. The names are those of the pages in the form the sentence needs, and `follows.words` are the words as the Polish question has them („według Hezjoda”).

**Checklist for the Checker of a quiz.** For each question, with the pages in `about` and the statements in `from` open:

- [ ] The right option follows from the statements in `from`, and from nothing else.
- [ ] Every other option is wrong by the pages: name for yourself the statement, or the terms of the question, that rule it out.
- [ ] No variant, on these pages or on another page of the site, makes another option right, unless the question names its source; `follows` names that source, and a reader understands the words.
- [ ] You have read the list of `node tools/content/validate.ts --quiz-variants quiz:<id>`: the variants that no script ties to the question. Each leaves the right option right and the others wrong. If one does not, the question needs a source, or another wording.
- [ ] Where `node tools/content/check.ts` warns `quiz-source-shared`, the followed book tells both versions: the wording fits one of them alone.
- [ ] The explanation is carried by the pages.
- [ ] No trick, no double negative, no hint in the wording; the level is about right.
- [ ] The line on sensitive content holds.
- [ ] Then the verdicts, and last the stamp.
