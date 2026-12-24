---
name: find-image
description: Step 8 of the content chain, done before the English review. The Image scout finds two or three public-domain images of a god in open museum and library collections, with full records, looks at each, and stores the one the owner picks. Use as soon as the draft of a page stands.
---

# Find an image

> **Not tried yet.** This procedure was written from the guide and the PRD before the first image was looked for. Whoever runs it first reports what did not work, so that this file can be corrected.

**Arguments:** `<pantheon>/<god>` to find candidates; `<pantheon>/<god> <number>` to store the candidate the owner picked.

**When:** the page names its image, and the fingerprint of an approval covers that name in every language. An image added after an approval makes it stale. So the image is chosen while the draft is checked, and stands on the sheet the owner approves from.

## Read

`CLAUDE.md` (rules 2, 6, 9, 10); `docs/PRD.md`, section 9; `docs/CONTENT-GUIDE.md`, section 14 and points 46 and 47 of section 17; `docs/CONTENT-FORMAT.md`, section 8, and `content/data/licences.yaml`; the page itself, for what its sources say of the god's looks and attributes. The form of a record: `tests/unit/fixtures/content/sample/content/images/testus-statue.yaml`.

## Part 1: candidates

1. **Where to look:** the open collections of museums and libraries, which publish a record with a licence for each object. Wikimedia Commons helps to find a work; the record and the file are then taken from the institution that holds it, because `origin` is the holder's page.
2. **Network.** Museum hosts are blocked in the sandbox until the owner allows them. Try the hosts you need (`curl -sI https://<host>/`), collect all that answer 403, and end with one command for them all, in this form, with the name printed by `echo "$SANDBOX_NAME"` written in:

   ```
   sbx policy allow network \
     --sandbox <sandbox-name> \
     "www.example.org,images.example.org"
   ```

   Then wait. Do not work around a block. If the body of the 403 says `Blocked by local rule` or `Blocked by org policy`, an allow does not help: pass the message on.

3. **Test each work** against the eight points of the guide's checklist. The ones that fail most easily:
   - the licence of the **photograph or scan**, not only of the work: public domain or CC0, said on the holder's page. "Free to use with credit" does not qualify;
   - the work itself: its maker died in 1955 or earlier, and it was published in 1930 or earlier (the PRD's limits for books, section 8). _(applied to images: assumed)_
   - the **holder's record names the god**. A title given by someone else, or your own reading of the figure, does not count;
   - the right pantheon: a Roman statue "of Jupiter" is not Zeus. If only a Roman copy of a Greek work exists, say so and let the owner decide.
4. **Look at it.** Download the file into a folder from `mktemp -d` and open it with the Read tool. Check: is the god the subject and easy to see; is it fit for the museum-gallery test (guide, section 1); does it survive being cut to the width of a phone; is there a frame, a scale or a watermark?
5. **Write the full record** of each candidate, in both languages, as the format wants it, in your scratch folder. Credit, title, maker and date follow the holder's record. The alt text says what is seen (guide, section 14).
6. Two or three candidates, the best first. If fewer pass, give fewer. **If none passes, stop there:** an AI image is allowed only then, its tool has not been chosen, and the owner decides (plan, section 7).

**Report of part 1:** per candidate: title, maker, date, holder; the address of the holder's page, where the owner can see it; licence, with the words of the record; what is seen; why it fits, and what speaks against it; your recommendation; the record as YAML and the path of the file. Then what was searched, what failed and why, and the hosts that are blocked.

The session puts the choice to the owner as one question with the addresses. Only the owner picks.

## Part 2: the owner has picked

1. Store the file and its record in `content/images/`: `<id>.jpg` and `<id>.yaml`, with an id such as `zeus-<kind of work>-<holder>`. Take the largest size the holder offers, up to about 4,000 pixels on the long side, because the build makes the smaller ones. No `approvals`.
2. Set `image: <id>` in the page. If the page is already approved, stop first: this makes its approvals stale, and the session must have told the owner.
3. Look at the stored file once more, and read the alt text beside it.

## Boundaries

Part 1 writes nothing in the repository. Part 2 writes the two files in `content/images/` and the one line in the page. No commits, no subagents, no new tools; an image is not retouched, cropped or recoloured.

## Must pass (part 2)

`node tools/content/validate.ts` without problems; `node tools/content/check.ts` with 0 errors and no `image-…` finding for this image, except `image-approval` while it waits for the owner. The image appears on both review sheets.

**Report of part 2:** the id, the size of the file, the checks, and the fingerprints the page has now.
