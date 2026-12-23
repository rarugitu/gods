// The fetch plan (sources/fetch-plan.json): which scan of SOURCES.md, "Where
// to read", becomes which volume of the library.
//
// SOURCES.md stays the authority. The plan adds only what the table does not
// say: a short id per scan, the languages of the volume, the printing of each
// volume where one cell covers several, and whether the scan has recognised
// text at all. `checkPlan` proves that plan and table agree.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { DETECTABLE_LANGUAGES } from "./lang.ts";
import { VOLUME_ID_PATTERN } from "./library.ts";
import type { ScanProvider, SourcesFile } from "./sources.ts";

export const PLAN_PATH: string = fileURLToPath(
  new URL("../../sources/fetch-plan.json", import.meta.url),
);
export const PLAN_FORMAT = 1;

export interface PlanVolumeEntry {
  /** Short stable id; the folder name under sources/library/. */
  id: string;
  /** Which part of the work this scan is, e.g. "vol. 1". */
  label: string;
  provider: ScanProvider;
  originId: string;
  scanUrl: string;
  /** The printing of this scan, taken from the row's "Printing" cell. */
  printing: string;
  /** Languages of the volume; candidates for the page language tags. */
  languages: string[];
  /** "recognised": the scan has recognised text. "none": it has not. */
  text: "recognised" | "none";
  /** Required with `text: "none"`: why there is no text in the library. */
  reason?: string;
}

export interface PlanRow {
  /** The "#" cell of the row in "Where to read", e.g. "1, 6". */
  row: string;
  /** Source IDs of the ranks in `row`. */
  sources: string[];
  /** The "Printing" cell of the row, exactly as in SOURCES.md. */
  printing: string;
  volumes: PlanVolumeEntry[];
}

export interface PlanVolume extends PlanVolumeEntry {
  sources: string[];
  row: string;
}

export interface Plan {
  format: number;
  rows: PlanRow[];
}

export class PlanError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PlanError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function stringList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((v) => typeof v === "string");
}

/** Checks the shape of a parsed plan. `file` is used in error messages. */
export function parsePlan(
  value: unknown,
  file: string = "fetch-plan.json",
): Plan {
  if (!isRecord(value) || value["format"] !== PLAN_FORMAT) {
    throw new PlanError(
      `${file}: expected an object with "format": ${PLAN_FORMAT}`,
    );
  }
  const rows = value["rows"];
  if (!Array.isArray(rows)) {
    throw new PlanError(`${file}: "rows" must be a list`);
  }
  const seen = new Set<string>();
  rows.forEach((row: unknown, r) => {
    const at = `${file}: rows[${r}]`;
    if (
      !isRecord(row) ||
      typeof row["row"] !== "string" ||
      !stringList(row["sources"]) ||
      typeof row["printing"] !== "string" ||
      !Array.isArray(row["volumes"]) ||
      row["volumes"].length === 0
    ) {
      throw new PlanError(
        `${at}: expected "row", "sources", "printing" and a non-empty "volumes" list`,
      );
    }
    row["volumes"].forEach((volume: unknown, v) => {
      const where = `${at}.volumes[${v}]`;
      if (!isRecord(volume)) throw new PlanError(`${where}: not an object`);
      const id = volume["id"];
      if (typeof id !== "string" || !VOLUME_ID_PATTERN.test(id)) {
        throw new PlanError(`${where}: badly formed volume id ${String(id)}`);
      }
      if (seen.has(id)) {
        throw new PlanError(`${where}: duplicate volume id "${id}"`);
      }
      seen.add(id);
      for (const key of ["label", "originId", "scanUrl", "printing"]) {
        if (typeof volume[key] !== "string" || volume[key] === "") {
          throw new PlanError(`${where} (${id}): "${key}" is missing`);
        }
      }
      if (
        volume["provider"] !== "archive.org" &&
        volume["provider"] !== "polona"
      ) {
        throw new PlanError(
          `${where} (${id}): "provider" must be "archive.org" or "polona"`,
        );
      }
      const languages = volume["languages"];
      if (
        !stringList(languages) ||
        languages.length === 0 ||
        !languages.every((l) => DETECTABLE_LANGUAGES.includes(l))
      ) {
        throw new PlanError(
          `${where} (${id}): "languages" must list one or more of ${DETECTABLE_LANGUAGES.join(", ")}`,
        );
      }
      if (volume["text"] !== "recognised" && volume["text"] !== "none") {
        throw new PlanError(
          `${where} (${id}): "text" must be "recognised" or "none"`,
        );
      }
      const reason = volume["reason"];
      if (volume["text"] === "none") {
        if (typeof reason !== "string" || reason.trim() === "") {
          throw new PlanError(
            `${where} (${id}): a volume without text needs a "reason"`,
          );
        }
      } else if (reason !== undefined) {
        throw new PlanError(
          `${where} (${id}): "reason" is only for volumes with "text": "none"`,
        );
      }
    });
  });
  return value as unknown as Plan;
}

export function loadPlan(path: string = PLAN_PATH): Plan {
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    throw new PlanError(`${path}: cannot be read as JSON (${String(error)})`);
  }
  return parsePlan(
    parsed,
    path === PLAN_PATH ? "sources/fetch-plan.json" : path,
  );
}

/** Every volume of the plan, in order, with the sources of its row. */
export function planVolumes(plan: Plan): PlanVolume[] {
  return plan.rows.flatMap((row) =>
    row.volumes.map((volume) => ({
      ...volume,
      sources: row.sources,
      row: row.row,
    })),
  );
}

/**
 * Compares the plan with "Where to read". Returns one message per
 * disagreement; an empty list means they agree row by row and scan by scan.
 */
export function checkPlan(plan: Plan, sources: SourcesFile): string[] {
  const problems: string[] = [];
  const table = sources.whereToRead;
  if (plan.rows.length !== table.length) {
    problems.push(
      `the plan has ${plan.rows.length} rows, "Where to read" has ${table.length}`,
    );
  }
  for (let i = 0; i < Math.max(plan.rows.length, table.length); i++) {
    const planned = plan.rows[i];
    const listed = table[i];
    if (planned === undefined) {
      if (listed !== undefined) {
        problems.push(
          `SOURCES.md line ${listed.line} (${listed.work}) has no row in the plan`,
        );
      }
      continue;
    }
    if (listed === undefined) {
      problems.push(`plan row "${planned.row}" is not in "Where to read"`);
      continue;
    }
    const at = `plan row "${planned.row}" (SOURCES.md line ${listed.line})`;
    if (planned.row !== listed.ranks.join(", ")) {
      problems.push(
        `${at}: the table's "#" cell is "${listed.ranks.join(", ")}"`,
      );
      continue;
    }
    if (planned.sources.join(",") !== listed.sourceIds.join(",")) {
      problems.push(
        `${at}: sources are ${planned.sources.join(", ")}, the table gives ${listed.sourceIds.join(", ")}`,
      );
    }
    if (planned.printing !== listed.printing) {
      problems.push(
        `${at}: printing is "${planned.printing}", the table says "${listed.printing}"`,
      );
    }
    if (planned.volumes.length !== listed.scans.length) {
      problems.push(
        `${at}: ${planned.volumes.length} volumes, the table links ${listed.scans.length} scans`,
      );
      continue;
    }
    planned.volumes.forEach((volume, v) => {
      const scan = listed.scans[v];
      if (scan === undefined) return;
      if (
        volume.scanUrl !== scan.url ||
        volume.provider !== scan.provider ||
        volume.originId !== scan.originId
      ) {
        problems.push(
          `${at}: volume "${volume.id}" points to ${volume.scanUrl}, the table links ${scan.url}`,
        );
      }
      if (
        !planned.printing.includes(volume.printing) &&
        !samePrinting(volume.printing, planned.printing)
      ) {
        problems.push(
          `${at}: volume "${volume.id}" has printing "${volume.printing}", which is not part of the row's "${planned.printing}"`,
        );
      }
    });
  }
  return problems;
}

/**
 * A volume's printing may reword a cell that covers two volumes at once
 * ("1930 reprints of 1916 and 1918" → "1930 reprint of 1916"). It must still
 * use only words and years of the cell (plural "s" aside).
 */
function samePrinting(volumePrinting: string, rowPrinting: string): boolean {
  const words = (s: string): string[] =>
    s
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter((w) => w !== "")
      .map((w) => (/^[a-z]{4,}s$/.test(w) ? w.slice(0, -1) : w));
  const allowed = new Set(words(rowPrinting));
  return words(volumePrinting).every((w) => allowed.has(w));
}
