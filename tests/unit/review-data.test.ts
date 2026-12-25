// content/data/sources.yaml against the sources list and the passage schemes.
//
// A review sheet prints each citation as the site will print it, from
// content/data/sources.yaml. The passage tools name the same works in
// sources/passages/schemes.json. This test keeps the two in step: every
// difference is either gone or named in KNOWN below, with its reason.
//
// It also keeps the content guide in step with the code: the citation table
// of docs/CONTENT-GUIDE.md (section 11) shows, for the example address of
// every scheme, the line that the site prints.
// It reads files of the repository only; no network.

import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { parse } from "yaml";

import {
  citationParts,
  formatCitation,
  loadContent,
  restsOnOurTranslation,
} from "../../tools/lib/content.ts";
import type { Citation, CitationWords } from "../../tools/lib/content.ts";

const REPOSITORY = fileURLToPath(new URL("../../", import.meta.url));
const SCHEMES = join(REPOSITORY, "sources/passages/schemes.json");
const GUIDE = join(REPOSITORY, "docs/CONTENT-GUIDE.md");

interface Names {
  en: string;
  pl: string;
}

interface Scheme {
  source: string;
  original?: string;
  namesWork?: boolean;
  worksFrom?: string;
  delegates?: string;
  example: string;
  works?: { id: string; names: Names; levels?: { type?: string }[] }[];
}

interface SchemesFile {
  volumeNames: Record<string, Names>;
  schemes: Scheme[];
}

/**
 * Where content/data/sources.yaml knowingly differs from schemes.json, each
 * with its reason. A difference that is settled leaves this list; the test
 * fails for an entry that is no longer a difference.
 */
const KNOWN: Record<string, string> = {};

const model = loadContent(REPOSITORY);

function labelsOf(source: string) {
  const labels = model.sourceLabels.find((item) => item.id === source);
  assert.ok(labels, `content/data/sources.yaml has an entry for "${source}"`);
  return labels;
}

test("every source of the sources list has its citation forms, in every language", () => {
  const data = model.problems.filter((problem) =>
    problem.file.startsWith("content/data/"),
  );
  assert.deepEqual(data, [], "the data files pass the format check");
  assert.equal(model.sources.length, 37);
  assert.deepEqual(
    model.sourceLabels.map((item) => item.id).sort(),
    model.sources.map((item) => item.id).sort(),
  );
  const languages = model.languages.map((language) => language.code).sort();
  for (const labels of model.sourceLabels) {
    const texts = [
      labels.author,
      labels.title,
      ...Object.values(labels.works).map((work) => work.title),
    ].filter((text) => text !== undefined);
    assert.ok(texts.length > 0, labels.id);
    for (const text of texts) {
      assert.deepEqual(Object.keys(text).sort(), languages, labels.id);
    }
  }
  // A source in our own translation names no translator; the site marks it.
  for (const source of model.sources) {
    const group = model.sourceGroups.find((item) => item.id === source.group);
    if (group?.ourTranslation === true) {
      assert.equal(labelsOf(source.id).translator, undefined, source.id);
    }
  }
});

test(
  "the works of content/data/sources.yaml are the works of the passage schemes",
  {
    skip: existsSync(SCHEMES)
      ? false
      : "sources/passages/schemes.json is not there",
  },
  () => {
    const file = JSON.parse(readFileSync(SCHEMES, "utf8")) as SchemesFile;
    const used = new Set<string>();
    const known = (key: string): boolean => {
      if (KNOWN[key] === undefined) return false;
      used.add(key);
      return true;
    };
    assert.deepEqual(
      file.schemes.map((scheme) => scheme.source).sort(),
      model.sources.map((source) => source.id).sort(),
      "one scheme per source",
    );
    for (const scheme of file.schemes) {
      const labels = labelsOf(scheme.source);
      const works = Object.fromEntries(
        Object.entries(labels.works).map(([id, work]) => [id, work.title]),
      );
      if (scheme.worksFrom === "volumes") {
        // Notes are addressed by the volume they stand in.
        assert.deepEqual(works, file.volumeNames, scheme.source);
        continue;
      }
      if (scheme.delegates === "sources") {
        // An original is cited as the translated work.
        const translated = Object.fromEntries(
          file.schemes
            .filter((other) => other.original !== undefined)
            .flatMap((other) => other.works ?? [])
            .map((work) => [work.id, work.names]),
        );
        assert.deepEqual(works, translated, scheme.source);
        continue;
      }
      const schemeWorks = scheme.works ?? [];
      const only = schemeWorks.length === 1 ? schemeWorks[0] : undefined;
      if (only !== undefined && scheme.namesWork !== true) {
        // One work: the entry has a title and no works.
        assert.deepEqual(works, {}, scheme.source);
        if (!known(scheme.source)) {
          assert.deepEqual(labels.title, only.names, scheme.source);
        } else {
          assert.notDeepEqual(
            labels.title,
            only.names,
            `${scheme.source}: no longer differs; remove it from KNOWN`,
          );
        }
        continue;
      }
      if (known(scheme.source)) {
        assert.notDeepEqual(
          Object.keys(works),
          schemeWorks.map((work) => work.id),
          `${scheme.source}: no longer differs; remove it from KNOWN`,
        );
        continue;
      }
      assert.deepEqual(
        Object.keys(works),
        schemeWorks.map((work) => work.id),
        `${scheme.source}: the same works, in the same order`,
      );
      for (const work of schemeWorks) {
        const key = `${scheme.source}/${work.id}`;
        if (known(key)) {
          assert.notDeepEqual(
            works[work.id],
            work.names,
            `${key}: no longer differs; remove it from KNOWN`,
          );
        } else {
          assert.deepEqual(works[work.id], work.names, key);
        }
      }
    }
    assert.deepEqual(
      Object.keys(KNOWN).filter((key) => !used.has(key)),
      [],
      "every known difference is still a difference",
    );
  },
);

/**
 * What the site prints for the example address of each scheme: English, then
 * Polish. A statement with this one citation is printed so in the notes of a
 * page. The guide's table of citations (section 11) repeats these lines.
 *
 * "~" stands for a no-break space: a word and its number share a line. The
 * guide is written with plain spaces.
 */
const PRINTED: Record<string, [string, string]> = {
  hesiod: [
    "Hesiod, *Theogony* 453–506, trans. Evelyn-White",
    "Hezjod, *Teogonia* 453–506, przeł. Evelyn-White (ang.)",
  ],
  iliad: [
    "Homer, *Iliad* 1.1–7, trans. Murray",
    "Homer, *Iliada* 1.1–7, przeł. Murray (ang.)",
  ],
  iliada: [
    "Homer, *Iliada*, book~1, lines~22–47, trans. Dmochowski (Polish)",
    "Homer, *Iliada*, ks.~1, w.~22–47, przeł. Dmochowski",
  ],
  odyssey: [
    "Homer, *Odyssey* 1.1–7, trans. Murray",
    "Homer, *Odyseja* 1.1–7, przeł. Murray (ang.)",
  ],
  odyseja: [
    "Homer, *Odyseja*, book~11, p.~284, trans. Siemieński (Polish)",
    "Homer, *Odyseja*, pieśń~11, s.~284, przeł. Siemieński",
  ],
  "homeric-hymns": [
    "*Homeric Hymns* 2.1–3, trans. Evelyn-White",
    "*Hymny homeryckie* 2.1–3, przeł. Evelyn-White (ang.)",
  ],
  apollodorus: [
    "Apollodorus, *The Library* 1.6.1–3, trans. Frazer",
    "Apollodoros, *Biblioteka* 1.6.1–3, przeł. Frazer (ang.)",
  ],
  aeneid: [
    "Virgil, *Aeneid* 1.1–7, trans. Fairclough",
    "Wergiliusz, *Eneida* 1.1–7, przeł. Fairclough (ang.)",
  ],
  eneida: [
    "Virgil, *Eneida*, book~1, lines~90–94, trans. Dmochowski (Polish)",
    "Wergiliusz, *Eneida*, ks.~1, w.~90–94, przeł. Dmochowski",
  ],
  fasti: [
    "Ovid, *Fasti* 1.1–7, trans. Frazer",
    "Owidiusz, *Fasti* 1.1–7, przeł. Frazer (ang.)",
  ],
  metamorphoses: [
    "Ovid, *Metamorphoses* 1.1–7, trans. Miller",
    "Owidiusz, *Metamorfozy* 1.1–7, przeł. Miller (ang.)",
  ],
  przemiany: [
    "Ovid, *Przemiany*, book~1, lines~105–112, trans. Kiciński (Polish)",
    "Owidiusz, *Przemiany*, ks.~1, w.~105–112, przeł. Kiciński",
  ],
  livy: [
    "Livy, *History of Rome* 1.4.2, trans. Foster",
    "Liwiusz, *Dzieje Rzymu* 1.4.2, przeł. Foster (ang.)",
  ],
  "poetic-edda": [
    "*Poetic Edda*, Voluspo 45–46, trans. Bellows",
    "*Edda poetycka*, Voluspo 45–46, przeł. Bellows (ang.)",
  ],
  "prose-edda": [
    "Snorri Sturluson, *Prose Edda*, The Fooling of Gylfe 20–22, trans. Anderson",
    "Snorri Sturluson, *Edda prozaiczna*, The Fooling of Gylfe 20–22, przeł. Anderson (ang.)",
  ],
  "edda-lelewel": [
    "*Edda (1828)*, p.~45, trans. Brodziński (Polish)",
    "*Edda (1828)*, s.~45, przeł. Brodziński",
  ],
  saxo: [
    "Saxo Grammaticus, *Danish History*, book~2, p.~54, trans. Elton",
    "Saxo Gramatyk, *Gesta Danorum*, ks.~2, s.~54, przeł. Elton (ang.)",
  ],
  heimskringla: [
    "Snorri Sturluson, *Heimskringla*, Ynglinga Saga 4, trans. Laing",
    "Snorri Sturluson, *Heimskringla*, Saga o Ynglingach 4, przeł. Laing (ang.)",
  ],
  "book-of-the-dead": [
    "*The Book of the Dead*, ch.~125, p.~360, trans. Budge",
    "*Księga Umarłych*, rozdz.~125, s.~360, przeł. Budge (ang.)",
  ],
  "book-of-the-dead-renouf": [
    "*The Egyptian Book of the Dead*, ch.~17, p.~35, trans. Renouf",
    "*Egipska Księga Umarłych*, rozdz.~17, s.~35, przeł. Renouf (ang.)",
  ],
  "legends-of-the-gods": [
    "*Legends of the Gods*, p.~43, trans. Budge",
    "*Legends of the Gods*, s.~43, przeł. Budge (ang.)",
  ],
  "egipt-starozytny": [
    "*Egipt starożytny*, p.~8, trans. Śmieszek (Polish)",
    "*Egipt starożytny*, s.~8, przeł. Śmieszek",
  ],
  "isis-and-osiris": [
    "Plutarch, *On Isis and Osiris* 12, trans. Mead",
    "Plutarch, *O Izydzie i Ozyrysie* 12, przeł. Mead (ang.)",
  ],
  "golden-ass": [
    "Apuleius, *The Golden Ass* 11.5, trans. Adlington",
    "Apulejusz, *Złoty osioł* 11.5, przeł. Adlington (ang.)",
  ],
  herodotus: [
    "Herodotus, *History* 2.42, trans. Macaulay",
    "Herodot, *Dzieje* 2.42, przeł. Macaulay (ang.)",
  ],
  herodot: [
    "Herodotus, *Dzieje* 2.42, trans. Bronikowski (Polish)",
    "Herodot, *Dzieje* 2.42, przeł. Bronikowski",
  ],
  diodorus: [
    "Diodorus, *Historical Library*, book~1, p.~20, trans. Booth",
    "Diodor, *Biblioteka historyczna*, ks.~1, s.~20, przeł. Booth (ang.)",
  ],
  "edition-notes": [
    "*Iliada (Dmochowski), vol. 3*, p.~159",
    "*Iliada (Dmochowski), t. 3*, s.~159",
  ],
  smith: [
    "Smith, *Dictionary of Greek and Roman Biography and Mythology*, s.v.~Zeus",
    "Smith, *Dictionary of Greek and Roman Biography and Mythology*, hasło~Zeus",
  ],
  bulfinch: [
    "Bulfinch, *The Age of Fable*, ch.~3, p.~40",
    "Bulfinch, *The Age of Fable*, rozdz.~3, s.~40",
  ],
  "gods-of-the-egyptians": [
    "Budge, *The Gods of the Egyptians, vol. 2*, p.~114",
    "Budge, *The Gods of the Egyptians, t. 2*, s.~114",
  ],
  breasted: [
    "Breasted, *Development of Religion and Thought in Ancient Egypt*, p.~30",
    "Breasted, *Development of Religion and Thought in Ancient Egypt*, s.~30",
  ],
  mueller: [
    "Müller, *Egyptian Mythology*, p.~92",
    "Müller, *Egyptian Mythology*, s.~92",
  ],
  swiecicki: [
    "Święcicki, *Historya literatury babilońsko-assyryjskiej i egipskiej*, p.~300",
    "Święcicki, *Historia literatury babilońsko-asyryjskiej i egipskiej*, s.~300",
  ],
  originals: [
    "*Przemiany* 1.76–88 (our translation)",
    "*Przemiany* 1.76–88 (przekład własny)",
  ],
  hyginus: [
    "Hyginus, *Fabulae*, fab.~139, p.~17 (our translation)",
    "Hyginus, *Fabulae*, fab.~139, s.~17 (przekład własny)",
  ],
  "juengere-edda": [
    "Snorri Sturluson, *Die jüngere Edda*, Gylfis Betörung 26 (our translation)",
    "Snorri Sturluson, *Die jüngere Edda*, Gylfis Betörung 26 (przekład własny)",
  ],
};

interface IndexFile {
  volume: string;
  people: Record<string, string>;
  parts: {
    id: string;
    kind: string;
    source?: string;
    work?: string;
    side?: string;
    translator?: string;
    division?: (number | string)[];
    spans?: [number, ...(number | string)[]][];
    entries?: unknown;
  }[];
}

/**
 * Places where a citation names one translator although the page holds the
 * text of two, by a decision of the owner.
 */
const DECIDED: Record<string, string> = {
  // Poem VI ends and poem VII, which is Lelewel's, begins on page 45. The
  // owner, 2026-12-23: a quote from pages 33–45 names Brodziński
  // (docs/CONTENT-GUIDE.md, section 17, point 27).
  "edda-lelewel ed-1828 p. 45": "Brodziński",
};

test("a citation prints the translator that the passage index records for the passage", () => {
  const file = JSON.parse(readFileSync(SCHEMES, "utf8")) as SchemesFile;
  const folder = join(REPOSITORY, "sources/passages/index");
  let compared = 0;
  const seen = new Map<string, Set<string>>();
  for (const name of readdirSync(folder).sort()) {
    const index = JSON.parse(
      readFileSync(join(folder, name), "utf8"),
    ) as IndexFile;
    for (const part of index.parts) {
      if (part.kind !== "text" || part.translator === undefined) continue;
      if (part.source === undefined || part.spans === undefined) continue;
      if (part.side === "original") continue;
      const labels = labelsOf(part.source);
      if (labels.translator === undefined) continue;
      const recorded = index.people[part.translator];
      assert.ok(recorded, `${name}: ${part.translator}`);
      const scheme = file.schemes.find((item) => item.source === part.source);
      const works = scheme?.works ?? [];
      const work = works.find((item) => item.id === part.work) ?? works[0];
      const levels = work?.levels ?? [];
      const paged = levels[levels.length - 1]?.type === "page";
      const upper = (part.division ?? []).join(".");
      for (const [, first, last] of part.spans) {
        for (const value of [first, last]) {
          const passage = paged
            ? `${upper === "" ? "" : `${upper} `}p. ${value}`
            : `${upper === "" ? "" : `${upper}.`}${value}`;
          const cite: Citation = {
            source: part.source,
            passage,
            volume: index.volume,
            pages: [0],
            ...(part.work === undefined ? {} : { work: part.work }),
          };
          const printed = citationParts(model, cite, "en").translator;
          assert.ok(printed !== undefined);
          const key = [part.source, part.work, passage]
            .filter((word) => word !== undefined)
            .join(" ");
          compared += 1;
          const names = seen.get(part.source) ?? new Set();
          seen.set(part.source, names.add(printed));
          if (DECIDED[key] !== undefined) {
            assert.equal(printed, DECIDED[key], key);
          } else {
            assert.ok(
              recorded.includes(printed),
              `${key}: the citation prints "${printed}", the index of ${index.volume} records "${recorded}"`,
            );
          }
        }
      }
    }
  }
  assert.ok(compared > 1000, `${compared} places compared`);
  assert.deepEqual(
    [...(seen.get("eneida") ?? [])],
    ["Dmochowski", "Jakubowski"],
  );
  assert.deepEqual(
    [...(seen.get("edda-lelewel") ?? [])],
    ["Lelewel", "Brodziński"],
  );
});

test("every translation has the language that the sources list gives it", () => {
  // The fifth column of the ranked list, read here on its own.
  const listed = new Map(
    [
      ...readFileSync(join(REPOSITORY, "docs/SOURCES.md"), "utf8").matchAll(
        /^\| \d+ \| `([a-z-]+)` \| [ABC] \| [^|]+ \| ([^|]+) \|/gmu,
      ),
    ].map((row) => [row[1], row[2]]),
  );
  const names: Record<string, string> = { en: "English", pl: "Polish" };
  let compared = 0;
  for (const { id } of model.sources) {
    const labels = model.sourceLabels.find((item) => item.id === id);
    if (labels?.translator === undefined) {
      assert.equal(labels?.language, undefined, id);
      continue;
    }
    assert.equal(names[labels.language ?? ""], listed.get(id), id);
    compared += 1;
  }
  assert.equal(compared, 27);
});

test("the Sources page explains the marks that the pages print", () => {
  const page = model.sourcesPage;
  assert.ok(page !== null);
  for (const lang of ["en", "pl"]) {
    const texts = parse(
      readFileSync(join(REPOSITORY, "src/i18n", `${lang}.yaml`), "utf8"),
    ) as { notes: { ourTranslation: string; ourQuote: string } };
    const words = JSON.stringify(page.notes).replaceAll("\\n", " ");
    const [open, close] = lang === "pl" ? ["„", "”"] : ["“", "”"];
    for (const mark of [texts.notes.ourTranslation, texts.notes.ourQuote]) {
      assert.ok(words.includes(`${open}${mark}${close}`), `${lang}: ${mark}`);
    }
  }
});

/** The words a page prints around a citation, from the site's interface texts. */
function wordsOf(lang: string): CitationWords & { ours: string } {
  const texts = parse(
    readFileSync(join(REPOSITORY, "src/i18n", `${lang}.yaml`), "utf8"),
  ) as { notes: CitationWords & { ourTranslation: string } };
  return {
    translatedBy: texts.notes.translatedBy,
    languages: texts.notes.languages ?? {},
    ours: texts.notes.ourTranslation,
  };
}

/** The citation that a content file holds for an address of a scheme. */
function citationOf(scheme: Scheme, address: string): Citation {
  const named =
    scheme.delegates === "sources" ||
    scheme.worksFrom === "volumes" ||
    scheme.namesWork === true ||
    (scheme.works ?? []).length > 1;
  const at = address.indexOf(" ");
  const place = { volume: "any", pages: [0] };
  return named && at > 0
    ? {
        source: scheme.source,
        work: address.slice(0, at),
        passage: address.slice(at + 1),
        ...place,
      }
    : { source: scheme.source, passage: address, ...place };
}

test(
  "the guide's table of citations shows what the site prints for each scheme's example",
  {
    skip: existsSync(SCHEMES)
      ? false
      : "sources/passages/schemes.json is not there",
  },
  () => {
    const file = JSON.parse(readFileSync(SCHEMES, "utf8")) as SchemesFile;
    const guide = readFileSync(GUIDE, "utf8");
    assert.deepEqual(
      Object.keys(PRINTED).sort(),
      file.schemes.map((scheme) => scheme.source).sort(),
      "one printed line per scheme",
    );
    for (const scheme of file.schemes) {
      const cite = citationOf(scheme, scheme.example);
      const expected = PRINTED[scheme.source];
      assert.ok(expected);
      for (const [index, lang] of ["en", "pl"].entries()) {
        const words = wordsOf(lang);
        const printed = formatCitation(
          citationParts(model, cite, lang),
          words,
          restsOnOurTranslation(model, [cite]) ? words.ours : undefined,
        );
        assert.equal(
          printed.replaceAll("\u00a0", "~"),
          expected[index],
          `${scheme.source}, ${lang}`,
        );
        const written = printed.replaceAll("\u00a0", " ");
        assert.ok(
          guide.includes(`\`${scheme.example}\``),
          `docs/CONTENT-GUIDE.md, section 11, gives the example address of ${scheme.source}: ${scheme.example}`,
        );
        assert.ok(
          guide.includes(written),
          `docs/CONTENT-GUIDE.md, section 11, shows what the site prints for ${scheme.source} in "${lang}": ${written}`,
        );
      }
    }
  },
);
