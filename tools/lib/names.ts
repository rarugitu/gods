// The name map: how each god is named in each source, and the search that
// uses it.
//
//   sources/names/gods.json         the gods (page keys) per pantheon
//   sources/names/<source-id>.json  the name forms one source prints
//
// The format and the matching rules are described for people in
// sources/NAMES.md. The matcher itself is in names-match.ts.

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { LANGUAGE_TAGS } from "./lang.ts";
import { listVolumes, loadVolume } from "./library.ts";
import type { Page, Volume, VolumeMeta } from "./library.ts";
import {
  compileForms,
  isWellFormedForm,
  matchPage,
  tokenise,
} from "./names-match.ts";
import type {
  CaseRule,
  MatchForm,
  Matcher,
  PageTokens,
  RawHit,
} from "./names-match.ts";
import { loadPlan, planVolumes } from "./plan.ts";
import type { PlanVolume } from "./plan.ts";
import { loadSources } from "./sources.ts";
import type { Source } from "./sources.ts";

export const NAMES_ROOT: string = fileURLToPath(
  new URL("../../sources/names/", import.meta.url),
);
export const GODS_NAME = "gods.json";
export const NAMES_FORMAT = 1;

/** `<pantheon>/<id>`, the key of a god's page. */
export const GOD_KEY_PATTERN: RegExp =
  /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*\/[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;

export class NamesError extends Error {
  /** Every problem found, one per entry. */
  problems: string[];
  constructor(problems: string[]) {
    super(
      problems.length === 1
        ? (problems[0] ?? "")
        : `${problems.length} problems in the name map:\n${problems.map((p) => `  ${p}`).join("\n")}`,
    );
    this.name = "NamesError";
    this.problems = problems;
  }
}

export interface NamesOptions {
  /** Folder of the map files. Default: `sources/names/`. */
  namesRoot?: string;
  /** Folder that holds the library's `volumes.json`. */
  libraryRoot?: string;
  /** Path of SOURCES.md. */
  sourcesPath?: string;
  /** Path of the fetch plan. */
  planPath?: string;
  /**
   * Read and check only the map files of these sources (and `gods.json`).
   * Default: every file of the folder. The functions that are about one
   * source (`findInSource`, `formsFor`, `findGod` with `sources`, `stats`)
   * set this themselves, so that a half-written map of another source does
   * not stop them.
   */
  mapSources?: readonly string[];
}

// ---------------------------------------------------------------------------
// The data

export interface Pantheon {
  id: string;
  /** The word for this pantheon in the "Covers" column of SOURCES.md. */
  covers: string;
}

export interface God {
  /** `<pantheon>/<id>`. */
  key: string;
  pantheon: string;
  id: string;
}

export interface GodsFile {
  pantheons: Pantheon[];
  gods: God[];
}

/** What a form is: the god's name, or a by-name that stands for it. */
export type FormKind = "name" | "epithet";

/**
 * Flags of a recorded form.
 *
 * - `ambiguous`: the form is also a common word, a place, another person or
 *   another god in this source; each hit has to be read.
 * - `unsure`: it is not settled that the form names this god.
 * - `ocr`: the form is a recognition error seen in the stored text, not what
 *   the book prints.
 */
export type FormFlag = "ambiguous" | "unsure" | "ocr";
export const FORM_FLAGS: readonly FormFlag[] = ["ambiguous", "unsure", "ocr"];

/** One entry of a god's `forms` list, as written in the file. */
export interface FormEntry {
  /** One exact form: a word, or words separated by single spaces. */
  form?: string;
  /** Or a stem with the endings the source prints (`""` for the bare stem). */
  stem?: string;
  endings?: string[];
  kind?: FormKind;
  flags?: FormFlag[];
  case?: CaseRule;
  /** `word` (default): whole words. `prefix`: more letters may follow. */
  match?: "word" | "prefix";
  /**
   * `false`: the form (with the recognition errors listed for it) is found
   * only as written, never by the tolerant search. For a form that the
   * tolerant search reads into a common word ("Jove" and "love").
   */
  tolerant?: boolean;
  note?: string;
}

/** A page on which the god is known to be named, found without the map. */
export interface KnownPassage {
  volume: string;
  page: number;
  how: string;
}

/** A random sample of hits that was read in context. */
export interface SampleRecord {
  seed: number;
  /** How many hits were drawn, and how many of them name the god. */
  drawn: number;
  confirmed: number;
  note?: string;
}

export interface GodEntry {
  /** The god is still to be searched in this source (set by `init`). */
  todo?: true;
  forms?: FormEntry[];
  /** The source does not name the god at all. */
  absent?: true;
  /** For `absent`: the stems that were searched (as the start of a word). */
  searched?: string[];
  /** For `absent`: words that start with a searched stem and are something else. */
  otherWords?: { word: string; note: string }[];
  /**
   * The source uses one set of names for this god and another god of the
   * map (Ovid's "Jowisz" is evidence for Jupiter and for Zeus): the forms are
   * listed under that god.
   */
  see?: string;
  known?: KnownPassage[];
  sample?: SampleRecord;
  /**
   * Recognition errors seen in the stored text, each with the recorded form
   * it stands for: `{"Wtnus": "Wenus"}`. Only for errors the tolerant search
   * cannot find by itself; each was read in context.
   */
  ocr?: Record<string, string>;
  note?: string;
}

/** How a source uses a volume, or a range of its scan pages. */
export interface VolumeUse {
  id: string;
  /** `text`: the work itself. `notes`: introductions, notes, essays, indexes. */
  content: string;
  /** First and last scan page, inclusive. Left out: the whole volume. */
  pages?: [number, number];
  note?: string;
}

/** A page that was read in full to see whether the map finds every mention. */
export interface RecallProbe {
  volume: string;
  page: number;
  /** What was found: misses and what was done about them. */
  result: string;
}

export interface SourceMap {
  source: string;
  /** Language tags of the pages the forms are searched on. */
  languages: string[];
  volumes: VolumeUse[];
  gods: Record<string, GodEntry>;
  probes?: RecallProbe[];
  note?: string;
  /**
   * Search only the pages tagged with one of `languages`, and not those
   * tagged `mixed` or `und`. For a volume whose original-language pages
   * were recognised as noise and carry the tag `und`.
   */
  taggedOnly?: boolean;
}

/** One word form of the map, ready for the search. */
export interface NameForm {
  /** The god whose entry lists the form. */
  god: string;
  source: string;
  /** The form: one word, or words separated by single spaces. */
  word: string;
  /** The stem or form of the entry it comes from. */
  entry: string;
  kind: FormKind;
  flags: FormFlag[];
  case: CaseRule;
  match: "word" | "prefix";
  /** The tolerant search looks for the form too (the default). */
  tolerant: boolean;
  note: string | null;
  /** For a recognition error (`ocr`): the recorded form it stands for. */
  standsFor: string | null;
}

export interface NameMap {
  pantheons: Pantheon[];
  gods: God[];
  /** The map files that exist, by source ID. */
  sources: Map<string, SourceMap>;
  /** The ranked list of SOURCES.md. */
  ranked: Source[];
}

// ---------------------------------------------------------------------------
// Reading and checking

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStringList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((v) => typeof v === "string");
}

function readJson(path: string, problems: string[]): unknown {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    problems.push(`${path}: cannot be read as JSON (${String(error)})`);
    return undefined;
  }
}

function namesRootOf(options: NamesOptions | undefined): string {
  return options?.namesRoot ?? NAMES_ROOT;
}

function unknownKeys(
  value: Record<string, unknown>,
  allowed: readonly string[],
): string[] {
  return Object.keys(value).filter((k) => !allowed.includes(k));
}

/** Reads `gods.json`. Problems are added to `problems`. */
function readGods(root: string, problems: string[]): GodsFile {
  const file = GODS_NAME;
  const out: GodsFile = { pantheons: [], gods: [] };
  const path = join(root, GODS_NAME);
  if (!existsSync(path)) {
    problems.push(`${file}: the file is missing`);
    return out;
  }
  const parsed = readJson(path, problems);
  if (parsed === undefined) return out;
  if (
    !isRecord(parsed) ||
    parsed["format"] !== NAMES_FORMAT ||
    !Array.isArray(parsed["pantheons"])
  ) {
    problems.push(
      `${file}: expected {"format": ${NAMES_FORMAT}, "pantheons": […]}`,
    );
    return out;
  }
  const idPattern = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
  const seen = new Set<string>();
  parsed["pantheons"].forEach((entry: unknown, i) => {
    const at = `${file}: pantheons[${i}]`;
    if (
      !isRecord(entry) ||
      typeof entry["id"] !== "string" ||
      !idPattern.test(entry["id"]) ||
      typeof entry["covers"] !== "string" ||
      entry["covers"] === "" ||
      !isStringList(entry["gods"])
    ) {
      problems.push(`${at}: expected "id", "covers" and a "gods" list`);
      return;
    }
    const pantheon = entry["id"];
    if (out.pantheons.some((p) => p.id === pantheon)) {
      problems.push(`${at}: pantheon "${pantheon}" is listed twice`);
      return;
    }
    out.pantheons.push({ id: pantheon, covers: entry["covers"] });
    for (const id of entry["gods"]) {
      const key = `${pantheon}/${id}`;
      if (!idPattern.test(id)) {
        problems.push(`${at}: badly formed god id "${id}"`);
      } else if (seen.has(key)) {
        problems.push(`${at}: god "${key}" is listed twice`);
      } else {
        seen.add(key);
        out.gods.push({ key, pantheon, id });
      }
    }
  });
  return out;
}

/** The pantheons and the gods of `gods.json`, in the order of the file. */
export function loadGodsFile(options?: NamesOptions): GodsFile {
  const problems: string[] = [];
  const file = readGods(namesRootOf(options), problems);
  if (problems.length > 0) throw new NamesError(problems);
  return file;
}

/** The gods of the map, in the order of `gods.json`. */
export function loadGods(options?: NamesOptions): God[] {
  return loadGodsFile(options).gods;
}

/**
 * The gods a source covers, from the "Covers" cell of SOURCES.md ("Greek",
 * "Roman, Greek", "all"). An unknown word in the cell is a problem.
 */
export function coveredGods(
  source: Source,
  gods: GodsFile,
  problems?: string[],
): God[] {
  const labels = source.covers.split(",").map((l) => l.trim());
  const pantheons = new Set<string>();
  for (const label of labels) {
    if (label === "all") {
      for (const p of gods.pantheons) pantheons.add(p.id);
      continue;
    }
    const pantheon = gods.pantheons.find((p) => p.covers === label);
    if (pantheon === undefined) {
      problems?.push(
        `source "${source.id}": the "Covers" cell of SOURCES.md says "${label}", which is no pantheon of ${GODS_NAME}`,
      );
    } else {
      pantheons.add(pantheon.id);
    }
  }
  return gods.gods.filter((g) => pantheons.has(g.pantheon));
}

/** Writes out the word forms of one entry (stem + endings, or the form). */
export function expandEntry(entry: FormEntry): string[] {
  if (typeof entry.form === "string") return [entry.form];
  if (typeof entry.stem === "string" && Array.isArray(entry.endings)) {
    return entry.endings.map((e) => `${entry.stem ?? ""}${e}`);
  }
  return [];
}

function checkFormEntry(
  value: unknown,
  at: string,
  problems: string[],
): FormEntry | null {
  if (!isRecord(value)) {
    problems.push(`${at}: a form must be an object`);
    return null;
  }
  const extra = unknownKeys(value, [
    "form",
    "stem",
    "endings",
    "kind",
    "flags",
    "case",
    "match",
    "tolerant",
    "note",
  ]);
  if (extra.length > 0) {
    problems.push(`${at}: unknown field "${extra.join('", "')}"`);
    return null;
  }
  const hasForm = value["form"] !== undefined;
  const hasStem = value["stem"] !== undefined || value["endings"] !== undefined;
  if (hasForm === hasStem) {
    problems.push(`${at}: give either "form" or "stem" with "endings"`);
    return null;
  }
  if (hasForm && typeof value["form"] !== "string") {
    problems.push(`${at}: "form" must be a string`);
    return null;
  }
  if (hasStem) {
    const endings = value["endings"];
    if (
      typeof value["stem"] !== "string" ||
      !isStringList(endings) ||
      endings.length === 0
    ) {
      problems.push(
        `${at}: "stem" must be a string and "endings" a list of strings ("" for the bare stem)`,
      );
      return null;
    }
    if (new Set(endings).size !== endings.length) {
      problems.push(`${at}: an ending is listed twice`);
      return null;
    }
  }
  const kind = value["kind"];
  if (kind !== undefined && kind !== "name" && kind !== "epithet") {
    problems.push(`${at}: "kind" must be "name" or "epithet"`);
    return null;
  }
  const flags = value["flags"];
  if (flags !== undefined) {
    if (
      !isStringList(flags) ||
      !flags.every((f) => (FORM_FLAGS as readonly string[]).includes(f))
    ) {
      problems.push(`${at}: "flags" may hold ${FORM_FLAGS.join(", ")}`);
      return null;
    }
  }
  const rule = value["case"];
  if (
    rule !== undefined &&
    rule !== "exact" &&
    rule !== "initial" &&
    rule !== "any"
  ) {
    problems.push(`${at}: "case" must be "exact", "initial" or "any"`);
    return null;
  }
  const match = value["match"];
  if (match !== undefined && match !== "word" && match !== "prefix") {
    problems.push(`${at}: "match" must be "word" or "prefix"`);
    return null;
  }
  if (
    value["tolerant"] !== undefined &&
    typeof value["tolerant"] !== "boolean"
  ) {
    problems.push(`${at}: "tolerant" must be true or false`);
    return null;
  }
  if (value["note"] !== undefined && typeof value["note"] !== "string") {
    problems.push(`${at}: "note" must be a string`);
    return null;
  }
  const entry = value as FormEntry;
  for (const word of expandEntry(entry)) {
    if (word !== word.normalize("NFC") || !isWellFormedForm(word)) {
      problems.push(
        `${at}: "${word}" is not a form: use letters only, with single spaces (or a straight apostrophe) between the words of a phrase`,
      );
      return null;
    }
  }
  const needsNote =
    entry.kind === "epithet" ||
    (entry.flags ?? []).some((f) => f === "ambiguous" || f === "unsure");
  if (needsNote && (entry.note ?? "").trim() === "") {
    problems.push(
      `${at}: an epithet and an ambiguous or unsure form need a "note" that says what was seen in the text`,
    );
    return null;
  }
  return entry;
}

function checkGodEntry(
  value: unknown,
  at: string,
  volumes: readonly VolumeUse[],
  problems: string[],
): GodEntry | null {
  if (!isRecord(value)) {
    problems.push(`${at}: expected an object`);
    return null;
  }
  const extra = unknownKeys(value, [
    "todo",
    "forms",
    "absent",
    "searched",
    "otherWords",
    "see",
    "known",
    "sample",
    "ocr",
    "note",
  ]);
  if (extra.length > 0) {
    problems.push(`${at}: unknown field "${extra.join('", "')}"`);
    return null;
  }
  const kinds = ["todo", "forms", "absent", "see"].filter(
    (k) => value[k] !== undefined,
  );
  if (kinds.length !== 1) {
    problems.push(
      `${at}: give exactly one of "forms", "absent", "see" and "todo"`,
    );
    return null;
  }
  if (value["todo"] !== undefined) {
    if (value["todo"] !== true || Object.keys(value).length !== 1) {
      problems.push(`${at}: a god still to do is written {"todo": true}`);
      return null;
    }
    return { todo: true };
  }
  if (value["note"] !== undefined && typeof value["note"] !== "string") {
    problems.push(`${at}: "note" must be a string`);
    return null;
  }
  const before = problems.length;
  if (value["forms"] !== undefined) {
    const forms = value["forms"];
    if (!Array.isArray(forms) || forms.length === 0) {
      problems.push(`${at}: "forms" must be a list with at least one form`);
      return null;
    }
    forms.forEach((form: unknown, i) =>
      checkFormEntry(form, `${at}.forms[${i}]`, problems),
    );
  } else if (value["absent"] !== undefined) {
    const searched = value["searched"];
    if (
      value["absent"] !== true ||
      !isStringList(searched) ||
      searched.length === 0
    ) {
      problems.push(
        `${at}: an absent god needs "absent": true and the list of "searched" stems`,
      );
      return null;
    }
    for (const stem of searched) {
      if (!isWellFormedForm(stem) || stem.includes(" ")) {
        problems.push(
          `${at}: searched stem "${stem}" must be one word of letters`,
        );
      }
    }
    if (typeof value["note"] !== "string" || value["note"].trim() === "") {
      problems.push(
        `${at}: an absent god needs a "note" that says how this was established`,
      );
    }
    const other = value["otherWords"];
    if (
      other !== undefined &&
      (!Array.isArray(other) ||
        !other.every(
          (o: unknown) =>
            isRecord(o) &&
            typeof o["word"] === "string" &&
            typeof o["note"] === "string" &&
            o["note"] !== "",
        ))
    ) {
      problems.push(`${at}: "otherWords" must be a list of {"word", "note"}`);
    }
  } else if (typeof value["see"] !== "string") {
    problems.push(`${at}: "see" must be the key of another god`);
    return null;
  }
  if (value["absent"] === undefined) {
    for (const field of ["searched", "otherWords"]) {
      if (value[field] !== undefined) {
        problems.push(`${at}: "${field}" is only for an absent god`);
      }
    }
  }
  const ocr = value["ocr"];
  if (ocr !== undefined) {
    if (
      value["forms"] === undefined ||
      !isRecord(ocr) ||
      !Object.values(ocr).every((v) => typeof v === "string")
    ) {
      problems.push(
        `${at}: "ocr" goes with "forms" and maps each recognition error to the form it stands for`,
      );
    } else {
      const words = new Set(
        (Array.isArray(value["forms"])
          ? (value["forms"] as FormEntry[])
          : []
        ).flatMap((f) => (isRecord(f) ? expandEntry(f) : [])),
      );
      for (const [variant, target] of Object.entries(ocr)) {
        if (
          variant !== variant.normalize("NFC") ||
          !isWellFormedForm(variant)
        ) {
          problems.push(
            `${at}: ocr: "${variant}" is not a form (letters, single spaces)`,
          );
        } else if (words.has(variant)) {
          problems.push(`${at}: ocr: "${variant}" is a recorded form already`);
        } else if (!words.has(target as string)) {
          problems.push(
            `${at}: ocr: "${variant}" stands for "${String(target)}", which is not a recorded form of this god`,
          );
        }
      }
    }
  }
  const known = value["known"];
  if (known !== undefined) {
    if (value["absent"] !== undefined) {
      problems.push(`${at}: an absent god cannot have "known" passages`);
    } else if (
      !Array.isArray(known) ||
      !known.every(
        (k: unknown) =>
          isRecord(k) &&
          typeof k["volume"] === "string" &&
          Number.isInteger(k["page"]) &&
          typeof k["how"] === "string" &&
          k["how"].trim() !== "",
      )
    ) {
      problems.push(
        `${at}: "known" must be a list of {"volume", "page", "how"}`,
      );
    } else {
      for (const k of known as KnownPassage[]) {
        if (!volumes.some((v) => v.id === k.volume)) {
          problems.push(
            `${at}: known passage in "${k.volume}", which is not a volume of this map`,
          );
        }
      }
    }
  }
  const sample = value["sample"];
  if (sample !== undefined) {
    if (
      !isRecord(sample) ||
      !Number.isInteger(sample["seed"]) ||
      !Number.isInteger(sample["drawn"]) ||
      !Number.isInteger(sample["confirmed"]) ||
      (sample["confirmed"] as number) > (sample["drawn"] as number) ||
      // A sample of no hits verifies nothing, and none can be confirmed
      // fewer than zero times.
      (sample["drawn"] as number) < 1 ||
      (sample["confirmed"] as number) < 0 ||
      (sample["note"] !== undefined && typeof sample["note"] !== "string")
    ) {
      problems.push(
        `${at}: "sample" must be {"seed", "drawn", "confirmed"} with at least one hit drawn and 0 ≤ confirmed ≤ drawn`,
      );
    }
  }
  return problems.length === before ? (value as GodEntry) : null;
}

interface Context {
  gods: GodsFile;
  ranked: Source[];
  plan: PlanVolume[];
}

/** Checks one parsed map file. `file` is used in messages. */
function checkSourceMap(
  value: unknown,
  file: string,
  expectedSource: string,
  context: Context,
  problems: string[],
): SourceMap | null {
  if (!isRecord(value) || value["format"] !== NAMES_FORMAT) {
    problems.push(`${file}: expected an object with "format": ${NAMES_FORMAT}`);
    return null;
  }
  const extra = unknownKeys(value, [
    "format",
    "source",
    "languages",
    "volumes",
    "gods",
    "probes",
    "note",
    "taggedOnly",
  ]);
  if (extra.length > 0) {
    problems.push(`${file}: unknown field "${extra.join('", "')}"`);
    return null;
  }
  const sourceId = value["source"];
  if (typeof sourceId !== "string" || sourceId !== expectedSource) {
    problems.push(
      `${file}: "source" must be "${expectedSource}", the name of the file`,
    );
    return null;
  }
  const source = context.ranked.find((s) => s.id === sourceId);
  if (source === undefined) {
    problems.push(
      `${file}: unknown source ID "${sourceId}": it is not in the ranked list of SOURCES.md`,
    );
    return null;
  }
  const before = problems.length;
  const languages = value["languages"];
  if (
    !isStringList(languages) ||
    languages.length === 0 ||
    !languages.every(
      (l) => LANGUAGE_TAGS.includes(l) && l !== "mixed" && l !== "und",
    )
  ) {
    problems.push(
      `${file}: "languages" must list the language tags of the pages to search`,
    );
  }
  const taggedOnly = value["taggedOnly"];
  if (taggedOnly !== undefined && typeof taggedOnly !== "boolean") {
    problems.push(`${file}: "taggedOnly" must be true or false`);
  }
  const volumes: VolumeUse[] = [];
  const planned = context.plan.filter((v) => v.sources.includes(sourceId));
  if (!Array.isArray(value["volumes"])) {
    problems.push(`${file}: "volumes" must be a list`);
  } else {
    value["volumes"].forEach((entry: unknown, i) => {
      const at = `${file}: volumes[${i}]`;
      if (
        !isRecord(entry) ||
        typeof entry["id"] !== "string" ||
        typeof entry["content"] !== "string" ||
        entry["content"] === "" ||
        (entry["note"] !== undefined && typeof entry["note"] !== "string") ||
        unknownKeys(entry, ["id", "content", "pages", "note"]).length > 0
      ) {
        problems.push(
          `${at}: expected "id", "content" and optionally "pages" and "note"`,
        );
        return;
      }
      if (!planned.some((p) => p.id === entry["id"])) {
        problems.push(
          `${at}: volume "${entry["id"]}" is not a volume of source "${sourceId}" in the fetch plan`,
        );
        return;
      }
      const pages = entry["pages"];
      if (pages !== undefined) {
        if (
          !Array.isArray(pages) ||
          pages.length !== 2 ||
          !pages.every(
            (p: unknown) => Number.isInteger(p) && (p as number) >= 0,
          ) ||
          (pages[0] as number) > (pages[1] as number)
        ) {
          problems.push(`${at}: "pages" must be [first, last] scan pages`);
          return;
        }
      }
      volumes.push(entry as unknown as VolumeUse);
    });
    // Two uses of one volume must not share a page.
    for (let a = 0; a < volumes.length; a++) {
      for (let b = a + 1; b < volumes.length; b++) {
        const first = volumes[a];
        const second = volumes[b];
        if (
          first === undefined ||
          second === undefined ||
          first.id !== second.id
        )
          continue;
        const [f0, f1] = first.pages ?? [0, Infinity];
        const [s0, s1] = second.pages ?? [0, Infinity];
        if (f0 <= s1 && s0 <= f1) {
          problems.push(
            `${file}: volume "${first.id}" is listed twice for the same scan pages`,
          );
        }
      }
    }
  }
  const probes = value["probes"];
  if (probes !== undefined) {
    if (
      !Array.isArray(probes) ||
      !probes.every(
        (p: unknown) =>
          isRecord(p) &&
          typeof p["volume"] === "string" &&
          Number.isInteger(p["page"]) &&
          typeof p["result"] === "string",
      )
    ) {
      problems.push(
        `${file}: "probes" must be a list of {"volume", "page", "result"}`,
      );
    } else {
      for (const p of probes as RecallProbe[]) {
        if (!volumes.some((v) => v.id === p.volume)) {
          problems.push(
            `${file}: probe in "${p.volume}", which is not a volume of this map`,
          );
        }
      }
    }
  }
  if (value["note"] !== undefined && typeof value["note"] !== "string") {
    problems.push(`${file}: "note" must be a string`);
  }

  const gods: Record<string, GodEntry> = {};
  const covered = coveredGods(source, context.gods, problems);
  if (!isRecord(value["gods"])) {
    problems.push(`${file}: "gods" must be an object keyed by god`);
  } else {
    for (const [key, entry] of Object.entries(value["gods"])) {
      const at = `${file}: ${key}`;
      if (!context.gods.gods.some((g) => g.key === key)) {
        problems.push(
          `${at}: unknown god key (the gods are listed in ${GODS_NAME})`,
        );
        continue;
      }
      if (!covered.some((g) => g.key === key)) {
        problems.push(
          `${at}: source "${sourceId}" does not cover this god (SOURCES.md, "Covers": ${source.covers})`,
        );
        continue;
      }
      const checked = checkGodEntry(entry, at, volumes, problems);
      if (checked !== null) gods[key] = checked;
    }
    for (const god of covered) {
      if (value["gods"][god.key] === undefined) {
        problems.push(
          `${file}: ${god.key} is missing: a covered god needs "forms", "absent", "see" or "todo"`,
        );
      }
    }
  }
  if (problems.length > before) return null;

  // Links: "see" must point to a god of this file that lists forms.
  for (const [key, entry] of Object.entries(gods)) {
    if (entry.see === undefined) continue;
    const target = gods[entry.see];
    if (
      target === undefined ||
      target.forms === undefined ||
      entry.see === key
    ) {
      problems.push(
        `${file}: ${key}: "see" must name another god of this file that lists forms (found "${entry.see}")`,
      );
    }
  }
  // A word form may be listed once per god, and under two gods only when
  // both entries flag it as ambiguous.
  const owners = new Map<string, { god: string; ambiguous: boolean }[]>();
  for (const [key, entry] of Object.entries(gods)) {
    const own = new Set<string>();
    for (const form of entry.forms ?? []) {
      for (const word of expandEntry(form)) {
        if (own.has(word)) {
          problems.push(`${file}: ${key}: the form "${word}" is listed twice`);
          continue;
        }
        own.add(word);
        const list = owners.get(word) ?? [];
        list.push({
          god: key,
          ambiguous: (form.flags ?? []).includes("ambiguous"),
        });
        owners.set(word, list);
      }
    }
    for (const variant of Object.keys(entry.ocr ?? {})) {
      const list = owners.get(variant) ?? [];
      list.push({ god: key, ambiguous: false });
      owners.set(variant, list);
    }
  }
  for (const [word, list] of owners) {
    if (list.length > 1 && !list.every((o) => o.ambiguous)) {
      problems.push(
        `${file}: the form "${word}" is listed for ${list.map((o) => o.god).join(" and ")}: flag it "ambiguous" in each entry, or keep it under one god`,
      );
    }
  }
  if (problems.length > before) return null;
  return {
    source: sourceId,
    languages: languages as string[],
    volumes,
    gods,
    ...(probes === undefined ? {} : { probes: probes as RecallProbe[] }),
    ...(typeof value["note"] === "string" ? { note: value["note"] } : {}),
    ...(taggedOnly === true ? { taggedOnly: true } : {}),
  };
}

interface Loaded {
  map: NameMap;
  problems: string[];
}

/** What every map file is checked against. */
interface Base extends Context {
  /** The problems of `gods.json`. */
  problems: string[];
}

interface CheckedFile {
  map: SourceMap | null;
  problems: string[];
}

const baseCache = new Map<string, Base>();
const fileCache = new Map<string, CheckedFile>();
const mapCache = new Map<string, Loaded>();

/** The key of everything read from one set of folders and files. */
function cacheKey(options: NamesOptions | undefined): string {
  return [
    namesRootOf(options),
    options?.libraryRoot ?? "",
    options?.sourcesPath ?? "",
    options?.planPath ?? "",
  ].join("\n");
}

function readBase(options: NamesOptions | undefined): Base {
  const key = cacheKey(options);
  let base = baseCache.get(key);
  if (base === undefined) {
    const problems: string[] = [];
    base = {
      gods: readGods(namesRootOf(options), problems),
      ranked: loadSources(options?.sourcesPath),
      plan: planVolumes(loadPlan(options?.planPath)),
      problems,
    };
    baseCache.set(key, base);
  }
  return base;
}

/** Reads and checks one map file; each file is checked by itself. */
function readMapFile(
  options: NamesOptions | undefined,
  base: Base,
  file: string,
): CheckedFile {
  const key = `${cacheKey(options)}\n${file}`;
  let checked = fileCache.get(key);
  if (checked === undefined) {
    const problems: string[] = [];
    const parsed = readJson(join(namesRootOf(options), file), problems);
    checked = {
      map:
        parsed === undefined
          ? null
          : checkSourceMap(
              parsed,
              file,
              file.slice(0, -".json".length),
              base,
              problems,
            ),
      problems,
    };
    fileCache.set(key, checked);
  }
  return checked;
}

/**
 * The map files to read: every file of the folder, or with `mapSources` the
 * files of those sources that exist. An ID that is not in the ranked list is
 * left out here; the functions that take a source ID report it.
 */
function mapFiles(options: NamesOptions | undefined, base: Base): string[] {
  const root = namesRootOf(options);
  if (!existsSync(root)) return [];
  if (options?.mapSources === undefined) {
    return readdirSync(root)
      .filter((f) => f.endsWith(".json") && f !== GODS_NAME)
      .sort();
  }
  return [...new Set(options.mapSources)]
    .filter((id) => base.ranked.some((s) => s.id === id))
    .map((id) => `${id}.json`)
    .filter((f) => existsSync(join(root, f)))
    .sort();
}

function readAll(options: NamesOptions | undefined): Loaded {
  const wanted =
    options?.mapSources === undefined
      ? "every file"
      : `only\n${[...new Set(options.mapSources)].sort().join("\n")}`;
  const key = `${cacheKey(options)}\n${wanted}`;
  const cached = mapCache.get(key);
  if (cached !== undefined) return cached;
  const base = readBase(options);
  const problems = [...base.problems];
  const sources = new Map<string, SourceMap>();
  for (const file of mapFiles(options, base)) {
    const checked = readMapFile(options, base, file);
    problems.push(...checked.problems);
    if (checked.map !== null) sources.set(checked.map.source, checked.map);
  }
  // Keep the sources in ranked order.
  const ordered = new Map<string, SourceMap>();
  for (const source of base.ranked) {
    const map = sources.get(source.id);
    if (map !== undefined) ordered.set(source.id, map);
  }
  const loaded = {
    map: {
      pantheons: base.gods.pantheons,
      gods: base.gods.gods,
      sources: ordered,
      ranked: base.ranked,
    },
    problems,
  };
  mapCache.set(key, loaded);
  return loaded;
}

/** The same options, for one source or a few: see `NamesOptions.mapSources`. */
function forSources<T extends NamesOptions>(
  options: T | undefined,
  sources: readonly string[],
): T & { mapSources: readonly string[] } {
  return { ...(options as T), mapSources: sources };
}

/** The sources whose volume this is, by the fetch plan. */
function sourcesOfVolume(
  volume: string,
  options: NamesOptions | undefined,
): string[] {
  return readBase(options)
    .plan.filter((v) => v.id === volume)
    .flatMap((v) => v.sources);
}

/** Forgets the map files read earlier (used after they are rewritten). */
export function clearNameMapCache(): void {
  baseCache.clear();
  fileCache.clear();
  mapCache.clear();
  matcherCache.clear();
}

/**
 * Checks the map files and returns one message per problem. An empty list
 * means the files are well formed and agree with SOURCES.md and the fetch
 * plan. (Whether the forms occur in the books is `verifyNameMap`'s question.)
 * Every file is checked, unless `mapSources` names the ones to check.
 */
export function validateNameMap(options?: NamesOptions): string[] {
  return readAll(options).problems;
}

/**
 * Reads the map: every file, or with `mapSources` the files of those sources.
 * Throws a `NamesError` that lists every problem of the files read.
 */
export function loadNameMap(options?: NamesOptions): NameMap {
  const { map, problems } = readAll(options);
  if (problems.length > 0) throw new NamesError(problems);
  return map;
}

function requireGod(map: NameMap, god: string): void {
  if (!map.gods.some((g) => g.key === god)) {
    throw new NamesError([
      `unknown god "${god}": the keys are <pantheon>/<id>, as listed in sources/names/${GODS_NAME}`,
    ]);
  }
}

function requireSource(map: NameMap, source: string): SourceMap | undefined {
  if (!map.ranked.some((s) => s.id === source)) {
    throw new NamesError([
      `unknown source ID "${source}": it is not in the ranked list of SOURCES.md`,
    ]);
  }
  return map.sources.get(source);
}

/** The word forms of one entry: the recorded forms, then the `ocr` variants. */
export function formsOfEntry(
  god: string,
  source: string,
  entry: GodEntry,
): NameForm[] {
  const out: NameForm[] = [];
  for (const form of entry.forms ?? []) {
    for (const word of expandEntry(form)) {
      out.push({
        god,
        source,
        word,
        entry: form.form ?? form.stem ?? word,
        kind: form.kind ?? "name",
        flags: [...(form.flags ?? [])],
        case: form.case ?? "exact",
        match: form.match ?? "word",
        tolerant: form.tolerant ?? true,
        note: form.note ?? null,
        standsFor: null,
      });
    }
  }
  for (const [variant, target] of Object.entries(entry.ocr ?? {})) {
    const form = out.find((f) => f.word === target);
    if (form === undefined) continue;
    out.push({
      ...form,
      word: variant,
      flags: [...form.flags.filter((f) => f !== "ocr"), "ocr"],
      case: "exact",
      match: "word",
      standsFor: target,
    });
  }
  return out;
}

/**
 * The forms by which a source names a god. For a god whose entry says `see`,
 * these are the forms of the god it points to (`form.god` names that god).
 * Empty when the source has no map, does not cover the god, or records the
 * god as absent.
 */
export function formsFor(
  god: string,
  source: string,
  options?: NamesOptions,
): NameForm[] {
  const map = loadNameMap(forSources(options, [source]));
  requireGod(map, god);
  const sourceMap = requireSource(map, source);
  const entry = sourceMap?.gods[god];
  if (sourceMap === undefined || entry === undefined) return [];
  if (entry.see !== undefined) {
    const target = sourceMap.gods[entry.see];
    return target === undefined ? [] : formsOfEntry(entry.see, source, target);
  }
  return formsOfEntry(god, source, entry);
}

/** The gods whose entry in this source points to `god` with `see`. */
export function sharedWith(sourceMap: SourceMap, god: string): string[] {
  return Object.entries(sourceMap.gods)
    .filter(([, entry]) => entry.see === god)
    .map(([key]) => key);
}

// ---------------------------------------------------------------------------
// The search

/**
 * Flags of a hit: the flags of its form, and
 *
 * - `ocr-fuzzy`: found only by the tolerant search (the stored letters differ
 *   from the form);
 * - `line-break`: a line-break hyphen stands next to the hit, so it may be a
 *   piece of a longer word;
 * - `broken-word`: a stray sign joins the hit to more letters, or an
 *   apostrophe does and what follows is not a genitive "s";
 * - `shared`: the form is listed under another god (`see`).
 */
export type HitFlag =
  FormFlag | "ocr-fuzzy" | "line-break" | "broken-word" | "shared";

/** Flags that mean: read this hit before you use it. */
export const DOUBT_FLAGS: readonly HitFlag[] = [
  "ambiguous",
  "unsure",
  "ocr-fuzzy",
  "line-break",
  "broken-word",
];

export interface NameHit {
  /** The god that was searched. */
  god: string;
  /** The god whose entry lists the form (differs from `god` for `shared`). */
  listedUnder: string;
  /** Other gods for whom this hit is evidence too (entries with `see`). */
  alsoFor: string[];
  source: string;
  volume: string;
  /** What the pages are in this source: `text`, `notes`. */
  content: string;
  /** Scan page index. */
  page: number;
  /** The printed page number, as the scan library records it. */
  printed: string | null;
  lang: string;
  /** Line on the page and character in the line, both from 1. */
  line: number;
  column: number;
  /** Offset of the hit in the page text. */
  offset: number;
  /** The characters of the page that matched, as stored. */
  matched: string;
  /**
   * The recorded form that matched. For a recognition error listed under
   * `ocr`, the form it stands for.
   */
  form: string;
  /** The word of the map that matched: `form`, or the `ocr` variant. */
  recorded: string;
  kind: FormKind;
  flags: HitFlag[];
  /** The hit is the first word of its line (in verse always a capital). */
  lineStart: boolean;
  note: string | null;
  /** The line of the hit with the lines around it. */
  context: string;
}

export function isDoubtful(hit: Pick<NameHit, "flags">): boolean {
  return hit.flags.some((f) => DOUBT_FLAGS.includes(f));
}

export interface FindOptions extends NamesOptions {
  /** Search these sources only. Default: every source with a map. */
  sources?: string[];
  /** Search these volumes only. */
  volumes?: string[];
  /** Search this scan page only (with one volume). */
  page?: number;
  /** The tolerant search for recognition errors. Default: on. */
  ocr?: boolean;
  /**
   * Language tags of the pages to search. Default: the languages of the map
   * file, and the pages tagged `mixed` or `und`. `"all"`: every page.
   */
  langs?: string[] | "all";
  /** Lines of context before and after the line of a hit. Default 1. */
  contextLines?: number;
}

const matcherCache = new Map<string, Matcher<NameForm>>();
const tokenCache = new WeakMap<Page, PageTokens>();

/** The words of a page (cached). */
export function tokensOf(page: Page): PageTokens {
  let tokens = tokenCache.get(page);
  if (tokens === undefined) {
    tokens = tokenise(page.text);
    tokenCache.set(page, tokens);
  }
  return tokens;
}

function matcherOf(
  sourceMap: SourceMap,
  options: NamesOptions | undefined,
): Matcher<NameForm> {
  const key = `${cacheKey(options)}\n${sourceMap.source}`;
  let matcher = matcherCache.get(key);
  if (matcher === undefined) {
    const forms: MatchForm<NameForm>[] = [];
    for (const [god, entry] of Object.entries(sourceMap.gods)) {
      for (const form of formsOfEntry(god, sourceMap.source, entry)) {
        forms.push({
          text: form.word,
          case: form.case,
          prefix: form.match === "prefix",
          tolerant: form.tolerant,
          ref: form,
        });
      }
    }
    matcher = compileForms(forms);
    matcherCache.set(key, matcher);
  }
  return matcher;
}

/** The use of a scan page in a source, or undefined when it is not used. */
export function useOfPage(
  sourceMap: SourceMap,
  volume: string,
  page: number,
): VolumeUse | undefined {
  return sourceMap.volumes.find(
    (v) =>
      v.id === volume &&
      (v.pages === undefined || (v.pages[0] <= page && page <= v.pages[1])),
  );
}

function contextOf(tokens: PageTokens, line: number, around: number): string {
  const first = Math.max(1, line - around);
  const last = Math.min(tokens.lineStarts.length, line + around);
  const start = tokens.lineStarts[first - 1] ?? 0;
  const end =
    last < tokens.lineStarts.length
      ? (tokens.lineStarts[last] ?? tokens.text.length) - 1
      : tokens.text.length;
  return tokens.text.slice(start, end);
}

/** The language tags of the pages that are searched when none are asked for. */
export function defaultLanguages(sourceMap: SourceMap): string[] {
  return sourceMap.taggedOnly === true
    ? [...sourceMap.languages]
    : [...sourceMap.languages, "mixed", "und"];
}

function searchedLanguages(
  sourceMap: SourceMap,
  options: FindOptions,
): Set<string> | null {
  if (options.langs === "all") return null;
  return new Set(options.langs ?? defaultLanguages(sourceMap));
}

interface PageHit {
  raw: RawHit<NameForm>;
  use: VolumeUse;
}

/** Every hit of every god of one source on one page. */
function hitsOnPage(
  sourceMap: SourceMap,
  volume: Volume,
  page: Page,
  options: FindOptions,
): PageHit[] {
  const use = useOfPage(sourceMap, volume.meta.id, page.index);
  if (use === undefined || page.text === "") return [];
  const langs = searchedLanguages(sourceMap, options);
  if (langs !== null && !langs.has(page.lang)) return [];
  const matcher = matcherOf(sourceMap, options);
  const raw = matchPage(matcher, tokensOf(page), { ocr: options.ocr ?? true });
  // The longer form wins for one god: inside "syn Saturna" (a by-name of
  // Zeus) the bare "Saturna", recorded for Zeus too, is not a second hit.
  const kept = raw.filter(
    (hit) =>
      !raw.some(
        (other) =>
          other !== hit &&
          other.ref.god === hit.ref.god &&
          other.start <= hit.start &&
          hit.end <= other.end &&
          other.end - other.start > hit.end - hit.start,
      ),
  );
  // A tolerant match can fit two forms of one god ("Minęrwa": Minerwa and
  // Minerwą). It is one hit; the form recorded first stands for it.
  const seen = new Set<string>();
  const unique = kept.filter((hit) => {
    if (hit.via !== "fold") return true;
    const key = `${hit.ref.god}\n${hit.start}\n${hit.end}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return unique.map((hit) => ({ raw: hit, use }));
}

function toHit(
  god: string,
  sourceMap: SourceMap,
  volume: Volume,
  page: Page,
  found: PageHit,
  options: FindOptions,
): NameHit {
  const { raw, use } = found;
  const form = raw.ref;
  const flags: HitFlag[] = [...form.flags];
  if (raw.via === "fold") flags.push("ocr-fuzzy");
  if (raw.lineBreak) flags.push("line-break");
  if (raw.brokenWord) flags.push("broken-word");
  if (form.god !== god) flags.push("shared");
  return {
    god,
    listedUnder: form.god,
    alsoFor: [form.god, ...sharedWith(sourceMap, form.god)].filter(
      (g) => g !== god,
    ),
    source: sourceMap.source,
    volume: volume.meta.id,
    content: use.content,
    page: page.index,
    printed: page.printed,
    lang: page.lang,
    line: raw.line,
    column: raw.column,
    offset: raw.start,
    matched: raw.matched,
    form: form.standsFor ?? form.word,
    recorded: form.word,
    kind: form.kind,
    flags,
    lineStart: raw.lineStart,
    note: form.note,
    context: contextOf(tokensOf(page), raw.line, options.contextLines ?? 1),
  };
}

function libraryOptions(
  options: NamesOptions | undefined,
): { root: string } | undefined {
  return options?.libraryRoot === undefined
    ? undefined
    : { root: options.libraryRoot };
}

/** The volumes of a map that are in the library, in the library's order. */
export function storedVolumes(
  sourceMap: SourceMap,
  options?: NamesOptions,
): VolumeMeta[] {
  const wanted = new Set(sourceMap.volumes.map((v) => v.id));
  return listVolumes(libraryOptions(options)).filter((v) => wanted.has(v.id));
}

export interface SearchedPage {
  volume: Volume;
  page: Page;
  use: VolumeUse;
}

/**
 * The pages of a source that the search reads: the stored volumes of its map,
 * the scan pages the map uses, in the languages asked for.
 */
export function searchedPages(
  sourceMap: SourceMap,
  options: FindOptions = {},
): SearchedPage[] {
  const out: SearchedPage[] = [];
  const langs = searchedLanguages(sourceMap, options);
  for (const meta of storedVolumes(sourceMap, options)) {
    if (options.volumes !== undefined && !options.volumes.includes(meta.id))
      continue;
    const volume = loadVolume(meta.id, libraryOptions(options));
    for (const page of volume.pages) {
      if (options.page !== undefined && page.index !== options.page) continue;
      if (page.text === "") continue;
      if (langs !== null && !langs.has(page.lang)) continue;
      const use = useOfPage(sourceMap, meta.id, page.index);
      if (use !== undefined) out.push({ volume, page, use });
    }
  }
  return out;
}

/**
 * Every hit of every form of one source, each under the god whose entry
 * lists the form (gods that say `see` get no hits of their own here).
 */
export function findInSource(
  source: string,
  options: FindOptions = {},
): NameHit[] {
  const map = loadNameMap(forSources(options, [source]));
  const sourceMap = requireSource(map, source);
  if (sourceMap === undefined) return [];
  const hits: NameHit[] = [];
  for (const { volume, page } of searchedPages(sourceMap, options)) {
    for (const found of hitsOnPage(sourceMap, volume, page, options)) {
      hits.push(
        toHit(found.raw.ref.god, sourceMap, volume, page, found, options),
      );
    }
  }
  return hits;
}

/**
 * Finds every place where a source names a god. The hits come in book order:
 * sources by rank, then volumes, scan pages and positions on the page.
 *
 * Hits whose flags include one of `DOUBT_FLAGS` have to be read before use
 * (`isDoubtful`).
 *
 * Without `sources` every map file is read, and a faulty one stops the
 * search; with `sources` only the files of those sources are read.
 */
export function findGod(god: string, options: FindOptions = {}): NameHit[] {
  // With `sources`, only the map files of those sources are read.
  const map = loadNameMap(
    options.sources === undefined
      ? options
      : forSources(options, options.sources),
  );
  requireGod(map, god);
  for (const id of options.sources ?? []) requireSource(map, id);
  const hits: NameHit[] = [];
  for (const sourceMap of map.sources.values()) {
    if (
      options.sources !== undefined &&
      !options.sources.includes(sourceMap.source)
    )
      continue;
    const entry = sourceMap.gods[god];
    if (entry === undefined || entry.absent === true || entry.todo === true) {
      continue;
    }
    const owner = entry.see ?? god;
    for (const { volume, page } of searchedPages(sourceMap, options)) {
      for (const found of hitsOnPage(sourceMap, volume, page, options)) {
        if (found.raw.ref.god !== owner) continue;
        hits.push(toHit(god, sourceMap, volume, page, found, options));
      }
    }
  }
  return hits;
}

export interface PageGods {
  god: string;
  source: string;
  hits: NameHit[];
}

/**
 * The gods named on one scan page, with their hits, for every source that
 * uses the page. A god whose entry says `see` is listed beside the god it
 * points to.
 */
export function godsOnPage(
  volumeId: string,
  pageIndex: number,
  options: FindOptions = {},
): PageGods[] {
  // Only the maps that can use the page are read: those of the sources asked
  // for, or else of the sources whose volume this is.
  const map = loadNameMap(
    forSources(options, options.sources ?? sourcesOfVolume(volumeId, options)),
  );
  const volume = loadVolume(volumeId, libraryOptions(options));
  const page = volume.pages.find((p) => p.index === pageIndex);
  if (page === undefined) {
    throw new NamesError([
      `volume "${volumeId}" has no scan page ${pageIndex}`,
    ]);
  }
  const out: PageGods[] = [];
  for (const sourceMap of map.sources.values()) {
    if (
      options.sources !== undefined &&
      !options.sources.includes(sourceMap.source)
    )
      continue;
    const found = hitsOnPage(sourceMap, volume, page, options);
    for (const god of map.gods) {
      const entry = sourceMap.gods[god.key];
      if (entry === undefined || entry.absent === true || entry.todo === true) {
        continue;
      }
      const owner = entry.see ?? god.key;
      const hits = found
        .filter((f) => f.raw.ref.god === owner)
        .map((f) => toHit(god.key, sourceMap, volume, page, f, options));
      if (hits.length > 0)
        out.push({ god: god.key, source: sourceMap.source, hits });
    }
  }
  return out;
}
