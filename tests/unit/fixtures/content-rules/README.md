# Fixtures of the content rules

Test input for `tests/unit/content-rules*.test.ts`. **Everything here is invented**, like the sample it builds on (`../content/sample/`): the gods, the pantheons, the books and their text. Nothing in it is a statement about a real mythology or a real book.

Each folder is laid over a copy of `../content/sample/` by the tests; none is a project root on its own.

- `planned/` adds a fetch plan (`sources/fetch-plan.json`) to the sample. It names the four stored volumes and two more: `testament-2`, which is planned but not fetched, and `ballad-2`, a scan without recognised text.
- `quiz/` adds a quiz (`content/quizzes/testian.yaml`) of three questions about the sample gods, not judged by any checker yet. `tests/unit/content-quiz.test.ts` uses it too.
- `names/` adds the page `mockish/mockus`: a god with names of his own, tied by a relation to `testian/testia` and to a god who has no page yet. The rule about names of another pantheon is tried on it.
