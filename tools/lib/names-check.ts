// Checks and aids for the name map (tools/lib/names.ts):
//
// - `coverage`: which god × source pairs are mapped, absent or still waiting
//   for their volume;
// - `verifyNameMap`: the map is well formed, every recorded form occurs in the
//   stored text, absent gods are absent, known passages are found;
// - `stats`, `sampleHits`, `markPage`: reading aids for verification;
// - `candidates`, `nearMisses`: discovery aids for filling the map.
//
// The procedure they serve is described in sources/NAMES.md.

import { listVolumes, loadVolume } from "./library.ts";
import { fold, joinLines, plainLetters } from "./names-match.ts";
import type { Token } from "./names-match.ts";
import {
  coveredGods,
  defaultLanguages,
  findGod,
  formsOfEntry,
  findInSource,
  godsOnPage,
  isDoubtful,
  loadNameMap,
  searchedPages,
  storedVolumes,
  tokensOf,
  validateNameMap,
} from "./names.ts";
import type {
  FindOptions,
  FormFlag,
  FormKind,
  GodEntry,
  NameHit,
  NameMap,
  NamesOptions,
  SourceMap,
} from "./names.ts";
import { loadPlan, planVolumes } from "./plan.ts";

// ---------------------------------------------------------------------------
// Coverage

/**
 * - `mapped`: the map lists forms for the god in this source.
 * - `see`: the forms are listed under another god of the same source.
 * - `absent`: the source does not name the god (recorded with the search).
 * - `not-in-library`: no volume of the source is stored yet.
 * - `no-text`: the scans of the source have no recognised text.
 * - `no-volumes`: the source has no scans of its own (`edition-notes`,
 *   `originals`: they are parts of the volumes of other sources).
 * - `todo`: the map file exists, but the god is still to be searched in this
 *   source. An error until it is done.
 * - `unmapped`: volumes are stored, but the map has no entry. An error.
 */
export type CoverageStatus =
  | "mapped"
  | "see"
  | "absent"
  | "not-in-library"
  | "no-text"
  | "no-volumes"
  | "todo"
  | "unmapped";

export interface CoverageRow {
  god: string;
  source: string;
  status: CoverageStatus;
}

function libraryOptions(
  options: NamesOptions | undefined,
): { root: string } | undefined {
  return options?.libraryRoot === undefined
    ? undefined
    : { root: options.libraryRoot };
}

/** The same options, with only the map file of one source read. */
function forSource<T extends NamesOptions>(
  options: T | undefined,
  source: string,
): T & { mapSources: readonly string[] } {
  return { ...(options as T), mapSources: [source] };
}

/** The same options, with every map file read. */
function forWholeMap(options: NamesOptions | undefined): NamesOptions {
  const whole: NamesOptions = { ...options };
  delete whole.mapSources;
  return whole;
}

function statusOfEntry(entry: GodEntry | undefined): CoverageStatus {
  if (entry === undefined) return "unmapped";
  if (entry.todo === true) return "todo";
  if (entry.absent === true) return "absent";
  return entry.see === undefined ? "mapped" : "see";
}

/** One row per god and source that covers the god, in ranked order. */
export function coverage(options?: NamesOptions): CoverageRow[] {
  const map = loadNameMap(options);
  const plan = planVolumes(loadPlan(options?.planPath));
  const stored = listVolumes(libraryOptions(options));
  const rows: CoverageRow[] = [];
  for (const source of map.ranked) {
    const planned = plan.filter((v) => v.sources.includes(source.id));
    const inLibrary = stored.filter((v) => v.sources.includes(source.id));
    const sourceMap = map.sources.get(source.id);
    for (const god of coveredGods(source, map)) {
      let status: CoverageStatus;
      if (planned.length === 0) status = "no-volumes";
      else if (inLibrary.length === 0) {
        status = planned.every((v) => v.text === "none")
          ? "no-text"
          : "not-in-library";
      } else status = statusOfEntry(sourceMap?.gods[god.key]);
      rows.push({ god: god.key, source: source.id, status });
    }
  }
  return rows;
}

// ---------------------------------------------------------------------------
// Statistics

export interface FormCount {
  word: string;
  /** For a recognition error: the recorded form it stands for. */
  standsFor: string | null;
  kind: FormKind;
  flags: FormFlag[];
  /** The tolerant search looks for the form (false: `"tolerant": false`). */
  tolerant: boolean;
  /** Hits letter for letter (the tolerant search not counted). */
  exact: number;
  /** Hits found only by the tolerant search. */
  fuzzy: number;
}

export interface GodStats {
  god: string;
  source: string;
  status: CoverageStatus;
  /** For `see`: the god that lists the forms. */
  see: string | null;
  /** Hits without a doubt flag, and hits with one. */
  sure: number;
  doubtful: number;
  /** Per content of the pages (`text`, `notes`): all hits. */
  byContent: Record<string, number>;
  forms: FormCount[];
}

/** Hits per god and form in one source. Reads the map file of that source only. */
export function stats(source: string, options: FindOptions = {}): GodStats[] {
  const map = loadNameMap(forSource(options, source));
  const sourceMap = map.sources.get(source);
  if (sourceMap === undefined) return [];
  const hits = findInSource(source, options);
  const out: GodStats[] = [];
  for (const god of map.gods) {
    const entry = sourceMap.gods[god.key];
    if (entry === undefined) continue;
    const row: GodStats = {
      god: god.key,
      source,
      status: statusOfEntry(entry),
      see: entry.see ?? null,
      sure: 0,
      doubtful: 0,
      byContent: {},
      forms: [],
    };
    const owner = entry.see ?? god.key;
    const counts = new Map<string, FormCount>();
    if (entry.see === undefined) {
      for (const form of formsOfEntry(god.key, source, entry)) {
        counts.set(form.word, {
          word: form.word,
          standsFor: form.standsFor,
          kind: form.kind,
          flags: [...form.flags],
          tolerant: form.tolerant,
          exact: 0,
          fuzzy: 0,
        });
      }
    }
    for (const hit of hits) {
      if (hit.listedUnder !== owner) continue;
      if (isDoubtful(hit)) row.doubtful++;
      else row.sure++;
      row.byContent[hit.content] = (row.byContent[hit.content] ?? 0) + 1;
      const count = counts.get(hit.recorded);
      if (count === undefined) continue;
      if (hit.flags.includes("ocr-fuzzy")) count.fuzzy++;
      else if (
        !hit.flags.includes("line-break") &&
        !hit.flags.includes("broken-word")
      ) {
        count.exact++;
      }
    }
    row.forms = [...counts.values()];
    out.push(row);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Verification

export interface VerifyResult {
  /** Problems that make the map wrong. */
  errors: string[];
  /** Things that are allowed but worth a look. */
  warnings: string[];
  /**
   * Work to do, each also listed in `errors`: sources whose volumes are
   * stored but which have no map file yet.
   */
  pending: string[];
  coverage: CoverageRow[];
}

function describePlace(hit: {
  volume: string;
  page: number;
  line: number;
}): string {
  return `${hit.volume} p. ${hit.page} l. ${hit.line}`;
}

function checkAbsent(
  sourceMap: SourceMap,
  god: string,
  entry: GodEntry,
  options: NamesOptions | undefined,
  errors: string[],
): void {
  // A name is also printed in capitals (a heading, a headword): the search
  // for an absent god reads those as it reads the name itself.
  const stems = (entry.searched ?? []).map((s) => ({
    stem: s,
    folded: fold(s),
    capitals: fold(s.toUpperCase()),
  }));
  const other = new Set((entry.otherWords ?? []).map((o) => o.word));
  const seenOther = new Set<string>();
  const found = new Map<string, { count: number; first: string }>();
  // Every page that the search reads by default: an absent god must not be
  // named anywhere the search could be pointed at.
  for (const { volume, page } of searchedPages(sourceMap, {
    ...options,
    langs: defaultLanguages(sourceMap),
  })) {
    const tokens = tokensOf(page);
    const words: Token[] = [
      ...tokens.words,
      ...tokens.joined.values(),
      ...tokens.loose,
    ];
    for (const token of words) {
      const folded = fold(token.text);
      const hit = stems.find(
        (s) => folded.startsWith(s.folded) || folded.startsWith(s.capitals),
      );
      if (hit === undefined) continue;
      if (other.has(token.text)) {
        seenOther.add(token.text);
        continue;
      }
      const record = found.get(token.text);
      if (record === undefined) {
        found.set(token.text, {
          count: 1,
          first: describePlace({
            volume: volume.meta.id,
            page: page.index,
            line: token.line,
          }),
        });
      } else record.count++;
    }
  }
  for (const [word, record] of found) {
    errors.push(
      `${sourceMap.source}: ${god} is recorded as absent, but "${word}" occurs ${record.count} time(s), first at ${record.first}: record it as a form, or under "otherWords" with what it is`,
    );
  }
  for (const word of other) {
    if (!seenOther.has(word)) {
      errors.push(
        `${sourceMap.source}: ${god}: "otherWords" lists "${word}", which does not occur`,
      );
    }
  }
}

/**
 * A sample with seed 0 says that hits were read in full, not drawn. The map
 * has no field for which hits: the notes speak of all hits, of the sure ones,
 * of those to read, or of the hits of one form. The number recorded must be
 * one of those counts as the search gives them now; otherwise the record is
 * out of date or was miscounted. Returns the message, or null.
 */
function staleFullSample(drawn: number, row: GodStats): string | null {
  const all = row.sure + row.doubtful;
  if (drawn === all || drawn === row.sure || drawn === row.doubtful) {
    return null;
  }
  if (row.forms.some((f) => f.exact === drawn)) return null;
  return `the sample says that hits were read in full (seed 0) and records ${drawn}, but the search finds ${all} (${row.sure} sure, ${row.doubtful} to read) and no recorded form has ${drawn}: count again`;
}

/**
 * Verifies the map against the library:
 *
 * 1. the files are well formed (`validateNameMap`);
 * 2. every volume of a mapped source that is in the library is listed in the
 *    map, and every listed volume is in the library;
 * 3. every recorded word form occurs at least once, letter for letter, on the
 *    pages its source searches;
 * 4. no searched stem of an absent god occurs;
 * 5. every known passage is found by the search;
 * 6. every god × covering source is mapped, absent, or waits for a volume.
 *
 * It warns where no verification is recorded, where a sample was not
 * confirmed in full, and where a sample that says "all hits were read"
 * (seed 0) records a number that the search no longer gives.
 *
 * Every map file is read, whatever `mapSources` says: a faulty file of any
 * source is an error here.
 */
export function verifyNameMap(given?: NamesOptions): VerifyResult {
  const options = forWholeMap(given);
  const errors = [...validateNameMap(options)];
  if (errors.length > 0) {
    return { errors, warnings: [], pending: [], coverage: [] };
  }
  const warnings: string[] = [];
  const map: NameMap = loadNameMap(options);
  const stored = listVolumes(libraryOptions(options));

  for (const sourceMap of map.sources.values()) {
    const source = sourceMap.source;
    const listed = new Set(sourceMap.volumes.map((v) => v.id));
    const present = new Set(storedVolumes(sourceMap, options).map((v) => v.id));
    for (const id of listed) {
      if (!present.has(id)) {
        errors.push(
          `${source}: the map lists volume "${id}", which is not in the library`,
        );
      }
    }
    for (const meta of stored) {
      if (meta.sources.includes(source) && !listed.has(meta.id)) {
        errors.push(
          `${source}: volume "${meta.id}" is in the library, but the map does not list it: fill the map for it (sources/NAMES.md, "Adding a source or a volume")`,
        );
      }
    }
    for (const use of sourceMap.volumes) {
      if (!present.has(use.id) || use.pages === undefined) continue;
      const volume = loadVolume(use.id, libraryOptions(options));
      const last = volume.pages[volume.pages.length - 1]?.index ?? -1;
      if (use.pages[0] > last) {
        errors.push(
          `${source}: volume "${use.id}" has no scan page ${use.pages[0]} (the last is ${last})`,
        );
      }
    }

    const rows = stats(source, options);
    for (const row of rows) {
      for (const form of row.forms) {
        if (form.exact === 0) {
          errors.push(
            `${source}: ${row.god}: the form "${form.word}" does not occur in the stored text${form.fuzzy > 0 ? ` (the tolerant search finds ${form.fuzzy} near form(s))` : ""}`,
          );
        }
      }
    }
    for (const [god, entry] of Object.entries(sourceMap.gods)) {
      if (entry.absent === true) {
        checkAbsent(sourceMap, god, entry, options, errors);
        continue;
      }
      if (entry.todo === true) {
        errors.push(`${source}: ${god} is still to do`);
        continue;
      }
      for (const known of entry.known ?? []) {
        const hits = findGod(god, {
          ...options,
          sources: [source],
          volumes: [known.volume],
          page: known.page,
        });
        if (hits.length === 0) {
          errors.push(
            `${source}: ${god}: the known passage at ${known.volume} p. ${known.page} is not found by the search (${known.how})`,
          );
        } else if (hits.every((h) => isDoubtful(h))) {
          warnings.push(
            `${source}: ${god}: the known passage at ${known.volume} p. ${known.page} is found only by hits that need reading (${[...new Set(hits.flatMap((h) => h.flags))].join(", ")})`,
          );
        }
      }
      // A god whose forms are listed under another one rests on that god's
      // verification: the hits are the same.
      const checked =
        entry.see === undefined ? entry : (sourceMap.gods[entry.see] ?? entry);
      const records =
        (checked.known?.length ?? 0) + (checked.sample === undefined ? 0 : 1);
      if (records === 0) {
        warnings.push(
          `${source}: ${god}: no verification is recorded ("known" passages or a "sample")`,
        );
      }
      if (
        entry.sample !== undefined &&
        entry.sample.confirmed < entry.sample.drawn
      ) {
        warnings.push(
          `${source}: ${god}: the sample confirmed ${entry.sample.confirmed} of ${entry.sample.drawn} hits`,
        );
      }
      const row = rows.find((r) => r.god === god);
      if (entry.sample?.seed === 0 && row !== undefined) {
        const stale = staleFullSample(entry.sample.drawn, row);
        if (stale !== null) warnings.push(`${source}: ${god}: ${stale}`);
      }
      // A drawn sample is a part of the hits: it cannot hold more of them
      // than the search finds.
      if (
        entry.sample !== undefined &&
        entry.sample.seed !== 0 &&
        row !== undefined &&
        entry.sample.drawn > row.sure + row.doubtful
      ) {
        warnings.push(
          `${source}: ${god}: the sample records ${entry.sample.drawn} hits drawn (seed ${entry.sample.seed}), but the search finds only ${row.sure + row.doubtful}: draw again`,
        );
      }
    }
  }

  const rows = coverage(options);
  const unmapped = new Map<string, string[]>();
  for (const row of rows) {
    if (row.status !== "unmapped") continue;
    unmapped.set(row.source, [...(unmapped.get(row.source) ?? []), row.god]);
  }
  const pending: string[] = [];
  for (const [source, gods] of unmapped) {
    const message = `${source}: volumes are in the library, but the map has no entry for ${gods.length} covered god(s): ${gods.join(", ")}`;
    errors.push(message);
    if (!map.sources.has(source)) pending.push(message);
  }
  return { errors, warnings, pending, coverage: rows };
}

// ---------------------------------------------------------------------------
// Reading aids

/** A small seeded generator (mulberry32), so that a draw can be repeated. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Draws `count` items without repeats, in their original order. */
export function drawSample<T>(
  items: readonly T[],
  count: number,
  seed: number,
): T[] {
  const random = seededRandom(seed);
  const indexes = items.map((_item, i) => i);
  for (let i = indexes.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const a = indexes[i];
    const b = indexes[j];
    if (a === undefined || b === undefined) continue;
    indexes[i] = b;
    indexes[j] = a;
  }
  const chosen = new Set(indexes.slice(0, count));
  return items.filter((_item, i) => chosen.has(i));
}

export interface SampleOptions extends FindOptions {
  seed?: number;
  count?: number;
  /** Draw from the hits that need reading instead of the sure ones. */
  doubtful?: boolean;
}

/** A seeded random draw from the hits of a god in one source. */
export function sampleHits(
  god: string,
  source: string,
  options: SampleOptions = {},
): { hits: NameHit[]; of: number } {
  const all = findGod(god, {
    contextLines: 2,
    ...options,
    sources: [source],
  }).filter((h) => isDoubtful(h) === (options.doubtful ?? false));
  return {
    hits: drawSample(all, options.count ?? 5, options.seed ?? 1),
    of: all.length,
  };
}

/**
 * The text of one scan page with every hit marked: `⟦Jowisz→greek/zeus⟧`, and
 * `⟦Mars→greek/ares?ambiguous⟧` for a hit that needs reading. For the recall
 * probe: read the page and look for a mention that carries no mark.
 */
export function markPage(
  volume: string,
  page: number,
  options: FindOptions = {},
): string {
  const loaded = loadVolume(volume, libraryOptions(options));
  const text = loaded.pages.find((p) => p.index === page)?.text ?? "";
  const marks = new Map<number, { end: number; labels: string[] }>();
  for (const found of godsOnPage(volume, page, options)) {
    for (const hit of found.hits) {
      const doubts = hit.flags.filter((f) => f !== "shared");
      const label = `${hit.god}${isDoubtful(hit) ? `?${doubts.join(",")}` : ""}`;
      const mark = marks.get(hit.offset) ?? {
        end: hit.offset + hit.matched.length,
        labels: [],
      };
      mark.end = Math.max(mark.end, hit.offset + hit.matched.length);
      if (!mark.labels.includes(label)) mark.labels.push(label);
      marks.set(hit.offset, mark);
    }
  }
  let out = "";
  let at = 0;
  for (const [start, mark] of [...marks.entries()].sort(
    (a, b) => a[0] - b[0],
  )) {
    if (start < at) continue;
    out += `${text.slice(at, start)}⟦${text.slice(start, mark.end)}→${mark.labels.join(" ")}⟧`;
    at = mark.end;
  }
  return out + text.slice(at);
}

// ---------------------------------------------------------------------------
// Discovery aids

export interface CandidateWord {
  word: string;
  /** All occurrences, and those that are not the first word of a line. */
  total: number;
  midLine: number;
  /** The gods whose entry lists the word, if any. */
  gods: string[];
  /** A place where the word occurs, e.g. "iliada-1 p. 31 l. 6". */
  first: string;
}

export interface CandidateGroup {
  stem: string;
  total: number;
  midLine: number;
  words: CandidateWord[];
}

export interface CandidateOptions extends FindOptions {
  /** Least number of mid-line occurrences of a group. Default 2. */
  min?: number;
  /** Only groups with a word that no god lists. */
  unmappedOnly?: boolean;
  /** Only words that match this pattern. */
  pattern?: RegExp;
  /** Also words without a capital (for by-names such as "gromowładny"). */
  anyCase?: boolean;
}

function commonPrefix(a: string, b: string): number {
  let i = 0;
  while (i < a.length && i < b.length && a.charAt(i) === b.charAt(i)) i++;
  return i;
}

/** Groups sorted words by a shared stem (an aid, not a rule of grammar). */
export function groupByStem<T extends { word: string }>(
  words: readonly T[],
): T[][] {
  const sorted = [...words].sort((a, b) =>
    a.word < b.word ? -1 : a.word > b.word ? 1 : 0,
  );
  const groups: T[][] = [];
  let current: T[] = [];
  let stem = "";
  let shortest = 0;
  for (const item of sorted) {
    const shared = commonPrefix(stem, item.word);
    const least = Math.max(3, Math.min(shortest, item.word.length) - 2);
    if (
      current.length > 0 &&
      shared >= least &&
      item.word.length - shared <= 5
    ) {
      current.push(item);
      stem = stem.slice(0, shared);
      shortest = Math.min(shortest, item.word.length);
    } else {
      if (current.length > 0) groups.push(current);
      current = [item];
      stem = item.word;
      shortest = item.word.length;
    }
  }
  if (current.length > 0) groups.push(current);
  return groups;
}

/**
 * Lists the capitalised words of a source by frequency, grouped by stem, so
 * that names the map does not list yet can be spotted. A word in the middle
 * of a line with a capital is likely a name; in verse the first word of every
 * line has a capital, so those are counted apart.
 */
export function candidates(
  source: string,
  options: CandidateOptions = {},
): CandidateGroup[] {
  const map = loadNameMap(forSource(options, source));
  const sourceMap = map.sources.get(source);
  if (sourceMap === undefined) return [];
  const owners = new Map<string, Set<string>>();
  for (const hit of findInSource(source, { ...options, ocr: false })) {
    const key = plainLetters(hit.matched.replace(/[^\p{L}\p{M}]+/gu, ""));
    const set = owners.get(key) ?? new Set<string>();
    set.add(hit.listedUnder);
    owners.set(key, set);
  }
  const words = new Map<string, CandidateWord>();
  for (const { volume, page } of searchedPages(sourceMap, options)) {
    const tokens = tokensOf(page);
    const skip = new Set<number>();
    const list: Token[] = [];
    tokens.words.forEach((token, i) => {
      const both = tokens.joined.get(i);
      if (both !== undefined) {
        list.push(both);
        skip.add(i + 1);
      } else if (!skip.has(i)) list.push(token);
    });
    for (const token of list) {
      const first = token.text.charAt(0);
      if (token.text.length < 2) continue;
      if (options.anyCase !== true && first === first.toLowerCase()) continue;
      if (options.pattern !== undefined && !options.pattern.test(token.text))
        continue;
      let record = words.get(token.text);
      if (record === undefined) {
        record = {
          word: token.text,
          total: 0,
          midLine: 0,
          gods: [...(owners.get(token.text) ?? [])],
          first: describePlace({
            volume: volume.meta.id,
            page: page.index,
            line: token.line,
          }),
        };
        words.set(token.text, record);
      }
      record.total++;
      if (!token.lineStart) record.midLine++;
    }
  }
  const groups: CandidateGroup[] = groupByStem([...words.values()]).map(
    (group) => {
      let stem = group[0]?.word ?? "";
      for (const w of group) stem = stem.slice(0, commonPrefix(stem, w.word));
      return {
        stem,
        total: group.reduce((sum, w) => sum + w.total, 0),
        midLine: group.reduce((sum, w) => sum + w.midLine, 0),
        words: [...group].sort((a, b) => b.total - a.total),
      };
    },
  );
  const min = options.min ?? 2;
  return groups
    .filter((g) => g.midLine >= min)
    .filter(
      (g) =>
        options.unmappedOnly !== true ||
        g.words.some((w) => w.gods.length === 0),
    )
    .sort((a, b) => b.midLine - a.midLine || b.total - a.total);
}

export interface NearMiss {
  /** A word of the text that no form matches, even in the tolerant search. */
  word: string;
  count: number;
  first: string;
  /** The recorded form it is one letter away from, and its god. */
  form: string;
  god: string;
}

function withinOneEdit(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a.charAt(i) === b.charAt(i)) i++;
  if (a.length === b.length) {
    // One letter changed, or two neighbours swapped.
    return (
      a.slice(i + 1) === b.slice(i + 1) ||
      (a.charAt(i) === b.charAt(i + 1) &&
        a.charAt(i + 1) === b.charAt(i) &&
        a.slice(i + 2) === b.slice(i + 2))
    );
  }
  const [long, short] = a.length > b.length ? [a, b] : [b, a];
  return long.slice(i + 1) === short.slice(i);
}

/**
 * Lists words that are one letter away (one letter changed, added, dropped,
 * or two swapped; compared in the folded form) from a recorded form of five
 * letters or more, and that the search does not find. Most are other words;
 * some are recognition errors worth recording with the flag `ocr`, and some
 * are case forms the map has missed.
 */
export function nearMisses(
  source: string,
  options: FindOptions = {},
): NearMiss[] {
  const map = loadNameMap(forSource(options, source));
  const sourceMap = map.sources.get(source);
  if (sourceMap === undefined) return [];
  const forms: { folded: string; word: string; god: string }[] = [];
  for (const [god, entry] of Object.entries(sourceMap.gods)) {
    for (const form of formsOfEntry(god, source, entry)) {
      const word = form.word;
      if (form.standsFor !== null || word.includes(" ") || word.length < 5)
        continue;
      forms.push({ folded: fold(word), word, god });
      forms.push({ folded: fold(word.toUpperCase()), word, god });
    }
  }
  const found = new Set<string>();
  for (const hit of findInSource(source, options)) {
    found.add(`${hit.volume}:${hit.page}:${hit.offset}`);
  }
  const misses = new Map<string, NearMiss>();
  const far = new Set<string>();
  for (const { volume, page } of searchedPages(sourceMap, options)) {
    const tokens = tokensOf(page);
    for (const token of [
      ...tokens.words,
      ...tokens.joined.values(),
      ...tokens.loose,
    ]) {
      if (token.text.length < 4) continue;
      if (found.has(`${volume.meta.id}:${page.index}:${token.start}`)) continue;
      const known = misses.get(token.text);
      if (known !== undefined) {
        known.count++;
        continue;
      }
      if (far.has(token.text)) continue;
      const folded = fold(token.text);
      const near = forms.find((f) => withinOneEdit(f.folded, folded));
      if (near === undefined) {
        far.add(token.text);
        continue;
      }
      misses.set(token.text, {
        word: token.text,
        count: 1,
        first: describePlace({
          volume: volume.meta.id,
          page: page.index,
          line: token.line,
        }),
        form: near.word,
        god: near.god,
      });
    }
  }
  return [...misses.values()].sort(
    (a, b) => (a.god < b.god ? -1 : a.god > b.god ? 1 : 0) || b.count - a.count,
  );
}

export interface LineMatch {
  volume: string;
  page: number;
  printed: string | null;
  /** The line of the match; for a match over several lines, the first. */
  line: number;
  /** The line or lines, with the lines around them if context was asked for. */
  text: string;
}

export interface GrepOptions extends FindOptions {
  /**
   * Search each page as one line (`joinLines`): a word cut by a line-end
   * hyphen is whole, and a phrase may run over a line break. `^` and `$`
   * then stand for the start and the end of the page.
   */
  joined?: boolean;
}

/** The pattern with the flag that finds every match, not only the first. */
function everyMatch(pattern: RegExp): RegExp {
  return pattern.global
    ? pattern
    : new RegExp(pattern.source, `${pattern.flags}g`);
}

/**
 * Finds the lines of a source that match a pattern, whatever the map says:
 * for looking at a candidate form in context, and for locating a known
 * passage by words other than the god's name. With `joined`, finds the
 * places where the page matches when it is read as one line; a place is
 * given once, with all the lines it runs over.
 */
export function grepSource(
  source: string,
  pattern: RegExp,
  options: GrepOptions = {},
): LineMatch[] {
  const map = loadNameMap(forSource(options, source));
  const sourceMap = map.sources.get(source);
  if (sourceMap === undefined) return [];
  const around = options.contextLines ?? 0;
  const out: LineMatch[] = [];
  for (const { volume, page } of searchedPages(sourceMap, options)) {
    const lines = page.text.split("\n");
    /** Lines `first` to `last` (from 0) with the context around them. */
    const add = (first: number, last: number): void => {
      out.push({
        volume: volume.meta.id,
        page: page.index,
        printed: page.printed,
        line: first + 1,
        text: lines
          .slice(Math.max(0, first - around), last + around + 1)
          .join("\n"),
      });
    };
    if (options.joined !== true) {
      lines.forEach((line, i) => {
        pattern.lastIndex = 0;
        if (pattern.test(line)) add(i, i);
      });
      continue;
    }
    const joined = joinLines(page.text);
    /** The line (from 0) of an offset in the page text. */
    const lineOf = (offset: number): number => {
      let line = 0;
      for (let i = page.text.indexOf("\n"); i >= 0 && i < offset;) {
        line++;
        i = page.text.indexOf("\n", i + 1);
      }
      return line;
    };
    let previous = "";
    for (const match of joined.text.matchAll(everyMatch(pattern))) {
      if (match[0] === "") continue;
      const first = lineOf(joined.offsets[match.index] ?? 0);
      const last = lineOf(
        joined.offsets[match.index + match[0].length - 1] ?? 0,
      );
      // Two matches on the same lines are one place.
      if (`${first}-${last}` === previous) continue;
      previous = `${first}-${last}`;
      add(first, last);
    }
  }
  return out;
}
