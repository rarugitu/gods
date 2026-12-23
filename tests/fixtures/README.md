# Site fixtures

Test input for the checks and browser tests of the site (`tools/check/release-switch.ts`, `tests/browser/preview/`). **Everything here is invented**: the gods (Testus, Testia, Umbra, the Sample Sisters), the pantheons, the books and their text. Nothing in it is a statement about a real mythology or a real book, and its approvals are test data, not the owner's.

- `site-content/` is a small project root (`content/`, `docs/SOURCES.md`, `sources/library/`), grown from `tests/unit/fixtures/content/sample/`. It passes `node tools/content/validate.ts --root tests/fixtures/site-content`, and no approval in it is stale. The site is built from it with `NUMINA_CONTENT_ROOT`.
- `site-content-stale/` is laid over a copy of `site-content/` by the check. It holds one page whose English sentence was changed after its approval.
- `site-content-intro-only/` is laid over a copy of `site-content/` by the check. It holds an approved introduction to the Mockish pantheon, none of whose pages is public: the released build then has a page for that pantheon which shows the introduction and no empty list.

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

The fingerprints in the approvals are real. After a deliberate change to a fixture, print the new value with `node tools/content/validate.ts --root tests/fixtures/site-content --fingerprint <file key> <language>`.
