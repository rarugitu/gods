---
name: find-image
description: Step 8 of the content chain, done before the English approval. The Image scout finds two or three public-domain images of a god in open museum and library collections, with full records, looks at each and ranks them, and stores the best that passes. Use as soon as the draft of a page stands.
---

# Find an image

> First run on 2026-12-24 for Zeus, Odin and Jupiter: about 15 to 30 minutes each, three agents side by side.

**Arguments:** `<pantheon>/<god>` to find candidates; `<pantheon>/<god> <number>` to store the candidate the session took.

**When:** the page names its image, and the fingerprint of an approval covers that name in every language. An image added after an approval makes it stale. So the image is chosen while the draft is checked, and stands on the sheet before the page is approved.

## Read

`CLAUDE.md` (rules 2, 6, 9, 10); `docs/PRD.md`, section 9; `docs/CONTENT-GUIDE.md`, section 14 and points 46 and 47 of section 17; `docs/CONTENT-FORMAT.md`, section 8, and `content/data/licences.yaml`; the page itself, for what its sources say of the god's looks and attributes. The form of a record: `tests/unit/fixtures/content/sample/content/images/testus-statue.yaml`.

## Part 1: candidates

1. **Where to look:** the open collections of museums and libraries, which publish a record with a licence for each object. Search Wikimedia Commons first: file names that end in the name of a museum lead to the holders, and only then do you know which hosts you need. The record and the file are taken from the institution that holds the work, because `origin` is the holder's page. A copy from Commons serves for looking, not for storing.

   | Holder                   | What works                                                                                                                                                                                                                                                                                                                                                                                                                                          |
   | ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
   | Metropolitan Museum      | `collectionapi.metmuseum.org/public/collection/v1.1/search` (the old `/v1/search` is gone) and `/v1/objects/<id>`; files on `images2.metmuseum.org`; at least 2 seconds between requests                                                                                                                                                                                                                                                            |
   | Art Institute of Chicago | `api.artic.edu`; files at `www.artic.edu/iiif/2/<image id>/full/<843, 1686 or 3000>,/0/default.jpg`, only with the header `AIC-User-Agent: <name>`; not every size exists for every work                                                                                                                                                                                                                                                            |
   | Cleveland Museum of Art  | `openaccess-api.clevelandart.org/api/artworks/<number>`; files on `openaccess-cdn.clevelandart.org`                                                                                                                                                                                                                                                                                                                                                 |
   | Rijksmuseum              | search `data.rijksmuseum.nl/search/collection?title=<word>` (or `description=`, `objectNumber=`), which gives only ids; record `id.rijksmuseum.nl/<id>` with the header `Accept: application/ld+json`; the page with the rights and, in `og:image`, the image id `www.rijksmuseum.nl/en/collection/<object number>`; files at `iiif.micr.io/<image id>/full/,4000/0/default.jpg`; a plain client name is enough (`curl -A museum-image-search/1.0`) |
   | Statens Museum for Kunst | its pages ask for a check that only a person passes: the owner opens them                                                                                                                                                                                                                                                                                                                                                                           |
   | Wikimedia Commons        | 10 to 15 seconds between requests, or it answers 429                                                                                                                                                                                                                                                                                                                                                                                                |

2. **Network.** Museum hosts are blocked in the sandbox until the owner allows them. Try only the hosts you need, with the address of a real file or record (`curl -s`, reading the body: a museum's own robot check also answers 403, and an allow does not help there; do not get around it). Collect all that the sandbox blocks, and end with one command for them all, in this form, with the name printed by `echo "$SANDBOX_NAME"` written in:

   ```
   sbx policy allow network \
     --sandbox <sandbox-name> \
     www.example.org,images.example.org
   ```

   Then wait, or, as an agent, finish the search with copies from Commons, mark what the holder still has to confirm, and put the command in your report. Do not work around a block. If the body of the 403 says `Blocked by local rule` or `Blocked by org policy`, an allow does not help: pass the message on.

3. **Test each work** against the eight points of the guide's checklist. The ones that fail most easily:
   - the licence of the **photograph or scan**, not only of the work: public domain or CC0, said on the holder's page. "Free to use with credit" does not qualify;
   - the work itself: its maker died in 1955 or earlier, and it was published in 1930 or earlier (the PRD's limits for books, section 8). _(applied to images: assumed)_
   - the **holder's record names the god** in its title or description. A tag alone, a title given by someone else, or your own reading of the figure does not count. If two fields of the record disagree, say so and rank the work lower;
   - the right pantheon: a Roman statue "of Jupiter" is not Zeus. If only a Roman copy of a Greek work exists, say so and rank the work lower.
4. **Look at it.** Download the file into a folder from `mktemp -d` and open it with the Read tool. Check: is the god the subject and easy to see; is it fit for the museum-gallery test (guide, section 1); does it survive being cut to the width of a phone; is there a frame, a scale or a watermark? Nothing may be cropped away, so a coin shown from both sides shows the god small. Does it contradict the page (an attribute, an eye)? None of these rules a work out; name each in the report and let it weigh in the ranking.
5. **Write the full record** of each candidate, in both languages, as the format wants it, in your scratch folder. Credit, title, maker and date follow the holder's record, with the guide's "BC" and "AD"; without a named maker, its culture and place stand there. Quote a bare year (`date: "1844"`). Try the records with `node tools/content/validate.ts --root <scratch copy of the project's content>`. The alt text says what is seen (guide, section 14).
6. Two or three candidates, the best first. If fewer pass, give fewer. **If none passes, stop there:** an AI image is allowed only then, its tool has not been chosen, and the owner decides (plan, section 7).

**Report of part 1:** per candidate: title, maker, date, holder; the address of the holder's page, where anyone can see it; licence, with the words of the record; what is seen; why it fits, and what speaks against it; your ranking with the reason; the record as YAML and the path of the file. Then what was searched, what failed and why, and the hosts that are blocked.

The session takes **the best candidate that passes: the first in the scout's ranking**, unless its own look at the image or the record shows a fault. It does not ask the owner (guide, section 17, "Standing rule"). A candidate passes only when the **holder's own page or record states the licence**, public domain or CC0, for the image: a copy on Commons, another site or a likely reading does not do. A candidate whose holder has not confirmed it is not taken while that is open; the next one that passes is.

## Part 2: storing the image

1. Store the file and its record in `content/images/`: `<id>.jpg` and `<id>.yaml`, with an id such as `zeus-<kind of work>-<holder>`. Take the largest size the holder offers, up to about 4,000 pixels on the long side, because the build makes the smaller ones. No `checked`, no `approvals`: a fresh Checker compares the record with the holder's page and the alt text with the picture, and stamps it (`pre-check`, then `language-check`, with `image:<id>`).
2. Set `image: <id>` in the page. If the page is already approved, stop first: this makes its approvals stale, and the session must know that the page has to be approved again.
3. Look at the stored file once more, and read the alt text beside it.

## Boundaries

Part 1 writes nothing in the repository. Part 2 writes the two files in `content/images/` and the one line in the page. No commits, no subagents, no new tools; an image is not retouched, cropped or recoloured.

## Must pass (part 2)

`node tools/content/validate.ts` without problems; `node tools/content/check.ts` with 0 errors and no `image-…` finding for this image, except `image-approval` until `record-approval` has run for the image. The image appears on both review sheets.

**Report of part 2:** the id, the size of the file, the checks, and the fingerprints the page has now.
