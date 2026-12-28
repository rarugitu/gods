# Content

Everything the site says, as data: one YAML file per page, holding every language of that page. The format is described in [`docs/CONTENT-FORMAT.md`](../docs/CONTENT-FORMAT.md); how pages are written is in [`docs/CONTENT-GUIDE.md`](../docs/CONTENT-GUIDE.md).

```
content/
  data/                     languages, pantheons, domains, kinds of relation and other lists,
                            and sources-page.yaml, the texts of the Sources page
  gods/<pantheon>/<id>.yaml god and group pages
  glossary/<id>.yaml        glossary entries
  images/<id>.yaml          image records, each with its image file next to it
  pages/<id>.yaml           plain pages: home, about, privacy, introductions, "not found"
  quizzes/<id>.yaml         quizzes: one for each mythology, and any across several
```

Check the format with `node tools/content/validate.ts` and the content with `node tools/content/check.ts`. The site and every tool read these files through `tools/lib/content.ts`.

`data/sources.yaml` says how a citation names each source in each language. Its work ids are those of the passage schemes (`sources/passages/schemes.json`), and a citation's `passage` is an address of the source's scheme ([`sources/PASSAGES.md`](../sources/PASSAGES.md)).

The texts of the site are under CC0, the code is under MIT, and the images have the licence their records name: [`LICENCES.md`](../LICENCES.md).

Statements about mythology come from the source library in `sources/`, never from memory. A text or an image is approved by the checks, once a separate checker has read it, found every statement supported and stamped it (`node tools/content/stamp.ts`), and all checks pass (`node tools/content/approve.ts <file key> <language>`); each approval says who gave it (`by: checks` or `by: owner`). After the release the public site shows a file only when it is approved in every language of the site, with its image.
