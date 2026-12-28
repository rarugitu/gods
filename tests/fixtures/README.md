# Site fixtures

Test input for the checks and browser tests of the site (`tools/check/release-switch.ts`, `tests/browser/preview/`). **Everything here is invented**: the gods (Testus, Testia, Umbra, the Sample Sisters), the pantheons, the books and their text. Nothing in it is a statement about a real mythology or a real book, and its approvals are test data: `by: owner` and `by: checks` in them say nothing about the real owner or a real check.

- `site-content/` is a small project root (`content/`, `docs/SOURCES.md`, `sources/library/`), grown from `tests/unit/fixtures/content/sample/`. It passes `node tools/content/validate.ts --root tests/fixtures/site-content`, and no approval in it is stale. The site is built from it with `NUMINA_CONTENT_ROOT`.
- `site-content-stale/` is laid over a copy of `site-content/` by the check. It holds one page whose English sentence was changed after its approval. It is `site-content/`'s page with that one sentence changed: the English approval is stale on purpose, and so is the verdict on that sentence; the Polish approval still matches.
- `site-content-intro-only/` is laid over a copy of `site-content/` by the check. It holds an approved introduction to the Mockish pantheon, none of whose pages is public: the released build then has a page for that pantheon which shows the introduction and no empty list.
- `site-content-family/` is laid over a copy of `site-content/` by the check. It holds a kind of union, so that the pages tell of a family and there is a family tree, and a list of people that nobody has approved: the released tree must hold no word of it, the draft tree shows it with the banner.

What each file is there to prove:

| File                                                  | State                                                                 | In the released public build                        |
| ----------------------------------------------------- | --------------------------------------------------------------------- | --------------------------------------------------- |
| `testian/testus`                                      | approved in every language, image approved                            | present                                             |
| `testian/sample-sisters` (a group)                    | approved in every language; stale in English in `site-content-stale/` | present; with the stale copy the public build fails |
| `testian/testia`                                      | English draft, not translated, not approved; AI image                 | absent                                              |
| `mockish/testus`                                      | approved in English only                                              | absent in every language                            |
| `mockish/umbra`                                       | approved in every language, but its image is not                      | absent                                              |
| `glossary:mock-mountain`                              | approved in every language                                            | present                                             |
| `glossary:count-stone`                                | approved in English only                                              | absent                                              |
| `glossary:spark-jar`                                  | not approved                                                          | absent                                              |
| `image:testus-statue`                                 | approved                                                              | present                                             |
| `image:testia-lamp`, `image:umbra-shade`              | not approved                                                          | absent                                              |
| `page:home`, `page:about`                             | approved in every language                                            | present                                             |
| `page:method`, `page:intro-testian`, `page:not-found` | not approved                                                          | absent                                              |
| `quiz:testian`                                        | approved in every language, as is every file it leads to              | present                                             |
| `quiz:mixed`                                          | approved in English only                                              | absent in every language                            |
| `data:sources-page`                                   | approved in every language                                            | present                                             |

The four books of `docs/SOURCES.md` have a page of the sources (`content/data/sources-page.yaml`), approved `by: checks`. The check takes its Polish approval out of two copies: a released build then has no such page and no link to it, and the draft build marks the page as a draft. A sentence of it stands in the draft `page:method` too, word for word, and is no leak of that draft. `site-content-intro-only/` also holds an approved `page:not-found`: the page at a missing address then says its words, and in the fixture itself, where that page is a draft, the interface texts.

The explanation of a question in `quiz:testian` refers to the draft `testian/testia`: on the public site that name is plain text. Its verdicts cover the statements of `testian/testus` and `glossary:mock-mountain` it rests on, so a change there asks for new ones.

The images `testus-statue` (1000 × 1250 pixels) and `umbra-shade` (600 × 800) are large enough for the build to make smaller versions of them (`tools/lib/images.ts`), and each file holds the words "a note inside the image file", which no version may keep. `testia-lamp` is an SVG, served as it is.

The fingerprints in the approvals and verdicts are real. An English fingerprint (the default language) also covers the evidence of every citation: the volume, the scan pages and the stored quotes (`docs/CONTENT-FORMAT.md`, section 10). Every file that carries an approval has a verdict on every statement with citations, because the content check asks that of an approved file. Six files are approved `by: checks` (`mockish/umbra`, `glossary:mock-mountain`, `image:testus-statue`, `data:sources-page` and the two quizzes) and meet its conditions, the stamps under `checked` included (`node tools/content/stamp.ts`), so that the builds prove that such an approval counts; the verdicts are invented like the rest. After a deliberate change to a fixture, print the new value with `node tools/content/validate.ts --root tests/fixtures/site-content --fingerprint <file key> <language>` (or `--check-fingerprint <file key> <ref>` for a verdict), and give the stale copy the same English fingerprint as `site-content/`.
