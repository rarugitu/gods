import assert from "node:assert/strict";
import { test } from "node:test";

import { norsePiecesLayout } from "../../tools/lib/passages-modes/layout-norse-pieces.ts";
import { MODES } from "../../tools/lib/passages-modes/registry.ts";
import {
  testContext,
  testPages,
} from "../../tools/lib/passages-modes/testing.ts";

// A volume shaped like a translation of the Poetic Edda: each poem under
// its heading, with an introductory note by the translator before it, the
// stanzas numbered, notes at the foot; between two poems a short piece in
// prose that is cited by page. All sentences are invented.

const stanza = (n: number, word: string): string =>
  `${n}. ${word} I ask of the ancient ones,\nOf high and low in the halls of old;\nThe ${word.toLowerCase()} tale as I heard it told,\nOf days long gone and deeds of men.`;
const prose =
  "The king had three sons, and the eldest of them was the foremost\nin all things; he went to the land of the Franks and fell there.";

const pages = testPages(
  [
    // 0: the heading and the introductory note of the first poem.
    "THE SONG OF THE WISE WOMAN\n\nIntroductory Note\n\nThis poem stands first in the old book, and it is the best known\nof them all. The speaker is a wise woman whom the god has called up.",
    // 1: the poem opens.
    `Poetic Edda\n\n${stanza(1, "Hearing")}\n\n${stanza(2, "Memory")}\n\n1. A request for silence, as in other poems of the kind.`,
    // 2: it ends.
    `The Song of the Wise Woman\n\n${stanza(3, "Giants")}`,
    // 3: a piece in prose, without numbers.
    `OF THE DEATH OF THE KING'S SON\n\n${prose}`,
    // 4: the second poem, without an introductory note.
    `THE SONG OF THE HIGH ONE\n\n${stanza(1, "Counsel")}\n\n${stanza(2, "Guests")}`,
  ],
  { printed: ["1", "2", "3", "4", "5"] },
);

const block = {
  source: "edda",
  layout: "norse-pieces",
  numbers: "norse-opening",
  openingNotes: true,
  translator: "smith",
  intro: { title: "{title}: Introductory Note", by: "smith" },
  footnotes: { title: "{title}: notes", by: "smith" },
  pieces: [
    {
      id: "wise-woman",
      work: "wise-woman",
      title: "The Song of the Wise Woman",
      pages: [0, 2],
      head: "WISE WOMAN",
      intro: [0, 0],
      last: 3,
    },
    {
      id: "kings-son",
      work: "kings-son",
      title: "Of the Death of the King's Son",
      pages: [3, 3],
      head: "DEATH",
      numbers: "norse-printed-page",
    },
    {
      id: "high-one",
      work: "high-one",
      division: [2],
      title: "The Song of the High One",
      pages: [4, 4],
      head: "HIGH ONE",
      last: 2,
    },
  ],
};

const build = (raw: Record<string, unknown>, from = pages) =>
  norsePiecesLayout.read(raw, "test", MODES).build(testContext(from), "edda");

test("norse-pieces: a text part for each piece, with its note and footnotes", () => {
  const parts = build(block);
  assert.deepEqual(
    parts.map((part) => [part.id, part.kind, part.pages]),
    [
      ["wise-woman-introduction", "notes", [0, 0]],
      ["wise-woman", "text", [1, 2]],
      ["wise-woman-notes", "notes", [1, 2]],
      ["kings-son", "text", [3, 3]],
      ["kings-son-notes", "notes", [3, 3]],
      ["high-one", "text", [4, 4]],
      ["high-one-notes", "notes", [4, 4]],
    ],
  );
  const [intro, poem, notes, proseAt, , second] = parts;
  assert.equal(intro?.title, "The Song of the Wise Woman: Introductory Note");
  assert.equal(intro?.role, "introduction");
  assert.equal(intro?.by, "smith");
  assert.deepEqual(poem?.spans, [
    [1, 1, 2],
    [2, 3, 3],
  ]);
  assert.equal(poem?.source, "edda");
  assert.equal(poem?.work, "wise-woman");
  assert.equal(poem?.side, "translation");
  assert.equal(poem?.translator, "smith");
  assert.equal(poem?.division, undefined);
  assert.equal(notes?.role, "notes");
  assert.equal(notes?.title, "The Song of the Wise Woman: notes");
  // The piece in prose is numbered by its own mode: the printed page.
  assert.deepEqual(proseAt?.spans, [[3, 4, 4]]);
  assert.deepEqual(second?.division, [2]);
  assert.deepEqual(second?.spans, [[4, 1, 2]]);
});

test("norse-pieces: without notes, translator or work only the text parts are made", () => {
  const plain = {
    source: "edda",
    layout: "norse-pieces",
    numbers: "norse-opening",
    pieces: [{ id: "high-one", title: "The High One", pages: [4, 4] }],
  };
  const parts = build(plain);
  assert.equal(parts.length, 1);
  assert.equal(parts[0]?.work, undefined);
  assert.equal(parts[0]?.translator, undefined);
  // "text" says where the text of the work starts inside the piece.
  const later = build({
    ...plain,
    pieces: [{ id: "wise-woman", title: "Song", pages: [0, 2], text: 2 }],
  });
  assert.deepEqual(later[0]?.pages, [2, 2]);
});

test("norse-pieces: the heading must stand at the top of the first page", () => {
  const moved = {
    ...block,
    pieces: block.pieces.map((piece) =>
      piece.id === "high-one" ? { ...piece, pages: [3, 4] } : piece,
    ),
  };
  assert.throws(
    () => build({ ...moved, pieces: moved.pieces.slice(2) }),
    /piece "high-one" should open on scan page 3 with the heading "HIGH ONE"/,
  );
  // Where notes of the margin are recognised before the heading, the
  // profile says in how many lines to look.
  const margin = testPages([
    `SAGA I.\nChapter\nI.\nOf the\nland.\nThe first\nking.\nTHE SAGA OF THE KINGS\n\n${stanza(1, "Hearing")}`,
  ]);
  const saga = {
    source: "edda",
    layout: "norse-pieces",
    numbers: "norse-opening",
    pieces: [{ id: "saga", title: "Saga", pages: [0, 0], head: "KINGS" }],
  };
  assert.throws(() => build(saga, margin), /with the heading "KINGS"/);
  assert.equal(build({ ...saga, headWithin: 10 }, margin).length, 1);
});

test("norse-pieces: the numbering must end where the profile says", () => {
  const short = {
    ...block,
    pieces: [{ ...block.pieces[0], last: 4 }],
  };
  assert.throws(
    () => build(short),
    /piece "wise-woman" should end at number 4, but the numbering of scan pages 1–2 ends at 3/,
  );
});

test("norse-pieces: what the layout refuses in a profile", () => {
  const read = (raw: Record<string, unknown>) =>
    norsePiecesLayout.read(raw, "test", MODES);
  const one = { id: "a", title: "A", pages: [0, 1] };
  const base = {
    source: "edda",
    layout: "norse-pieces",
    numbers: "norse-opening",
  };
  assert.throws(() => read({ ...base }), /needs a list of "pieces"/);
  assert.throws(
    () => read({ ...base, pieces: [{ title: "A", pages: [0, 1] }] }),
    /every piece needs an "id"/,
  );
  assert.throws(
    () => read({ ...base, pieces: [{ ...one, id: "Not Good" }] }),
    /small letters, digits and hyphens/,
  );
  assert.throws(
    () => read({ ...base, pieces: [{ ...one, pages: [3, 1] }] }),
    /"pages" must be \[first, last\]/,
  );
  assert.throws(
    () => read({ ...base, pieces: [{ ...one, stanzas: 3 }] }),
    /unknown keys: stanzas/,
  );
  assert.throws(
    () => read({ source: "edda", layout: "norse-pieces", pieces: [one] }),
    /no numbering mode/,
  );
  assert.throws(
    () => read({ ...base, pieces: [one, one] }),
    /two pieces have the id "a"/,
  );
  assert.throws(
    () =>
      read({
        ...base,
        pieces: [
          { id: "b", title: "B", pages: [2, 5] },
          { id: "a", title: "A", pages: [3, 6] },
        ],
      }),
    /the pieces must be in page order/,
  );
  // An introductory note needs its title, and starts the piece.
  assert.throws(
    () => read({ ...base, pieces: [{ ...one, intro: [0, 0] }] }),
    /the block needs "intro"/,
  );
  assert.throws(
    () =>
      read({
        ...base,
        intro: { title: "Note" },
        pieces: [{ ...one, intro: [1, 1] }],
      }),
    /from the first page of the piece/,
  );
  // Keys that neither the layout nor the numbering modes know.
  assert.throws(
    () => read({ ...base, chapterMaxGap: 2, pieces: [one] }),
    /know: chapterMaxGap/,
  );
  assert.throws(
    () => read({ ...base, headWithin: 0, pieces: [one] }),
    /"headWithin" must be a number from 1/,
  );
  // A piece that names a scan page the volume does not have.
  assert.throws(
    () => build({ ...base, pieces: [{ id: "a", title: "A", pages: [4, 9] }] }),
    /names scan page 9, which does not exist/,
  );
  assert.equal(MODES.layout("norse-pieces", "test"), norsePiecesLayout);
});
