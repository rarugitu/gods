import assert from "node:assert/strict";
import {
  cpSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

import { verifyChecksums } from "../../tools/lib/library.ts";
import {
  NamesError,
  clearNameMapCache,
  defaultLanguages,
  expandEntry,
  findGod,
  formsFor,
  godsOnPage,
  isDoubtful,
  loadGods,
  loadNameMap,
  validateNameMap,
} from "../../tools/lib/names.ts";
import type { NameHit, NamesOptions } from "../../tools/lib/names.ts";
import {
  coverage,
  drawSample,
  markPage,
  nearMisses,
  sampleHits,
  stats,
  verifyNameMap,
} from "../../tools/lib/names-check.ts";

const FIXTURE = fileURLToPath(new URL("./fixtures/names/", import.meta.url));
const OPTIONS: NamesOptions = {
  namesRoot: join(FIXTURE, "map"),
  libraryRoot: join(FIXTURE, "library"),
  sourcesPath: join(FIXTURE, "SOURCES.md"),
  planPath: join(FIXTURE, "fetch-plan.json"),
};

const temporary: string[] = [];
after(() => {
  for (const folder of temporary)
    rmSync(folder, { recursive: true, force: true });
});

type Json = Record<string, unknown>;

/** A copy of the fixture map with one file changed. */
function changedMap(file: string, change: (map: Json) => void): NamesOptions {
  const folder = mkdtempSync(join(tmpdir(), "numina-names-"));
  temporary.push(folder);
  cpSync(join(FIXTURE, "map"), folder, { recursive: true });
  const path = join(folder, file);
  const map = JSON.parse(readFileSync(path, "utf8")) as Json;
  change(map);
  writeFileSync(path, JSON.stringify(map, null, 2));
  clearNameMapCache();
  return { ...OPTIONS, namesRoot: folder };
}

function godsOf(map: Json): Record<string, Json> {
  return map["gods"] as Record<string, Json>;
}

function formsOf(map: Json, god: string): Json[] {
  return godsOf(map)[god]?.["forms"] as Json[];
}

/** "volume:page:line matched" for each hit, in the order returned. */
function brief(hits: readonly NameHit[]): string[] {
  return hits.map(
    (h) => `${h.volume}:${h.page}:${h.line} ${h.matched.replace(/\n/g, "⏎")}`,
  );
}

function hitOf(hits: readonly NameHit[], matched: string): NameHit {
  const hit = hits.find((h) => h.matched === matched);
  assert.ok(
    hit,
    `no hit for ${JSON.stringify(matched)} among ${brief(hits).join(", ")}`,
  );
  return hit;
}

test("the fixture library is whole and the fixture map is valid", () => {
  assert.deepEqual(verifyChecksums({ root: OPTIONS.libraryRoot }), []);
  assert.deepEqual(validateNameMap(OPTIONS), []);
  const map = loadNameMap(OPTIONS);
  assert.deepEqual([...map.sources.keys()], ["alpha", "beta"]);
  assert.equal(loadGods(OPTIONS).length, 9);
});

test("a stem with endings stands for each inflected form", () => {
  assert.deepEqual(expandEntry({ stem: "Zews", endings: ["", "a", "ie"] }), [
    "Zews",
    "Zewsa",
    "Zewsie",
  ]);
  assert.deepEqual(expandEntry({ form: "ojciec bogów" }), ["ojciec bogów"]);
  const words = formsFor("greek/zeus", "alpha", OPTIONS).map((f) => f.word);
  assert.deepEqual(words, [
    "Zews",
    "Zewsa",
    "Zewsie",
    "Jowisz",
    "Kronion",
    "ojciec bogów",
    "Zcws",
  ]);
});

test("inflected forms are found, in book order, with page, line and context", () => {
  const hits = findGod("greek/zeus", {
    ...OPTIONS,
    volumes: ["alpha-1"],
    page: 2,
  });
  assert.deepEqual(brief(hits), [
    "alpha-1:2:1 Zews",
    "alpha-1:2:2 Zewsie",
    "alpha-1:2:2 Zewsa",
    "alpha-1:2:4 Kro¬⏎nion",
    "alpha-1:2:5 ojciec⏎bogów",
    "alpha-1:2:6 ZEWS",
  ]);
  const first = hits[0];
  assert.ok(first);
  assert.equal(first.source, "alpha");
  assert.equal(first.printed, "3");
  assert.equal(first.lang, "pl");
  assert.equal(first.content, "text");
  assert.equal(first.column, 1);
  assert.equal(first.offset, 0);
  assert.equal(first.form, "Zews");
  assert.equal(first.kind, "name");
  assert.equal(first.lineStart, true);
  assert.deepEqual(first.flags, []);
  assert.equal(
    first.context,
    "Zews gromowładny siedział na Olimpie,\na przy Zewsie Hera, żona Zewsa.",
  );
  assert.equal(hitOf(hits, "Zewsa").form, "Zewsa");
  assert.equal(
    hitOf(hits, "ZEWS").form,
    "Zews",
    "a word in capitals is the same form",
  );
  assert.equal(hitOf(hits, "Kro¬\nnion").kind, "epithet");
  // More context on request.
  const wide = findGod("greek/zeus", {
    ...OPTIONS,
    volumes: ["alpha-1"],
    page: 2,
    contextLines: 0,
  });
  assert.equal(wide[0]?.context, "Zews gromowładny siedział na Olimpie,");
});

test("only whole words match: a longer word that starts with a form is not a hit", () => {
  const hits = findGod("greek/zeus", {
    ...OPTIONS,
    volumes: ["alpha-1"],
    page: 2,
  });
  assert.ok(
    !hits.some((h) => h.line === 3),
    "Zewsik and Zewsowie are other words",
  );
  const athena = findGod("greek/athena", {
    ...OPTIONS,
    volumes: ["alpha-1"],
    page: 2,
  });
  assert.ok(!athena.some((h) => h.matched.startsWith("Atenach")));
  // A form can ask for a prefix match instead.
  const juno = findGod("roman/juno", { ...OPTIONS, sources: ["beta"] });
  assert.deepEqual(brief(juno), [
    "beta-1:0:1 Juno",
    "beta-1:0:2 Juno",
    "beta-1:0:2 Junonia",
  ]);
  assert.deepEqual(hitOf(juno, "Junonia").flags, ["unsure"]);
});

test("the case of the first letter counts unless the form says otherwise", () => {
  const athena = findGod("greek/athena", {
    ...OPTIONS,
    volumes: ["alpha-1"],
    page: 2,
  });
  // "sowiooka" has case "initial": both "sowiooka" and "Sowiooka".
  assert.deepEqual(
    athena.filter((h) => h.form === "sowiooka").map((h) => h.matched),
    ["sowiooka", "Sowiooka"],
  );
  // "ojciec bogów" has the default: "Ojciec bogów" would not match, "ojciec" in
  // the middle of the last line of page 3 stands without "bogów" and is no hit.
  const zeus = findGod("greek/zeus", {
    ...OPTIONS,
    volumes: ["alpha-1"],
    page: 3,
  });
  assert.ok(!zeus.some((h) => h.matched.startsWith("ojciec")));
});

test("a name cut by a line-end hyphen is found as one word", () => {
  const zeus = findGod("greek/zeus", {
    ...OPTIONS,
    volumes: ["alpha-1"],
    page: 2,
  });
  const kronion = hitOf(zeus, "Kro¬\nnion");
  assert.equal(kronion.form, "Kronion");
  assert.equal(kronion.line, 4);
  assert.deepEqual(kronion.flags, []);
  const athena = findGod("greek/athena", {
    ...OPTIONS,
    volumes: ["alpha-1"],
    page: 2,
  });
  assert.equal(hitOf(athena, "Ate-\nny").form, "Ateny");
  // A phrase may run over a line break.
  assert.equal(hitOf(zeus, "ojciec\nbogów").form, "ojciec bogów");
});

test("a form next to a line-end hyphen that joins it to more letters is flagged", () => {
  const zeus = findGod("greek/zeus", {
    ...OPTIONS,
    volumes: ["alpha-1"],
    page: 3,
  });
  const pieces = zeus.filter((h) => h.matched === "Zews");
  assert.deepEqual(
    pieces.map((h) => [h.line, h.flags]),
    [
      [4, ["line-break"]], // "Zews-" + "owi": Zewsowi is not a recorded form
      [5, []],
    ],
  );
  assert.ok(pieces[0] && isDoubtful(pieces[0]));
});

test("the tolerant search finds recognition errors and flags them", () => {
  const page3 = { ...OPTIONS, volumes: ["alpha-1"], page: 3 };
  const zeus = findGod("greek/zeus", page3);
  for (const damaged of ["Jowifz", "łowisz", "Jow'isz"]) {
    const hit = hitOf(zeus, damaged);
    assert.equal(hit.form, "Jowisz");
    assert.deepEqual(hit.flags, ["ocr-fuzzy"]);
    assert.ok(isDoubtful(hit));
  }
  const athena = findGod("greek/athena", page3);
  assert.equal(hitOf(athena, "Minęrwa").form, "Minerwa");
  assert.equal(hitOf(athena, "Mi nerwy").form, "Minerwy");
  assert.equal(hitOf(athena, "Pa!lada").form, "Pallada");
  // Switched off, only what the map lists is found.
  const exact = findGod("greek/zeus", { ...page3, ocr: false });
  assert.deepEqual(brief(exact), [
    "alpha-1:3:1 Zcws",
    "alpha-1:3:4 Zews",
    "alpha-1:3:5 Zews",
  ]);
  assert.deepEqual(findGod("greek/athena", { ...page3, ocr: false }), []);
});

test("a recognition error listed in the map is a sure hit for the form it stands for", () => {
  const zeus = findGod("greek/zeus", {
    ...OPTIONS,
    volumes: ["alpha-1"],
    page: 3,
  });
  const hit = hitOf(zeus, "Zcws");
  assert.equal(hit.form, "Zews");
  assert.equal(hit.recorded, "Zcws");
  assert.deepEqual(hit.flags, ["ocr"]);
  assert.ok(!isDoubtful(hit));
  const hera = findGod("greek/hera", {
    ...OPTIONS,
    volumes: ["alpha-1"],
    page: 3,
  });
  assert.equal(hitOf(hera, "Hcry").form, "Hery");
});

test("a stray sign that joins a form to more letters is flagged", () => {
  const hera = findGod("greek/hera", {
    ...OPTIONS,
    volumes: ["alpha-1"],
    page: 3,
  });
  const hit = hera.find((h) => h.line === 6);
  assert.ok(hit, "Hera!d");
  assert.equal(hit.matched, "Hera");
  assert.deepEqual(hit.flags, ["broken-word"]);
});

test("ambiguous and unsure forms carry their flag and note", () => {
  const athena = findGod("greek/athena", { ...OPTIONS, sources: ["alpha"] });
  const city = athena.filter((h) => h.form === "Ateny");
  assert.equal(city.length, 2);
  for (const hit of city) {
    assert.deepEqual(hit.flags, ["ambiguous"]);
    assert.equal(hit.note, "Also the city.");
    assert.ok(isDoubtful(hit));
  }
  assert.ok(!isDoubtful(hitOf(athena, "Atene")));
});

test("pages are marked as text or notes, and other languages are left out", () => {
  const zeus = findGod("greek/zeus", { ...OPTIONS, sources: ["alpha"] });
  const where = (volume: string, page: number): string[] => [
    ...new Set(
      zeus
        .filter((h) => h.volume === volume && h.page === page)
        .map((h) => h.content),
    ),
  ];
  assert.deepEqual(where("alpha-1", 1), ["notes"]);
  assert.deepEqual(where("alpha-1", 2), ["text"]);
  assert.deepEqual(where("alpha-2", 2), ["notes"]);
  // The Latin page of alpha-2 is searched only on request.
  assert.deepEqual(where("alpha-2", 0), []);
  const all = findGod("greek/zeus", {
    ...OPTIONS,
    sources: ["alpha"],
    langs: "all",
  });
  assert.ok(
    all.some((h) => h.volume === "alpha-2" && h.page === 0 && h.lang === "la"),
  );
});

test("taggedOnly leaves out the pages without a sure language tag", () => {
  const langsOf = (options: NamesOptions): string[] => {
    const alpha = loadNameMap(options).sources.get("alpha");
    assert.ok(alpha !== undefined);
    return defaultLanguages(alpha);
  };
  assert.deepEqual(langsOf(OPTIONS), ["pl", "mixed", "und"]);
  const strict = changedMap("alpha.json", (m) => {
    m["taggedOnly"] = true;
  });
  assert.deepEqual(langsOf(strict), ["pl"]);
  assert.deepEqual(verifyNameMap(strict).errors, []);
  const wrong = changedMap("alpha.json", (m) => {
    m["taggedOnly"] = "yes";
  });
  assert.ok(
    validateNameMap(wrong).some((e) =>
      /"taggedOnly" must be true or false/.test(e),
    ),
  );
  clearNameMapCache();
});

test("a god listed under another one shares its hits", () => {
  const zeus = findGod("greek/zeus", { ...OPTIONS, sources: ["beta"] });
  assert.deepEqual(brief(zeus), ["beta-1:0:1 Jove", "beta-1:0:1 Jupiter"]);
  for (const hit of zeus) {
    assert.equal(hit.god, "greek/zeus");
    assert.equal(hit.listedUnder, "roman/jupiter");
    assert.deepEqual(hit.flags, ["shared"]);
    assert.ok(!isDoubtful(hit));
  }
  const jupiter = findGod("roman/jupiter", { ...OPTIONS, sources: ["beta"] });
  assert.deepEqual(jupiter[0]?.alsoFor, ["greek/zeus"]);
  assert.deepEqual(jupiter[0]?.flags, []);
  // With no source named, every mapped source is searched, in ranked order.
  const everywhere = findGod("greek/zeus", OPTIONS);
  assert.deepEqual(
    [...new Set(everywhere.map((h) => h.source))],
    ["alpha", "beta"],
  );
  assert.throws(() => findGod("greek/nobody", OPTIONS), NamesError);
  assert.throws(
    () => findGod("greek/zeus", { ...OPTIONS, sources: ["nowhere"] }),
    NamesError,
  );
});

test("godsOnPage lists every god named on a page", () => {
  const gods = godsOnPage("alpha-1", 2, OPTIONS);
  assert.deepEqual(
    gods.map((g) => [g.god, g.source, g.hits.length]),
    [
      ["greek/zeus", "alpha", 6],
      ["greek/hera", "alpha", 2],
      ["greek/athena", "alpha", 4],
    ],
  );
  const shared = godsOnPage("beta-1", 0, OPTIONS).map((g) => g.god);
  assert.ok(shared.includes("roman/jupiter") && shared.includes("greek/zeus"));
  const marked = markPage("alpha-1", 2, OPTIONS);
  assert.match(marked, /⟦Zews→greek\/zeus⟧ gromowładny/);
  assert.match(marked, /⟦Ate-\nny→greek\/athena\?ambiguous⟧/);
});

test("validation: each kind of mistake is reported in plain words", () => {
  const expectProblem = (options: NamesOptions, pattern: RegExp): void => {
    const problems = validateNameMap(options);
    assert.ok(
      problems.some((p) => pattern.test(p)),
      `expected ${String(pattern)} among:\n${problems.join("\n")}`,
    );
    assert.throws(() => loadNameMap(options), NamesError);
  };
  expectProblem(
    changedMap("alpha.json", (m) => {
      godsOf(m)["greek/nobody"] = { forms: [{ form: "Nobody" }] };
    }),
    /greek\/nobody/,
  );
  expectProblem(
    changedMap("alpha.json", (m) => {
      godsOf(m)["roman/juno"] = { forms: [{ form: "Juno" }] };
    }),
    /roman\/juno.*not cover/,
  );
  expectProblem(
    changedMap("alpha.json", (m) => {
      delete godsOf(m)["greek/hera"];
    }),
    /greek\/hera/,
  );
  expectProblem(
    changedMap("alpha.json", (m) => {
      m["source"] = "beta";
    }),
    /alpha\.json/,
  );
  expectProblem(
    changedMap("alpha.json", (m) => {
      (m["volumes"] as Json[]).push({ id: "beta-1", content: "text" });
    }),
    /beta-1/,
  );
  expectProblem(
    changedMap("alpha.json", (m) => {
      (m["volumes"] as Json[]).push({
        id: "alpha-1",
        content: "text",
        pages: [1, 2],
      });
    }),
    /"alpha-1" is listed twice for the same scan pages/,
  );
  expectProblem(
    changedMap("alpha.json", (m) => {
      formsOf(m, "greek/zeus").push({ form: "Zewsa" });
    }),
    /"Zewsa".*twice/,
  );
  expectProblem(
    changedMap("alpha.json", (m) => {
      formsOf(m, "greek/hera").push({ form: "Zews" });
    }),
    /"Zews".*ambiguous/,
  );
  expectProblem(
    changedMap("alpha.json", (m) => {
      formsOf(m, "greek/zeus").push({ form: "Gromowładny", kind: "epithet" });
    }),
    /note/,
  );
  expectProblem(
    changedMap("alpha.json", (m) => {
      formsOf(m, "greek/zeus").push({ form: "Zews  ojciec" });
    }),
    /Zews {2}ojciec/,
  );
  expectProblem(
    changedMap("alpha.json", (m) => {
      const zeus = godsOf(m)["greek/zeus"];
      if (zeus) zeus["absent"] = true;
    }),
    /greek\/zeus.*one of/,
  );
  expectProblem(
    changedMap("alpha.json", (m) => {
      const zeus = godsOf(m)["greek/zeus"];
      if (zeus) zeus["ocr"] = { Zcws: "Dzeus" };
    }),
    /"Zcws" stands for "Dzeus"/,
  );
  expectProblem(
    changedMap("beta.json", (m) => {
      godsOf(m)["greek/zeus"] = { see: "greek/hera" };
    }),
    /greek\/zeus.*see/,
  );
  expectProblem(
    changedMap("alpha.json", (m) => {
      m["format"] = 2;
    }),
    /format/,
  );
  clearNameMapCache();
});

test("verify: the fixture passes; coverage says what is mapped, absent or not stored", () => {
  clearNameMapCache();
  const result = verifyNameMap(OPTIONS);
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.warnings, []);
  const status = (source: string, god: string): string | undefined =>
    coverage(OPTIONS).find((r) => r.source === source && r.god === god)?.status;
  assert.equal(status("alpha", "greek/zeus"), "mapped");
  assert.equal(status("alpha", "greek/hestia"), "absent");
  assert.equal(status("beta", "greek/zeus"), "see");
  assert.equal(status("beta", "roman/vesta"), "mapped");
  assert.equal(status("gamma", "norse/odin"), "not-in-library");
  assert.equal(status("delta", "norse/odin"), "no-volumes");
  // A source covers the gods of the pantheons in its "Covers" cell.
  assert.equal(coverage(OPTIONS).filter((r) => r.source === "beta").length, 8);
});

test("verify: a recorded form that never occurs is an error", () => {
  const options = changedMap("alpha.json", (m) => {
    formsOf(m, "greek/zeus").push({ form: "Dzeus" });
    formsOf(m, "greek/athena").push({ form: "Minerwie" });
  });
  const errors = verifyNameMap(options).errors;
  assert.ok(
    errors.some((e) => /greek\/zeus: the form "Dzeus" does not occur/.test(e)),
    errors.join("\n"),
  );
  assert.ok(errors.some((e) => /"Minerwie" does not occur/.test(e)));
  const zeus = stats("alpha", options).find((r) => r.god === "greek/zeus");
  assert.equal(zeus?.forms.find((f) => f.word === "Dzeus")?.exact, 0);
  assert.equal(zeus?.forms.find((f) => f.word === "Zews")?.exact, 6);
  assert.equal(zeus?.forms.find((f) => f.word === "Jowisz")?.fuzzy, 3);
  clearNameMapCache();
});

test("verify: an absent god must stay absent, a known passage must be found", () => {
  const present = changedMap("alpha.json", (m) => {
    const hestia = godsOf(m)["greek/hestia"];
    if (hestia) hestia["otherWords"] = [];
  });
  assert.ok(
    verifyNameMap(present).errors.some((e) =>
      /greek\/hestia.*absent.*Westchnął/.test(e),
    ),
    verifyNameMap(present).errors.join("\n"),
  );
  const lost = changedMap("alpha.json", (m) => {
    const hera = godsOf(m)["greek/hera"];
    if (hera)
      hera["known"] = [
        { volume: "alpha-2", page: 2, how: "Made up for the test." },
      ];
  });
  assert.ok(
    verifyNameMap(lost).errors.some((e) =>
      /greek\/hera: the known passage at alpha-2 p\. 2 is not found/.test(e),
    ),
  );
  const todo = changedMap("alpha.json", (m) => {
    godsOf(m)["greek/hera"] = { todo: true };
  });
  assert.ok(
    verifyNameMap(todo).errors.some((e) =>
      /greek\/hera is still to do/.test(e),
    ),
  );
  const unchecked = changedMap("alpha.json", (m) => {
    const hera = godsOf(m)["greek/hera"];
    if (hera) delete hera["known"];
  });
  const result = verifyNameMap(unchecked);
  assert.deepEqual(result.errors, []);
  assert.ok(
    result.warnings.some((w) =>
      /greek\/hera: no verification is recorded/.test(w),
    ),
  );
  clearNameMapCache();
});

test("a stored volume that the map does not list is an error", () => {
  const options = changedMap("alpha.json", (m) => {
    m["volumes"] = (m["volumes"] as Json[]).filter(
      (v) => v["id"] !== "alpha-2",
    );
  });
  assert.ok(
    verifyNameMap(options).errors.some((e) =>
      /volume "alpha-2" is in the library/.test(e),
    ),
  );
  clearNameMapCache();
});

test("samples are drawn the same way for the same seed", () => {
  const items = Array.from({ length: 50 }, (_, i) => i);
  assert.deepEqual(drawSample(items, 5, 7), drawSample(items, 5, 7));
  assert.notDeepEqual(drawSample(items, 5, 7), drawSample(items, 5, 8));
  assert.equal(drawSample(items, 80, 1).length, 50);
  const drawn = drawSample(items, 5, 7);
  assert.deepEqual(
    [...drawn].sort((a, b) => a - b),
    drawn,
    "a sample keeps book order",
  );
  const sample = sampleHits("greek/zeus", "alpha", {
    ...OPTIONS,
    seed: 3,
    count: 4,
  });
  assert.equal(sample.hits.length, 4);
  assert.equal(sample.of, 13);
  assert.ok(sample.hits.every((h) => !isDoubtful(h)));
  const toRead = sampleHits("greek/zeus", "alpha", {
    ...OPTIONS,
    doubtful: true,
  });
  assert.equal(toRead.of, 4);
});

test("near misses point at recognition errors the tolerant search cannot see", () => {
  const near = nearMisses("alpha", { ...OPTIONS, ocr: true });
  // "Zcws" and "Hcry" are listed in the map already; "Zewsik" is too far.
  assert.ok(!near.some((n) => n.word === "Zcws"));
});
