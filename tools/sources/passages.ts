// Passage addresses: builds and verifies the page indexes, resolves
// addresses and draws sample citations for the check against page images.
//
//   node tools/sources/passages.ts schemes
//   node tools/sources/passages.ts modes
//   node tools/sources/passages.ts build <volume>… | --all   [--dry-run] [--root <folder>]
//   node tools/sources/passages.ts verify [--complete]
//   node tools/sources/passages.ts resolve <source> "<address>"
//   node tools/sources/passages.ts page <volume> <scan page>
//   node tools/sources/passages.ts check <source> "<address>" <volume> <scan page>
//   node tools/sources/passages.ts sample <source> [--seed 20261223] [--count 10] [--volumes a,b]
//
// --root builds in another folder laid out like sources/passages, with the
// library in its "library" folder: the test fixture is rebuilt that way.
//
// The method is described in sources/PASSAGES.md.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve as resolvePath } from "node:path";

import { isExpectedError } from "../lib/errors.ts";
import { listVolumes, loadVolume } from "../lib/library.ts";
import {
  buildIndex,
  drawSamples,
  expectedText,
  loadVolumeOverrides,
  loadVolumeProfile,
  profiledVolumes,
  registeredModes,
  verifyPassages,
} from "../lib/passages-build.ts";
import {
  PassagesError,
  addressesOnPage,
  canonicalAddress,
  checkCitation,
  clearPassagesCache,
  formatAddress,
  indexPath,
  loadIndex,
  loadSchemes,
  parseAddress,
  resolve,
} from "../lib/passages.ts";
import type { PassagesOptions } from "../lib/passages.ts";
import { loadSources } from "../lib/sources.ts";

const USAGE = `usage:
  node tools/sources/passages.ts schemes
  node tools/sources/passages.ts modes
  node tools/sources/passages.ts build <volume>… | --all   [--dry-run] [--root <folder>]
  node tools/sources/passages.ts verify [--complete]
  node tools/sources/passages.ts resolve <source> "<address>"
  node tools/sources/passages.ts page <volume> <scan page>
  node tools/sources/passages.ts check <source> "<address>" <volume> <scan page>
  node tools/sources/passages.ts sample <source> [--seed 20261223] [--count 10] [--volumes a,b]`;

function flag(argv: string[], name: string): boolean {
  const at = argv.indexOf(name);
  if (at < 0) return false;
  argv.splice(at, 1);
  return true;
}

function option(argv: string[], name: string): string | undefined {
  const at = argv.indexOf(name);
  if (at < 0) return undefined;
  const [, value] = argv.splice(at, 2);
  return value;
}

function schemes(): number {
  const file = loadSchemes();
  for (const scheme of file.schemes) {
    const address = parseAddress(scheme.source, scheme.example);
    console.log(
      `${scheme.source.padEnd(15)} ${scheme.status.padEnd(12)} ${scheme.example.padEnd(20)} ${formatAddress(scheme.source, address, "en")} | ${formatAddress(scheme.source, address, "pl")}`,
    );
  }
  return 0;
}

/** The registered modes: what a profile can name. */
function modes(): number {
  for (const [key, names] of Object.entries(registeredModes())) {
    console.log(`"${key}": ${names.join(", ")}`);
  }
  return 0;
}

function build(argv: string[]): number {
  const dryRun = flag(argv, "--dry-run");
  const all = flag(argv, "--all");
  const root = option(argv, "--root");
  const options: PassagesOptions | undefined =
    root === undefined
      ? undefined
      : { root: resolvePath(root), libraryRoot: join(resolvePath(root), "library") };
  const library = options?.libraryRoot === undefined ? undefined : { root: options.libraryRoot };
  // Each volume is built from its own profile and overrides, so a fault in
  // the files of one volume does not stop the others.
  const profiled = profiledVolumes(options);
  const stored = listVolumes(library).map((v) => v.id);
  const wanted = all ? stored.filter((id) => profiled.includes(id)) : argv;
  if (wanted.length === 0) {
    console.error(USAGE);
    return 2;
  }
  let failed = 0;
  for (const id of wanted) {
    try {
      const profile = loadVolumeProfile(id, options);
      if (profile === null) {
        console.error(`${id}: no profile (profiles/${id}.json)`);
        failed++;
        continue;
      }
      const built = buildIndex(
        loadVolume(id, library),
        profile,
        profile.people,
        loadVolumeOverrides(id, options),
      );
      const path = indexPath(id, options);
      const before = existsSync(path) ? readFileSync(path, "utf8") : null;
      const state = before === built.json ? "unchanged" : before === null ? "new" : "changed";
      if (!dryRun && before !== built.json) {
        mkdirSync(dirname(path), { recursive: true });
        writeFileSync(path, built.json);
      }
      const text = built.index.parts.filter((p) => p.kind === "text");
      const spans = text.reduce((sum, p) => sum + (p.spans?.length ?? 0), 0);
      const counted = text.reduce((sum, p) => sum + (p.counted?.length ?? 0), 0);
      const estimated = text.reduce((sum, p) => sum + (p.estimated?.length ?? 0), 0);
      console.log(
        `${id}: ${built.index.parts.length} parts, ${text.length} of them text, ${spans} pages with text of the work (${counted} counted, ${estimated} estimated), ${built.index.printed.length} runs of printed numbers: ${state}${dryRun ? " (dry run, nothing written)" : ""}`,
      );
      for (const line of built.report) console.log(`  ${line}`);
    } catch (error) {
      if (!(error instanceof PassagesError) && !isExpectedError(error)) throw error;
      console.error(`${id}: ${error.message}`);
      failed++;
    }
  }
  clearPassagesCache();
  return failed > 0 ? 1 : 0;
}

function verify(argv: string[]): number {
  const complete = flag(argv, "--complete");
  const result = verifyPassages({ sourceIds: loadSources().map((s) => s.id) });
  for (const problem of result.problems) console.error(`problem: ${problem}`);
  const schemeCount = loadSchemes().schemes;
  const provisional = schemeCount.filter((s) => s.status === "provisional").length;
  console.log(
    `schemes: ${schemeCount.length} sources, ${schemeCount.length - provisional} confirmed, ${provisional} provisional`,
  );
  console.log(
    `indexes: ${result.verified.length} rebuilt and unchanged (${result.verified.join(", ") || "none"})`,
  );
  if (result.byHand.length > 0) {
    console.log(`indexes written by hand, checked for faults: ${result.byHand.join(", ")}`);
  }
  if (result.notIndexed.length > 0) {
    console.log(`stored volumes without an index: ${result.notIndexed.join(", ")}`);
  }
  if (result.problems.length > 0) {
    console.error(`${result.problems.length} problem${result.problems.length === 1 ? "" : "s"}`);
    return 1;
  }
  if (complete && result.notIndexed.length > 0) {
    console.error("--complete: every stored volume must have an index");
    return 1;
  }
  console.log("ok");
  return 0;
}

function showResolve(argv: string[]): number {
  const [source, text] = argv;
  if (source === undefined || text === undefined || argv.length !== 2) {
    console.error(USAGE);
    return 2;
  }
  const address = parseAddress(source, text);
  console.log(`${source} ${canonicalAddress(address)}`);
  console.log(`  en: ${formatAddress(source, address, "en")}`);
  console.log(`  pl: ${formatAddress(source, address, "pl")}`);
  const resolved = resolve(source, address);
  for (const item of resolved.items) {
    for (const place of item.places) {
      console.log(
        `  ${item.item}: ${place.volume}, scan page ${place.page}, printed ${place.printed ?? "–"}${place.holds === null ? "" : `, holds ${place.holds}`}${place.approximate ? " (estimated)" : ""}${place.translator === undefined ? "" : `, ${place.translator}`} [${place.part}]`,
      );
    }
  }
  console.log(`  ${resolved.message}`);
  return resolved.status === "found" ? 0 : 1;
}

function showPage(argv: string[]): number {
  const [volume, pageText] = argv;
  if (volume === undefined || pageText === undefined || !/^[0-9]+$/.test(pageText)) {
    console.error(USAGE);
    return 2;
  }
  const info = addressesOnPage(volume, Number(pageText));
  if (info === null) {
    console.error(`${volume} is not indexed`);
    return 1;
  }
  console.log(`${volume}, scan page ${info.page}, printed ${info.printed ?? "–"}`);
  for (const part of info.parts) {
    console.log(`  part ${part.id} (${part.kind}${part.role === undefined ? "" : `, ${part.role}`}): ${part.title}`);
  }
  for (const address of info.addresses) {
    console.log(
      `  ${address.source} ${address.address}${address.approximate ? " (estimated)" : ""}${address.translator === undefined ? "" : `, ${address.translator}`}`,
    );
  }
  if (info.parts.length === 0) console.log("  outside every part of the index");
  return 0;
}

function check(argv: string[]): number {
  const [source, passage, volume, pageText] = argv;
  if (
    source === undefined ||
    passage === undefined ||
    volume === undefined ||
    pageText === undefined ||
    !/^[0-9]+$/.test(pageText)
  ) {
    console.error(USAGE);
    return 2;
  }
  const result = checkCitation({ source, passage, volume, page: Number(pageText) });
  console.log(`${result.status}: ${result.message}`);
  return result.status === "ok" ? 0 : 1;
}

function sample(argv: string[]): number {
  const seed = Number(option(argv, "--seed") ?? 20261223);
  const count = Number(option(argv, "--count") ?? 10);
  const volumes = option(argv, "--volumes")?.split(",");
  const [source] = argv;
  if (source === undefined || argv.length !== 1 || !Number.isInteger(seed) || !Number.isInteger(count) || count < 1) {
    console.error(USAGE);
    return 2;
  }
  const samples = drawSamples(source, { seed, count, ...(volumes === undefined ? {} : { volumes }) });
  console.log(`# ${source}: ${samples.length} samples, seed ${seed}`);
  for (const s of samples) {
    const index = loadIndex(s.volume);
    const expect = index === null ? "" : expectedText(s, loadVolume(s.volume), index);
    console.log(
      `${source}\t${s.address}\t${s.volume}\t${s.page}\t${s.printed ?? "–"}\t${s.approximate ? "estimated" : "exact"}\t${expect}`,
    );
  }
  return 0;
}

function main(argv: string[]): number {
  const [command, ...rest] = argv;
  try {
    switch (command) {
      case "modes":
        return modes();
      case "schemes":
        return schemes();
      case "build":
        return build(rest);
      case "verify":
        return verify(rest);
      case "resolve":
        return showResolve(rest);
      case "page":
        return showPage(rest);
      case "check":
        return check(rest);
      case "sample":
        return sample(rest);
      default:
        console.error(USAGE);
        return 2;
    }
  } catch (error) {
    if (error instanceof PassagesError || isExpectedError(error)) {
      console.error(error.message);
      return 1;
    }
    throw error;
  }
}

process.exitCode = main(process.argv.slice(2));
