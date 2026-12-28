# Review sheets

A review sheet is a page file turned into a Markdown document that anyone can
read on GitHub: the record of what was checked. The sheets here are written by
`tools/content/review-sheet.ts`. They are generated: do not edit one by hand,
the next run overwrites it.

A sheet is a report. The tool writes to no content file and records no
approval. **A sheet is not a sign that the owner reviewed the page** (see
[Approval](#approval)).

## The two kinds of sheet

**Claim review**, in the default language (English): every statement with the
quoted passages a separate checker compared it with.

- At the top: the state of the page in each language, whether a checker has
  stamped this very text, the counts (statements,
  verdicts, flags, exempt sentences, quotes found) and the fingerprint of the
  text and its evidence.
- Then **Needs attention**: everything that is not plainly in order,
  the most serious first, each with a link to its entry. That is every claim
  the checker did not find supported, every stale verdict, every statement
  without a verdict (failing, when the file is already approved), every flag,
  every quote that is not on the cited scan page, every claim that rests only
  on our own translation, every citation without a quoted passage and every
  exempt sentence.
- Then the page in the order of the page template: names, domains, symbols,
  relatives, summary, main myths, variants, the pantheon's sections, the state
  of the template, the image and the glossary entries that the page is the
  first to need.
- For each statement: its id, the sentence as the reader will see it, each
  citation as the site prints it, the rank and group of the source, the quoted
  passage word for word, a link to the scan page, the result of looking the
  quote up in the stored text of the scan again, and the checker's verdict.
- At the end: how the page is approved, with the fingerprint an approval would
  record and what an approval by the checks still lacks, and a legend.

**Language review**, in every other language (Polish). It is of language and
name forms only; the claims were approved in English.

- At the top: whether the English text is approved (it must be, first), whether
  the language check of this very text is recorded, the
  number of sentences and of missing texts, and the notes of the language
  check.
- Name forms and titles in both languages, then every sentence in a table with
  the English text on the left and the translation on the right. A missing
  translation is shown as a gap.
- The citations as both pages print them, the quotes the page shows (the
  stored form beside the shown form, the differing words in bold; our own
  translations marked) and the image's texts in both languages. The words for
  "translated by" and "our translation" are read from the site's interface
  texts (`src/i18n/<lang>.yaml`, under `notes`; those of this repository for a
  root without its own), so a sheet prints what the page prints. Where the
  site has no interface texts in the language yet, the sheet says so.
- Every note of the language check is printed where its text stands: on its
  sentence, or under the names for a symbol, a domain, a relative and the file
  as a whole. The open ones are also listed at the top.

A sheet is written in English, whatever language it reviews.

## Files

The sheets mirror the content folder:

| Content file | Sheet |
|---|---|
| `content/gods/<pantheon>/<id>.yaml` | `gods/<pantheon>/<id>.<lang>.md` |
| `content/pages/<id>.yaml` | `pages/<id>.<lang>.md` |
| `content/quizzes/<id>.yaml` | `quizzes/<id>.<lang>.md` |
| `content/glossary/<id>.yaml` | `glossary/<id>.<lang>.md`, only when no page's sheet carries the entry |
| `content/images/<id>.yaml` | `images/<id>.<lang>.md`, only when no page shows the image |

A glossary entry is reviewed on the sheet of the page that first needs it: the
page named in the entry's approval, or else the first page that links to it and
is not yet approved. An image is reviewed on the sheet of the page that shows
it. Each keeps a file and a fingerprint of its own; the page's sheet lists them
all in its approval table.

## Making the sheets

```
node tools/content/review-sheet.ts <file key>… [options]
node tools/content/review-sheet.ts --all [options]
```

A file key is `<pantheon>/<id>` for a god or group page, `page:<id>`,
`glossary:<id>`, `image:<id>` or `data:sources-page`.

| Option | Meaning |
|---|---|
| `--all` | Every god and group page, every plain page and the Sources page, and the glossary entries and images that no page's sheet carries |
| `--lang <code>` | Only this language; may be given more than once. Default: every language the file is written in |
| `--with-missing` | Also a sheet in a language the file is not written in yet; it shows every missing text as a gap |
| `--root <dir>` | The project root (the folder that holds `content/`, `docs/SOURCES.md` and `sources/`). Default: the working directory |
| `--out <dir>` | Where the sheets go. Default: `<root>/review` |
| `--notice <text>` | A note for the top of every sheet |
| `--check` | Write nothing; exit with 1 when a sheet on disk is not what this run would write |

The same content gives the same sheet, byte for byte: a sheet holds no time of
writing, only the dates that the content files hold. Exit codes: 0 done, 1 an
unknown file key or language, unreadable content, or (with `--check`) a sheet
out of date, 2 wrong usage. With `--all`, a content file that fails the format
check so badly that it cannot be read gets no sheet: the run makes the other
sheets, prints the problem and exits with 1.

A file that fails the format check still gets a sheet. The problems stand
first on it, and the command prints a note.

## The sample

`sample/` holds the sheets of the artificial test content in
`tests/unit/fixtures/content/sample`. Its gods (Testus, Testia) and its books
are invented: they exist in no mythology and no library, and the scan links on
those sheets lead nowhere. Every sample sheet says so at its top. The sample
shows what a sheet looks like on GitHub:

- [`sample/gods/testian/testus.en.md`](sample/gods/testian/testus.en.md): a claim review
- [`sample/gods/testian/testus.pl.md`](sample/gods/testian/testus.pl.md): a language review
- [`sample/gods/testian/testia.pl.md`](sample/gods/testian/testia.pl.md): a page that is not translated yet

It is written by this command, run from the repository root:

```
node tools/content/review-sheet.ts --all --with-missing --root tests/unit/fixtures/content/sample --out review/sample --notice "Artificial sample. Testus, Testia and the books quoted here are invented for the tests: they exist in no mythology and no library, and the links to scans lead nowhere."
```

A unit test (`tests/unit/review.test.ts`) fails when the sample is not what the
tool writes today.

## Approval

The owner does not review each page. By the owner's decision of 2026-12-24 a
page, a glossary entry, a plain page or an image counts as approved once a
separate checker has read it, found every statement supported and stamped it
(`node tools/content/stamp.ts`), and all checks pass. Every approval says who gave it: `by: checks`, or `by: owner` for the few texts the
owner approved in person.

1. The questions that are left are settled by the recommended option, and the
   answer is written into the flag (`docs/CONTENT-GUIDE.md`, section 17).
2. The session writes the sheet and takes a last look at it.
3. It records the approval of each file on the sheet, the page, the glossary
   entries it carries and its image:

   ```
   node tools/content/approve.ts <file key> <lang>
   ```

   That tool refuses while a condition does not hold and names what is missing.
   It cannot write `by: owner`. The review sheet tool records nothing at all.
4. The sheet is written again, so that it shows the approval.

What an approval covers depends on the language
(`docs/CONTENT-FORMAT.md`, section 10):

- **The claim review (the default language, English).** The fingerprint is
  computed from what a reader of the page sees (the names, the sentences, the
  citations and the quotes the page shows) **and from the evidence on the
  sheet**: for every citation the volume, the scan pages and every quoted
  passage word for word, shown on the page or not, with its scan page and the
  mark of a passage read from the page image. So the approval belongs to that
  text and to those passages, and to no others. If a word of the text or of a
  passage changes afterwards, or a citation is moved to another volume or scan
  page, the fingerprint no longer matches, the approval counts as stale and
  the build fails until the change is checked and approved again.
- **The language review (every other language, Polish).** The fingerprint is
  computed from what a reader of the page sees in that language, and from
  nothing else: that review covers language and name forms only. A change to
  a stored passage or a scan page leaves it as it is. It makes the English
  approval stale, and the content check then holds the Polish approval too,
  because a translation is approved after the text it was made from.

No fingerprint of an approval covers the checker's verdicts or the flags. They
are guarded by a rule of the content check instead: a file that carries an
approval must have, on every statement with citations, a verdict that still
belongs to the statement as it is. A verdict that is missing, stale or "not
supported" fails the check there, and the claim sheet lists it under "Needs
attention". An approval by the checks asks for more: every statement, exempt
sentences included, is "supported", no flag is open, and the stamp of the
checker belongs to this very text, titles, names and quotes included. It counts
only while that holds. So a verdict cannot be taken out of an approved file unnoticed, and
a new verdict on a changed passage does not renew an approval by itself: it
stays stale until it is given again.

An approval does not reach into other files. A citation is printed with the
author and the title that `content/data/sources.yaml` gives, and a link is
drawn where its target may be shown; those are covered by the approvals of
those files or by none (`docs/CONTENT-FORMAT.md`, "One file, one fingerprint").

To see the fingerprint of a file as it stands now:

```
node tools/content/validate.ts --fingerprint <file key> <lang>
```

English is approved first, claim by claim. Polish is approved afterwards, for
language and name forms, from the sheet with both languages side by side.

## Scan links

Each cited scan page is a link that opens the scan at that page
(`tools/lib/scan-links.ts`). Both address patterns were tried against the live
readers on 2026-12-23, in a headless browser:

- **Polona:** `https://polona.pl/item-view/<object>?page=<n>` opens the reader
  at the scan page with index `n`, counted from 0. That is the page index of
  the source library. Tried on the volume `odyseja` with `n` = 0, 1, 57, 60 and
  599, and on `iliada-1` with `n` = 24: each time the reader requested exactly
  the page image that the scan's page list gives for that index. For `n` = 57
  the reader showed "Skan 58 z 600" and the same page as the stored text of
  scan page 57. The address `https://polona.pl/preview/<object>?page=<n>` also
  moves to the page, but opens the overview and not the reader, so the sheets
  use `item-view`. No fallback is needed.
- **Internet Archive:** `https://archive.org/details/<item>/page/n<k>/mode/1up`
  opens the reader at the `k`-th leaf that is part of the book, counted from 0.
  This is not the leaf number, which is the page index of the source library:
  a scan may begin with a colour card that the reader leaves out. `k` is the
  position of the page in the volume's stored text. Tried on the volume
  `poetic-edda`: its page with index 21 is at position 20, and `n20` opened the
  page whose text the library stores under index 21. The link therefore needs
  the volume's list of pages; the tool reads it from the library when the
  sheet is made.

When a link cannot be made exactly (a volume that is not in the library, a page
the volume does not hold), the sheet says so and gives the link to the scan as
a whole, or no link. It never makes up an address.

Volumes are read from `sources/library` at the time a sheet is made. A scan
without recognised text is not in the library; the tool then takes its address
from `sources/fetch-plan.json`, and a quote from such a scan is marked as
placed from the page image, not checked against a text.
