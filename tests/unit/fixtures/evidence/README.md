# Fixtures of the evidence check

Test input for `tests/unit/evidence*.test.ts`. **Everything here is invented**, like the fixtures it builds on: the gods, the pantheons, the books and their text. Nothing in it is a statement about a real mythology or a real book.

Neither folder is a project root on its own; the tests lay each over a copy of other fixtures.

- `sample/` is laid over a copy of `../content/sample/` and of `../content-rules/planned/` (the fetch plan with a volume that is planned but not fetched, `testament-2`, and a scan without recognised text, `ballad-2`). It adds a gods list (`sources/names/gods.json`) and the evidence of one god: three files that pass the check, and the overview the tool writes from them (`evidence/testian/testus/index.md`, the golden file of the test). This root has no passage index, so addresses are not checked in it; the tests hand the check a passage index of their own where they need one.
- `bridge/` is laid over a root made of `../passages/` (its address schemes and page indexes as `sources/passages/`, its library as `sources/library/`) and of the data files of `../content/sample/`. It adds a sources list, the labels of its sources, a gods list and one evidence file whose addresses the real passage index confirms, with an original text beside the translation.
