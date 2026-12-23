# Content fixtures

Test input for `tests/unit/content*.test.ts`. **Everything here is invented**: the gods (Testus, Testia, the Sample Sisters), the pantheons (testian, mockish, samplic, fixturian), the books and their text. Nothing in it is a statement about a real mythology or a real book.

- `sample/` is a small complete project root: a sources list (`docs/SOURCES.md`), a source library (`sources/library/`) and content in two languages (`content/`). It passes the format check.
- `extended/` is laid over a copy of `sample/` by the tests. It adds a third language and a fourth pantheon with data files and one page only, to prove that neither needs a change to the code.

The fingerprints in the approvals and verdicts of `sample/` are real: a test fails when one no longer matches its text. An English fingerprint (the default language) also covers the evidence of every citation: the volume, the scan pages and the stored quotes. The two approved files with statements (`testian/testus`, `glossary:mock-mountain`) have a verdict on every statement with citations, because the content check asks that of an approved file; the drafts have none. After a deliberate change to a fixture, print the new value with `node tools/content/validate.ts --root tests/unit/fixtures/content/sample --fingerprint <file key> <language>` (or `--check-fingerprint <file key> <ref>`).
