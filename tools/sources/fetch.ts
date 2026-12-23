// Fetches volumes of the source library from their scans.
//
//   node tools/sources/fetch.ts <volume-id>…     fetch the named volumes
//   node tools/sources/fetch.ts --all            fetch every volume of the plan
//   node tools/sources/fetch.ts --list           show the plan and what is stored
//   … --force                                    fetch again even if stored
//
// Which scan is which volume is set in sources/fetch-plan.json. A volume
// that is in the library with matching checksums is skipped unless --force
// is given. Requests go out one at a time with a pause in between.
//
// Exit status: 0 every named volume is stored (or has no text by plan),
// 1 a volume could not be fetched, 2 wrong usage.

import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { describeError, isExpectedError } from "../lib/errors.ts";
import {
  ARCHIVE,
  FetchError,
  POLONA,
  archiveFiles,
  archivePageNumbers,
  archivePages,
  assembleVolume,
  polonaImages,
  polonaPageList,
  polonaPages,
  polonaRecord,
} from "../lib/fetchers.ts";
import type { AssembledVolume } from "../lib/fetchers.ts";
import { BlockedHostError, politeGet } from "../lib/http.ts";
import {
  IMAGES_NAME,
  LIBRARY_ROOT,
  MANIFEST_FORMAT,
  MANIFEST_NAME,
  TEXT_NAME,
  clearVolumeCache,
  loadManifest,
  stableJson,
  verifyChecksums,
} from "../lib/library.ts";
import type { VolumeMeta } from "../lib/library.ts";
import { checkPlan, loadPlan, planVolumes } from "../lib/plan.ts";
import type { PlanVolume } from "../lib/plan.ts";
import { loadSourcesFile } from "../lib/sources.ts";
import { readZip } from "../lib/zip.ts";

const log = (line: string): void => {
  console.log(line);
};

function parseJson(body: Buffer, url: string): unknown {
  try {
    return JSON.parse(body.toString("utf8")) as unknown;
  } catch {
    throw new FetchError(`${url} did not answer with JSON`);
  }
}

async function fetchPolona(plan: PlanVolume, today: string): Promise<AssembledVolume> {
  const id = plan.originId;
  const contents = await politeGet(POLONA.contents(id), { log });
  const list = polonaPageList(parseJson(contents.body, contents.url));
  if (!list.some((p) => p.hasAlto)) {
    throw new FetchError(
      `Polona has no recognised text for ${plan.scanUrl}; if that is expected, set "text": "none" with a reason in the plan`,
    );
  }
  const details = await politeGet(POLONA.record(id), { log });
  const archive = await politeGet(POLONA.alto(id), { log, timeoutMs: 600_000 });
  const entries = new Map(readZip(archive.body).map((e) => [e.name, e]));
  const rawPages = polonaPages(list, (index) => {
    const entry = entries.get(`pages/page${index}.xml`);
    return entry === undefined ? null : entry.read().toString("utf8");
  });
  const stray = [...entries.keys()].filter((name) => {
    const n = /^pages\/page([0-9]+)\.xml$/.exec(name)?.[1];
    return name !== "pages/" && (n === undefined || Number(n) >= list.length);
  });
  if (stray.length > 0) {
    throw new FetchError(
      `Polona: the ALTO archive holds files that match no page: ${stray.slice(0, 5).join(", ")}`,
    );
  }
  return assembleVolume(
    plan,
    rawPages,
    {
      provider: "polona",
      id,
      scanUrl: plan.scanUrl,
      textFormat: "alto",
      fetched: [contents.url, details.url, archive.url],
      record: polonaRecord(parseJson(details.body, details.url)),
    },
    today,
    { [IMAGES_NAME]: polonaImages(list) },
  );
}

async function fetchArchive(plan: PlanVolume, today: string): Promise<AssembledVolume> {
  const id = plan.originId;
  const metadata = await politeGet(ARCHIVE.metadata(id), { log });
  const files = archiveFiles(parseJson(metadata.body, metadata.url));
  const fetched = [metadata.url];
  const djvu = await politeGet(ARCHIVE.file(id, files.djvuXml), {
    log,
    timeoutMs: 900_000,
  });
  fetched.push(djvu.url);
  let numbers = new Map<number, string>();
  if (files.pageNumbers !== null) {
    const answer = await politeGet(ARCHIVE.file(id, files.pageNumbers), { log });
    fetched.push(answer.url);
    numbers = archivePageNumbers(parseJson(answer.body, answer.url));
  }
  const rawPages = archivePages(djvu.body.toString("utf8"), numbers);
  return assembleVolume(
    plan,
    rawPages,
    {
      provider: "archive.org",
      id,
      scanUrl: plan.scanUrl,
      textFormat: "djvu-xml",
      fetched,
      record: files.record,
    },
    today,
  );
}

function store(volume: AssembledVolume, order: readonly string[]): void {
  const folder = join(LIBRARY_ROOT, volume.meta.id);
  const manifest = loadManifest();
  const previous = manifest.volumes.find((v) => v.id === volume.meta.id);
  // The fetch date says when this text was first obtained: it is kept when a
  // later fetch brings exactly the same text.
  const meta: VolumeMeta =
    previous !== undefined &&
    previous.files[TEXT_NAME]?.sha256 === volume.meta.files[TEXT_NAME]?.sha256
      ? { ...volume.meta, fetchedOn: previous.fetchedOn }
      : volume.meta;
  mkdirSync(folder, { recursive: true });
  for (const name of readdirSync(folder)) {
    if (!(name in volume.files)) rmSync(join(folder, name), { recursive: true });
  }
  for (const [name, content] of Object.entries(volume.files)) {
    writeFileSync(join(folder, name), content, "utf8");
  }
  const volumes = [...manifest.volumes.filter((v) => v.id !== meta.id), meta];
  const position = (id: string): number => {
    const index = order.indexOf(id);
    return index < 0 ? order.length : index;
  };
  volumes.sort((a, b) => position(a.id) - position(b.id));
  writeFileSync(
    join(LIBRARY_ROOT, MANIFEST_NAME),
    stableJson({ format: MANIFEST_FORMAT, volumes }),
    "utf8",
  );
  clearVolumeCache();
}

function isStored(id: string): boolean {
  const stored = loadManifest().volumes.some((v) => v.id === id);
  return stored && verifyChecksums({ volume: id }).length === 0;
}

function printList(volumes: readonly PlanVolume[]): void {
  const manifest = loadManifest();
  for (const volume of volumes) {
    const meta = manifest.volumes.find((v) => v.id === volume.id);
    let state = "not fetched";
    if (volume.text === "none") state = "no recognised text (by plan)";
    else if (meta !== undefined) {
      state = `stored: ${meta.pageCount} pages, fetched ${meta.fetchedOn}`;
    }
    console.log(
      `${volume.id.padEnd(18, " ")} ${volume.provider.padEnd(11, " ")} ${volume.sources.join(", ").padEnd(22, " ")} ${state}`,
    );
  }
}

async function main(argv: string[]): Promise<number> {
  const flags = new Set(argv.filter((a) => a.startsWith("--")));
  const names = argv.filter((a) => !a.startsWith("--"));
  for (const flag of flags) {
    if (!["--all", "--force", "--list"].includes(flag)) {
      console.error(`unknown option ${flag}`);
      return 2;
    }
  }
  const plan = loadPlan();
  const problems = checkPlan(plan, loadSourcesFile());
  if (problems.length > 0) {
    console.error("sources/fetch-plan.json does not agree with docs/SOURCES.md:");
    for (const problem of problems) console.error(`  ${problem}`);
    return 1;
  }
  const all = planVolumes(plan);
  if (flags.has("--list")) {
    printList(all);
    return 0;
  }
  const unknown = names.filter((n) => !all.some((v) => v.id === n));
  if (unknown.length > 0) {
    console.error(`not in the plan: ${unknown.join(", ")}`);
    return 2;
  }
  if (flags.has("--all") === names.length > 0) {
    console.error(
      "usage: node tools/sources/fetch.ts <volume-id>… | --all [--force] | --list",
    );
    return 2;
  }
  const chosen = flags.has("--all") ? all : all.filter((v) => names.includes(v.id));
  const order = all.map((v) => v.id);
  const today = new Date().toISOString().slice(0, 10);
  const failed: string[] = [];
  const blockedHosts = new Set<string>();
  for (const volume of chosen) {
    if (volume.text === "none") {
      console.log(`${volume.id}: no recognised text, nothing to fetch (${volume.reason ?? ""})`);
      continue;
    }
    if (!flags.has("--force") && isStored(volume.id)) {
      console.log(`${volume.id}: stored and unchanged, skipped`);
      continue;
    }
    console.log(`${volume.id}: fetching ${volume.scanUrl}`);
    const started = Date.now();
    try {
      const assembled =
        volume.provider === "polona"
          ? await fetchPolona(volume, today)
          : await fetchArchive(volume, today);
      store(assembled, order);
      const meta = assembled.meta;
      if (meta.printedNumberBreaks.length > 0) {
        console.log(
          `${volume.id}: the printed page numbers do not run on at scan pages ${meta.printedNumberBreaks.join(", ")}; look at those page images`,
        );
      }
      console.log(
        `${volume.id}: stored ${meta.pageCount} pages (${meta.pagesWithText} with text, ${meta.pagesWithPrintedNumber} with a printed number), ${meta.files[TEXT_NAME]?.bytes ?? 0} bytes of text, in ${((Date.now() - started) / 1000).toFixed(0)} s`,
      );
    } catch (error) {
      if (isExpectedError(error)) {
        if (error instanceof BlockedHostError) blockedHosts.add(error.host);
        console.error(`${volume.id}: NOT fetched: ${describeError(error)}`);
        failed.push(volume.id);
      } else {
        throw error;
      }
    }
  }
  if (blockedHosts.size > 0) {
    console.error(
      `blocked hosts: ${[...blockedHosts].join(", ")}. The library is unchanged for the volumes that need them.`,
    );
  }
  if (failed.length > 0) {
    console.error(`not fetched: ${failed.join(", ")}`);
    return 1;
  }
  return 0;
}

process.exitCode = await main(process.argv.slice(2));
