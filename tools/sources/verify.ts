// Verifies the source library.
//
//   node tools/sources/verify.ts              integrity of what is stored
//   node tools/sources/verify.ts --complete   also: nothing is left to fetch
//
// Integrity (always checked; any failure exits 1):
//   - docs/SOURCES.md parses and sources/fetch-plan.json agrees with its
//     "Where to read" table, row by row and scan by scan;
//   - every source ID in the plan and in the manifest is in SOURCES.md;
//   - every volume in the manifest is in the plan, with the same scan,
//     sources, label, printing and languages, and in the order of the plan;
//   - the record of every volume is one the fetch tool writes for that scan
//     (tools/lib/library-records.ts): its addresses, its text format, its
//     date, its removals, and a number of scan pages that agrees with the
//     scan's own page list;
//   - every stored file matches its recorded sha256 and size, and no file or
//     folder is in the library without a record;
//   - every text file parses, and its pages agree with the manifest counts.
//
// --complete adds the "done when" of task 1.3: every scan of "Where to read"
// is in the library, or the plan records why it has no text. Without the
// option, scans that are not fetched yet are listed as a note.

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

import { isExpectedError } from "../lib/errors.ts";
import {
  IMAGES_NAME,
  LIBRARY_ROOT,
  MANIFEST_NAME,
  TEXT_NAME,
  listVolumes,
  loadVolume,
  printedNumberBreaks,
  verifyChecksums,
} from "../lib/library.ts";
import type { Page, VolumeMeta } from "../lib/library.ts";
import { checkRecord, firstOutOfOrder } from "../lib/library-records.ts";
import { checkPlan, loadPlan, planVolumes } from "../lib/plan.ts";
import type { PlanVolume } from "../lib/plan.ts";
import { loadSourcesFile, unknownSourceIds } from "../lib/sources.ts";

function sameList(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((value, i) => value === b[i]);
}

function checkVolume(
  meta: VolumeMeta,
  planned: PlanVolume | undefined,
): string[] {
  const problems: string[] = [];
  const at = `volume "${meta.id}"`;
  if (planned === undefined) {
    return [`${at} is in the library but not in sources/fetch-plan.json`];
  }
  if (planned.text === "none") {
    problems.push(`${at} is in the library, but the plan says it has no text`);
  }
  if (
    meta.origin.scanUrl !== planned.scanUrl ||
    meta.origin.id !== planned.originId ||
    meta.origin.provider !== planned.provider
  ) {
    problems.push(
      `${at}: stored from ${meta.origin.scanUrl}, the plan names ${planned.scanUrl}`,
    );
  }
  if (!sameList(meta.sources, planned.sources)) {
    problems.push(
      `${at}: sources are ${meta.sources.join(", ")}, the plan gives ${planned.sources.join(", ")}`,
    );
  }
  if (meta.printing !== planned.printing) {
    problems.push(
      `${at}: printing is "${meta.printing}", the plan says "${planned.printing}"`,
    );
  }
  if (!sameList(meta.languages, planned.languages)) {
    problems.push(
      `${at}: languages are ${meta.languages.join(", ")}, the plan gives ${planned.languages.join(", ")} (fetch the volume again)`,
    );
  }
  return problems;
}

/** The record of a volume against its scan: see tools/lib/library-records.ts. */
function checkStoredRecord(meta: VolumeMeta, planned: PlanVolume): string[] {
  let pages: Page[] | null = null;
  try {
    pages = loadVolume(meta.id).pages;
  } catch {
    // A text that cannot be read is reported by the checksums.
  }
  const imagesPath = join(LIBRARY_ROOT, meta.id, IMAGES_NAME);
  const images = existsSync(imagesPath)
    ? readFileSync(imagesPath, "utf8")
    : null;
  return checkRecord(meta, planned, pages, images);
}

function checkPages(meta: VolumeMeta): string[] {
  const problems: string[] = [];
  const at = `volume "${meta.id}"`;
  let pages: Page[];
  try {
    pages = loadVolume(meta.id).pages;
  } catch (error) {
    return [error instanceof Error ? error.message : String(error)];
  }
  const withText = pages.filter((p) => p.text !== "").length;
  const withNumber = pages.filter((p) => p.printed !== null).length;
  if (pages.length !== meta.pageCount) {
    problems.push(
      `${at}: ${TEXT_NAME} has ${pages.length} pages, the manifest records ${meta.pageCount}`,
    );
  }
  if (withText !== meta.pagesWithText) {
    problems.push(
      `${at}: ${withText} pages have text, the manifest records ${meta.pagesWithText}`,
    );
  }
  if (withNumber !== meta.pagesWithPrintedNumber) {
    problems.push(
      `${at}: ${withNumber} pages have a printed number, the manifest records ${meta.pagesWithPrintedNumber}`,
    );
  }
  if (
    JSON.stringify(printedNumberBreaks(pages)) !==
    JSON.stringify(meta.printedNumberBreaks)
  ) {
    problems.push(
      `${at}: the breaks in the printed page numbers differ from the manifest`,
    );
  }
  const byLanguage: Record<string, number> = {};
  for (const page of pages) {
    byLanguage[page.lang] = (byLanguage[page.lang] ?? 0) + 1;
    if (!["und", "mixed", ...meta.languages].includes(page.lang)) {
      problems.push(
        `${at}: page ${page.index} is tagged "${page.lang}", which is not a language of the volume`,
      );
    }
  }
  const recorded = Object.entries(meta.pagesByLanguage).sort();
  const counted = Object.entries(byLanguage).sort();
  if (JSON.stringify(recorded) !== JSON.stringify(counted)) {
    problems.push(`${at}: the pages per language differ from the manifest`);
  }
  return problems;
}

/** Files and folders under the library root that no record accounts for. */
function strayFiles(volumes: readonly VolumeMeta[]): string[] {
  const problems: string[] = [];
  if (!existsSync(LIBRARY_ROOT)) return problems;
  // Names that start with a dot (files a file manager leaves) are passed over.
  for (const name of readdirSync(LIBRARY_ROOT)) {
    const path = join(LIBRARY_ROOT, name);
    if (name === MANIFEST_NAME || name.startsWith(".")) continue;
    const meta = volumes.find((v) => v.id === name);
    if (meta === undefined || !statSync(path).isDirectory()) {
      problems.push(
        `sources/library/${name} is not recorded in ${MANIFEST_NAME}`,
      );
      continue;
    }
    for (const file of readdirSync(path)) {
      if (!file.startsWith(".") && !(file in meta.files)) {
        problems.push(
          `sources/library/${name}/${file} is not recorded in ${MANIFEST_NAME}`,
        );
      }
    }
  }
  return problems;
}

function main(argv: string[]): number {
  const complete = argv.includes("--complete");
  const unknownOption = argv.find((a) => a !== "--complete");
  if (unknownOption !== undefined) {
    console.error(`unknown option ${unknownOption}`);
    console.error("usage: node tools/sources/verify.ts [--complete]");
    return 2;
  }
  const problems: string[] = [];
  const notes: string[] = [];
  let volumes: VolumeMeta[] = [];
  let planned: PlanVolume[] = [];
  try {
    const sources = loadSourcesFile();
    const plan = loadPlan();
    problems.push(
      ...checkPlan(plan, sources).map((p) => `fetch plan and SOURCES.md: ${p}`),
    );
    planned = planVolumes(plan);
    volumes = listVolumes();
    for (const id of unknownSourceIds(
      planned.flatMap((v) => v.sources),
      sources.sources,
    )) {
      problems.push(`fetch plan: unknown source ID "${id}"`);
    }
    for (const meta of volumes) {
      for (const id of unknownSourceIds(meta.sources, sources.sources)) {
        problems.push(`volume "${meta.id}": unknown source ID "${id}"`);
      }
      const inPlan = planned.find((v) => v.id === meta.id);
      problems.push(...checkVolume(meta, inPlan));
      if (inPlan !== undefined)
        problems.push(...checkStoredRecord(meta, inPlan));
    }
    const misplaced = firstOutOfOrder(
      volumes.map((v) => v.id),
      planned.map((v) => v.id),
    );
    if (misplaced !== null) {
      problems.push(
        `volume "${misplaced}" does not stand in the manifest where the plan has it (the fetch tool writes the volumes in the order of the plan)`,
      );
    }
    const checksumProblems = verifyChecksums();
    problems.push(...checksumProblems.map((p) => p.message));
    problems.push(...strayFiles(volumes));
    for (const meta of volumes) {
      if (!checksumProblems.some((p) => p.volume === meta.id)) {
        problems.push(...checkPages(meta));
      }
    }
  } catch (error) {
    if (isExpectedError(error)) {
      problems.push(error.message);
    } else {
      throw error;
    }
  }
  const stored = new Set(volumes.map((v) => v.id));
  const pending = planned.filter(
    (v) => v.text === "recognised" && !stored.has(v.id),
  );
  const withoutText = planned.filter((v) => v.text === "none");
  for (const volume of pending) {
    const line = `scan not in the library: ${volume.id} (${volume.scanUrl})`;
    if (complete) problems.push(line);
    else notes.push(line);
  }
  console.log(
    `source library: ${volumes.length} of ${planned.length} scans stored, ${withoutText.length} without recognised text by plan, ${pending.length} not fetched yet`,
  );
  for (const volume of withoutText) {
    console.log(`  no text: ${volume.id}: ${volume.reason ?? ""}`);
  }
  for (const note of notes) console.log(`  note: ${note}`);
  if (problems.length > 0) {
    for (const problem of problems) console.error(`FAIL: ${problem}`);
    console.error(`${problems.length} problem(s)`);
    return 1;
  }
  console.log(
    complete
      ? "ok: checksums, records and completeness"
      : "ok: checksums and records (run with --complete to require every scan)",
  );
  return 0;
}

process.exitCode = main(process.argv.slice(2));
