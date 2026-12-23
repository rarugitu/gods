# Content

Everything the site says, as data: one YAML file per page, holding every language of that page. The format is described in [`docs/CONTENT-FORMAT.md`](../docs/CONTENT-FORMAT.md); how pages are written is in [`docs/CONTENT-GUIDE.md`](../docs/CONTENT-GUIDE.md).

```
content/
  data/                     languages, pantheons, domains, kinds of relation and other lists
  gods/<pantheon>/<id>.yaml god and group pages
  glossary/<id>.yaml        glossary entries
  images/<id>.yaml          image records, each with its image file next to it
  pages/<id>.yaml           plain pages: home, about, privacy, introductions, "not found"
```

Check the format with `node tools/content/validate.ts`. The site and every tool read these files through `tools/lib/content.ts`.

Statements about mythology come from the source library in `sources/`, never from memory, and only the owner approves a text.
