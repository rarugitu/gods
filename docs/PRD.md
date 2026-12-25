# PRD: Numina, a mythology gods website

Status: draft 0.7, 2026-12-25. Changed from draft 0.6 by the owner's decision of 2026-12-25: Egyptian gods are added as phase 1b, before phase 2 (sections 1, 4, 6, 7, 12 and 13)

Items marked *(assumed)* were chosen by Claude without an answer from the owner. Everything else is the owner's decision.

## 1. Summary

Numina is a free website where curious adults learn about the gods of Greek, Roman and Norse mythology, in English and Polish. Every statement about mythology is tied to a passage in a public-domain book.

The name is Latin for "divine powers" (the plural of *numen*).

These three pantheons are the starting set. Egyptian mythology is added next, before the features of phase 2 (section 6). *(owner, 2026-12-25)* More may follow.

## 2. Goals and success

Success means content quality:

- Every published page cites its sources at passage level.
- Every page is approved in both languages: a separate checker has found every statement supported by its passage, and all checks pass. The owner does not review each page. *(owner, 2026-12-24)*
- Every image has a recorded origin and licence.
- The automated checks in section 10 pass on every build. *(assumed)*

There are no traffic targets.

**Non-goals:** user accounts, payments, ads, user-generated content, analytics *(assumed)*, and scholarship newer than the listed books.

## 3. Audience

Curious adults browsing out of interest. Plain language with some depth, no assumed knowledge.

The site is not adults-only (18+): all text and images must suit a general audience.

## 4. Content scope

- **Pantheons:** Greek, Roman and Norse; Egyptian from phase 1b. "Nordic" is read as Norse (Odin, Thor); Finnish and Sami gods are left for later. *(assumed)*
- **Own pages:** individual gods, Titans included, and groups of gods with one page per group (Muses, Fates, Norns).
- **Glossary entries:** giants, monsters, heroes, mortals, places and objects that the stories mention.
- **Roman pages:** the Roman side only: Roman name, worship, festivals, and stories found only in Roman sources. A myth shared with a Greek god gets one line and a link to the Greek page.
- **Egyptian pages:** the gods of ancient Egypt under their Egyptian identity. Where a listed source equates an Egyptian god with a Greek or Roman one (Greek writers do so often), the page says so as a cited fact and links to that god's page. *(assumed)*
- **Thin material:** a god with too little in the sources for a page of their own is covered on a group page. *(assumed)*
- **Gods without a page yet:** named in plain text. The link appears when the god gets a page.

## 5. Features

| Feature | Requirement | Phase |
|---|---|---|
| God or group page | Name with original form and other spellings, pantheon, domains, symbols, relatives, summary, main myths, variants, citations, image | 1 |
| Languages | English and Polish versions of every page; the language switch stays on the same page | 1 |
| Search and filter | By name, other spellings, pantheon and domain, plus page text *(assumed)*; works with and without diacritics | 1 |
| Sources page | Every source in ranked order, with author, translator, year and public-domain basis | 1 |
| Glossary | Short cited entries for the beings, places and objects that have no page | 1 |
| About page | Explains how texts and images are made, including that texts are drafted by AI, that a separate AI pass checks each statement against its passage, and that the owner did not review each page | 1 |
| Other pages | Home, an introduction to each mythology, privacy note *(assumed)* | 1 |
| Error reports | A link on every page to report an error as a GitHub issue *(assumed)* | 1 |
| Family trees | One per pantheon. The tree follows the highest-ranked source; other versions appear as dashed links with their source named | 2 |
| Compare | The reader picks any two or three gods and sees their cited facts side by side. The site suggests only pairings that a listed source itself makes (e.g. Zeus and Jupiter) | 2 |
| Quizzes | Questions drawn from page content, naming the source where versions differ *(assumed)*; no account, no stored personal data | 3 |

## 6. Phases

1. **Core:** the 42 gods listed below, with pages, images, search and filter, and the other phase 1 pages.

   **Phase 1b, Egyptian gods:** 14 Egyptian gods, with the same kinds of pages and the same rules as phase 1, and an introduction to Egyptian mythology. It comes after phase 1 and before phase 2. *(owner, 2026-12-25)*

2. **Connections:** family trees and compare, for all four pantheons.
3. **Depth:** quizzes, and growth to about 100 gods and groups, including minor gods, Titans and Vanir.

**Phase 1 gods** (14 per pantheon):

- **Greek:** Zeus, Hera, Poseidon, Demeter, Athena, Apollo, Artemis, Ares, Aphrodite, Hephaestus, Hermes, Dionysus, Hades, Hestia.
- **Roman:** Jupiter, Juno, Neptune, Ceres, Minerva, Apollo, Diana, Mars, Venus, Vulcan, Mercury, Vesta, Janus, Saturn.
- **Norse:** Odin, Thor, Frigg, Freyja, Freyr, Loki, Baldr, Tyr, Heimdall, Njord, Idun, Bragi, Hel, Skadi.

**Phase 1b gods** *(choice assumed)*:

- **Egyptian:** Ra, Osiris, Isis, Horus, Set, Nephthys, Anubis, Thoth, Hathor, Ptah, Amun, Sekhmet, Bastet, Maat.

A god whom the listed sources cover too thinly for a page is replaced by one they cover better, and the change is recorded here. *(assumed)*

A phase is finished when every page in it meets the definition of done in section 7 and its features pass the checks in section 10. *(assumed)*

Phase 1 goes public in one release. Until all 42 pages are approved, the public address shows a "coming soon" page.

Phase 1b also goes public in one release: the 14 pages and the introduction appear together, after the owner's final yes. Until then the public site stays as it is, with three mythologies. *(assumed)*

## 7. Content rules

- **Listed books only.** Every statement about mythology or about a source, background included, is tied to a book in [`SOURCES.md`](SOURCES.md). Anything else is left out, so the site reflects knowledge up to about 1930. Pages about the site itself (About, privacy note) are exempt. *(exemption assumed)*
- **Citations.** Passage level: the work, the passage and the translation used, e.g. "Hesiod, *Theogony* 453–506, trans. Evelyn-White".
- **Quotes.** Pages may carry short word-for-word quotes. English pages quote the listed English edition. Polish pages quote a listed Polish translation where one exists; otherwise our own translation, marked as ours.
- **Old Polish quotes.** The listed Polish translations were printed between 1800 and 1873. Their quotes appear in modern spelling and with the gods' modern names. Where a translator gave a Greek god a Roman name (the *Iliada* of 1800 prints "Jowisz" for Zeus), the quote carries the Greek name in square brackets, so the reader sees that a word was changed. *(brackets assumed)* The Sources page explains this.
- **Variants.** Where sources disagree, the highest-ranked source gives the main version. The others follow as alternatives, each cited.
- **Sensitive content.** Violent and sexual myths are stated plainly and briefly, without graphic detail.
- **Names.** Each god has one main name per language and a list of other spellings (e.g. Odin, Óðinn, Woden). Names are modern: Polish pages use the forms common in modern Polish. Doubtful cases are settled by the recommended option, and the choice is recorded. *(last sentence: owner, 2026-12-24)*
- **Greek and Roman gods are kept apart.** Many older books call Greek gods by Roman names (Jupiter or Jowisz for Zeus). A page uses the god's own name whatever the book prints: a myth that belongs on a Greek page (section 4) names the Greek god. The citation still points to the passage. *(assumed)*
- **Egyptian and Greek gods are kept apart.** Greek writers often call Egyptian gods by Greek names (Herodotus calls Osiris Dionysus). An Egyptian page uses the Egyptian god's own name, whatever the book prints. A quote shows the changed name in square brackets, and the citation still points to the passage. *(assumed)*

### Workflow

1. **Draft.** AI drafts the English page from the text of the listed sources, not from what the model remembers.
2. **Pre-check.** A second, independent AI pass checks each claim against its quoted source passage and flags doubts.
3. **Approval.** The page counts as approved once the separate check finds every claim supported, no flag is open and all automated checks pass. A review sheet shows each claim with the quoted passage it rests on, as the record of what was checked. Open questions are settled by the recommended option, which is recorded with the question.
4. **Polish.** The Polish page is translated from the approved English page. A separate AI pass checks it, for language and name forms only, and it is approved in the same way.
5. **Publish.** A page is ready when both languages are approved. Phase 1 goes public in one release (section 6), and only after the owner's final yes. Approval is recorded per page and language in the content files, with who gave it. *(record assumed)*

The owner does not approve single pages, glossary entries or images. An approval given by the checks is recorded as such and is never presented as a review by the owner. *(owner, 2026-12-24)*

**Definition of done** for a page *(assumed)*:

- Every field of the page template is filled, or marked as not known from the sources.
- Every claim has a citation, and a separate checker has found it supported.
- The image has its origin and licence recorded.
- Both languages are approved as described above.
- The checks in section 10 pass.

## 8. Source policy

A source qualifies only if it is public domain in **both the EU and the US**:

- **EU:** every author, translator and other contributor whose text is used died in or before the year *current year − 71* (1955 for 2026).
- **US:** the edition was published in or before the year *current year − 96* (1930 for 2026).

Both limits move forward each 1 January, and the list is re-checked then. *(re-check assumed)*

**Expired copyright only.** The site must be able to use every source without a licence, a permission or an agreement. So:

- A book under a free licence does not qualify.
- An edition qualifies only as a whole. If any part of it is still protected (a later introduction, notes or a revision), we use an earlier clean edition or leave the work out. *(assumed)*
- A later edition or an online copy of a listed text is a different source, and usually fails: it carries an editor's changes, notes under a licence, or reserved rights. We work from scans of the listed printings.

Sources may be in any language. Those not in English or Polish are translated by us and rank below every English and Polish source. A claim that rests only on such a source is marked "our translation" in its citation. *(marking assumed)*

**Authority.** [`SOURCES.md`](SOURCES.md) lists the sources in ranked order: a source that appears earlier outranks every source that appears later. The order decides which version of a myth is the main one, what the family trees show and which source is cited first. Claude set the current order, and the owner may change it by moving rows:

1. Ancient and medieval works in published English or Polish translations.
2. Later reference books and retellings in English or Polish, including the introductions and notes of the listed editions. These supply background.
3. Works in any other language, original texts included, which we translate ourselves.

## 9. Images

- Public-domain art first (paintings, sculpture, engravings).
- The photograph or scan must itself be public domain or CC0.
- Nudity as found in museum art is allowed when it is not sexual. No sexual acts and no graphic violence, in historical art or AI images.
- AI images only where no suitable art exists, visibly labelled as AI-generated in both languages. They show only attributes described in the listed sources. *(second sentence assumed)*
- Each image records title, creator, date, origin URL and licence, plus alt text in English and Polish. Credits follow the record of the museum or library that holds the work. *(second sentence assumed)*

## 10. Technical and quality requirements

- Static site (e.g. Astro); content stored as files in this repository. The text of the listed books is stored there too, so that every quote can be checked against it.
- Hosted on GitHub Pages at the custom domain `numina.pieszy.dev`. No backend or database.
- Visual style: museum-like and light. Calm light pages, serif headings, artworks as the centrepiece, and one accent colour per pantheon.
- Search, filters, compare and quizzes run in the browser.
- Addresses start with the language (`/en/…`, `/pl/…`). The bare address opens the browser's language, or English if neither fits. *(assumed)*
- Mobile-friendly and accessible (target: WCAG 2.2 AA), with a text version of the family tree. *(assumed)*
- No tracking cookies and no analytics. *(assumed)*
- Adding a pantheon or a language takes content only, with no change to the code. *(assumed)*

**Automated checks on every build** *(assumed)*:

- Every page exists in both languages.
- Every citation points to a source in `SOURCES.md`.
- Every image has an origin, a licence and alt text in both languages.
- No internal link is broken.

## 11. Licences

- **Site texts:** CC0.
- **Code:** MIT (the licence already in the repository).
- **AI images:** CC0. *(assumed)*

## 12. Risks

| Risk | Mitigation |
|---|---|
| AI drafts invent or blend myths | Draft from source text; review each claim against its quoted passage |
| Review load: 84 page versions in phase 1 and about 200 at full scope, plus quiz questions and tree data | Phased delivery; AI pre-check; Polish review limited to language |
| Background from books older than about 1930 may be out of date | Keep background short; prefer what the ancient texts themselves say |
| The owner cannot check our own translations from other languages | Rank them last and mark them in citations |
| Old translations give Greek gods Roman names (Jupiter or Jowisz for Zeus) | Pages use the god's own name; quotes show a changed name in brackets; each god has a list of spellings |
| Polish quotes come from printings of 1800 to 1873 | Modernise spelling and names; the library scans have searchable text |
| Roman-only material is thin for some gods | Accept shorter Roman pages |
| Egyptian myths survive in fragments, and few public-domain books tell them as a whole | Say which source each part comes from; accept shorter pages; replace a god who is covered too thinly |
| Older books on Egypt spell the names in many ways, and their translations are partly out of date | Modern main names, the older ones as other spellings; prefer what the ancient texts themselves say |
| Few public-domain Polish translations | Polish pages are translated from English |
| Later printings of listed editions add text by people who do not qualify | Use only the printing named in `SOURCES.md` |

## 13. Open questions

For phase 1, none. The sources in `SOURCES.md` were checked on 2026-12-23: dates, and a scan of each edition.

For phase 1b, the sources: `SOURCES.md` lists no book on Egyptian mythology yet. Books that pass the rule in section 8 have to be found, checked and added to the list before any Egyptian page is drafted. If too few pass, the owner decides how to go on.
