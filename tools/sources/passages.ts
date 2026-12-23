// Passage addresses: builds and verifies the page indexes, resolves
// addresses and draws sample citations for the check against page images.
//
//   node tools/sources/passages.ts schemes
//   node tools/sources/passages.ts modes
//   node tools/sources/passages.ts build <volume>… | --all   [--dry-run] [--root <folder>]
//   node tools/sources/passages.ts verify [--complete]
//   node tools/sources/passages.ts seal <volume>…
//   node tools/sources/passages.ts resolve <source> "<address>"
//   node tools/sources/passages.ts page <volume> <scan page>
//   node tools/sources/passages.ts check <source> "<address>" <volume> <scan page>…
//   node tools/sources/passages.ts sample <source> [--seed 20261223] [--count 10] [--volumes a,b]
//
// --root builds in another folder laid out like sources/passages, with the
// library in its "library" folder: the test fixture is rebuilt that way.
//
// "seal" records the checksum of an index that was written by hand, for a
// volume without recognised text. It is a person's word that the index, as
// it is now, was checked against the page images: run it after such a
// check and for no other reason. "verify" fails on a hand index that is not
// the file that was sealed.
//
// An option or an argument that a command does not know is a mistake in the
// command (exit status 2); nothing is checked then.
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
  sealHandIndex,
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
  node tools/sources/passages.ts seal <volume>…
  node tools/sources/passages.ts resolve <source> "<address>"
  node tools/sources/passages.ts page <volume> <scan page>
  node tools/sources/passages.ts check <source> "<address>" <volume> <scan page>…
  node tools/sources/passages.ts sample <source> [--seed 20261223] [--count 10] [--volumes a,b]`;

/** A mistake in the command line: exit status 2, and nothing is run. */
class UsageError extends Error {
  override name = "UsageError";
}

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
  if (value === undefined || value.startsWith("--")) {
    throw new UsageError(`${name} needs a value`);
  }
  return value;
}

/**
 * What is left of the arguments once the options a command knows are taken
 * out: its plain arguments, `least` to `most` of them. Anything that still
 * looks like an option is one the command does not know: a misspelt
 * "--complete" must not run the command without it.
 */
function plain(argv: string[], least: number, most: number): string[] {
  const unknown = argv.filter((arg) => arg.startsWith("-"));
  if (unknown.length > 0) {
    throw new UsageError(
      `unknown option${unknown.length === 1 ? "" : "s"} ${unknown.join(", ")}`,
    );
  }
  if (argv.length < least || argv.length > most) {
    throw new UsageError(
      argv.length < least
        ? "an argument is missing"
        : `unexpected argument${argv.length - most === 1 ? "" : "s"} ${argv.slice(most).join(" ")}`,
    );
  }
  return argv;
}

function rootOptions(argv: string[]): PassagesOptions | undefined {
  const root = option(argv, "--root");
  return root === undefined
    ? undefined
    : {
        root: resolvePath(root),
        libraryRoot: join(resolvePath(root), "library"),
      };
}

function schemes(argv: string[]): number {
  plain(argv, 0, 0);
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
function modes(argv: string[]): number {
  plain(argv, 0, 0);
  for (const [key, names] of Object.entries(registeredModes())) {
    console.log(`"${key}": ${names.join(", ")}`);
  }
  return 0;
}

function build(argv: string[]): number {
  const dryRun = flag(argv, "--dry-run");
  const all = flag(argv, "--all");
  const options = rootOptions(argv);
  plain(argv, all ? 0 : 1, all ? 0 : Infinity);
  const library =
    options?.libraryRoot === undefined
      ? undefined
      : { root: options.libraryRoot };
  // Each volume is built from its own profile and overrides, so a fault in
  // the files of one volume does not stop the others.
  const profiled = profiledVolumes(options);
  const stored = listVolumes(library).map((v) => v.id);
  const wanted = all ? stored.filter((id) => profiled.includes(id)) : argv;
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
      const state =
        before === built.json
          ? "unchanged"
          : before === null
            ? "new"
            : "changed";
      if (!dryRun && before !== built.json) {
        mkdirSync(dirname(path), { recursive: true });
        writeFileSync(path, built.json);
      }
      const text = built.index.parts.filter((p) => p.kind === "text");
      const spans = text.reduce((sum, p) => sum + (p.spans?.length ?? 0), 0);
      const counted = text.reduce(
        (sum, p) => sum + (p.counted?.length ?? 0),
        0,
      );
      const estimated = text.reduce(
        (sum, p) => sum + (p.estimated?.length ?? 0),
        0,
      );
      console.log(
        `${id}: ${built.index.parts.length} parts, ${text.length} of them text, ${spans} pages with text of the work (${counted} counted, ${estimated} estimated), ${built.index.printed.length} runs of printed numbers: ${state}${dryRun ? " (dry run, nothing written)" : ""}`,
      );
      for (const line of built.report) console.log(`  ${line}`);
    } catch (error) {
      if (!(error instanceof PassagesError) && !isExpectedError(error))
        throw error;
      console.error(`${id}: ${error.message}`);
      failed++;
    }
  }
  clearPassagesCache();
  return failed > 0 ? 1 : 0;
}

function verify(argv: string[]): number {
  const complete = flag(argv, "--complete");
  plain(argv, 0, 0);
  const result = verifyPassages({ sourceIds: loadSources().map((s) => s.id) });
  for (const problem of result.problems) console.error(`problem: ${problem}`);
  const schemeCount = loadSchemes().schemes;
  const provisional = schemeCount.filter(
    (s) => s.status === "provisional",
  ).length;
  console.log(
    `schemes: ${schemeCount.length} sources, ${schemeCount.length - provisional} confirmed, ${provisional} provisional`,
  );
  console.log(
    `indexes: ${result.verified.length} rebuilt and unchanged (${result.verified.join(", ") || "none"})`,
  );
  if (result.byHand.length > 0) {
    console.log(
      `indexes written by hand, sealed and checked for faults: ${result.byHand.join(", ")}`,
    );
  }
  const few = result.sampleChecks.filter((check) => check.right < 10);
  console.log(
    `sample checks: ${result.sampleChecks.length} confirmed schemes have theirs on file${few.length === 0 ? "" : `; fewer than ten samples: ${few.map((check) => `${check.source} (${check.right})`).join(", ")}`}`,
  );
  if (result.excluded.length > 0) {
    console.log(
      `excluded text: ${result.excluded.map((list) => `${list.volume} (${list.places} places)`).join(", ")}, each found in the stored text`,
    );
  }
  if (result.notIndexed.length > 0) {
    console.log(
      `stored volumes without an index: ${result.notIndexed.join(", ")}`,
    );
  }
  if (result.problems.length > 0) {
    console.error(
      `${result.problems.length} problem${result.problems.length === 1 ? "" : "s"}`,
    );
    return 1;
  }
  if (complete && result.notIndexed.length > 0) {
    console.error("--complete: every stored volume must have an index");
    return 1;
  }
  console.log("ok");
  return 0;
}

/** Seals indexes written by hand: see the head of this file. */
function seal(argv: string[]): number {
  plain(argv, 1, Infinity);
  let failed = 0;
  for (const id of argv) {
    try {
      const state = sealHandIndex(id);
      console.log(
        `${id}: ${state === "unchanged" ? "the seal is that of the index as it is: nothing written" : state === "new" ? "sealed" : "sealed again: the index had changed since the last seal"}`,
      );
    } catch (error) {
      if (!(error instanceof PassagesError) && !isExpectedError(error))
        throw error;
      console.error(error.message);
      failed++;
    }
  }
  return failed > 0 ? 1 : 0;
}

function showResolve(argv: string[]): number {
  const [source, text] = plain(argv, 2, 2);
  if (source === undefined || text === undefined) throw new UsageError("");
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
  const [volume, pageText] = plain(argv, 2, 2);
  if (
    volume === undefined ||
    pageText === undefined ||
    !/^[0-9]+$/.test(pageText)
  ) {
    throw new UsageError("a scan page is a whole number");
  }
  const info = addressesOnPage(volume, Number(pageText));
  if (info === null) {
    console.error(`${volume} is not indexed`);
    return 1;
  }
  console.log(
    `${volume}, scan page ${info.page}, printed ${info.printed ?? "–"}`,
  );
  for (const part of info.parts) {
    console.log(
      `  part ${part.id} (${part.kind}${part.role === undefined ? "" : `, ${part.role}`}): ${part.title}`,
    );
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
  const [source, passage, volume, ...pageTexts] = plain(argv, 4, Infinity);
  if (
    source === undefined ||
    passage === undefined ||
    volume === undefined ||
    !pageTexts.every((text) => /^[0-9]+$/.test(text))
  ) {
    throw new UsageError("a scan page is a whole number");
  }
  // As the content check asks: once for each cited page, with all of them
  // named, because every item of a list must sit on one of them.
  const pages = pageTexts.map(Number);
  let ok = true;
  for (const page of pages) {
    const result = checkCitation({ source, passage, volume, page, pages });
    console.log(
      `${pages.length === 1 ? "" : `scan page ${page}: `}${result.status}: ${result.message}`,
    );
    if (result.status !== "ok") ok = false;
  }
  return ok ? 0 : 1;
}

function sample(argv: string[]): number {
  const seed = Number(option(argv, "--seed") ?? 20261223);
  const count = Number(option(argv, "--count") ?? 10);
  const volumes = option(argv, "--volumes")?.split(",");
  const [source] = plain(argv, 1, 1);
  if (
    source === undefined ||
    !Number.isInteger(seed) ||
    !Number.isInteger(count) ||
    count < 1
  ) {
    throw new UsageError("--seed and --count are whole numbers");
  }
  const samples = drawSamples(source, {
    seed,
    count,
    ...(volumes === undefined ? {} : { volumes }),
  });
  console.log(`# ${source}: ${samples.length} samples, seed ${seed}`);
  for (const s of samples) {
    const index = loadIndex(s.volume);
    const expect =
      index === null ? "" : expectedText(s, loadVolume(s.volume), index);
    console.log(
      `${source}\t${s.address}\t${s.volume}\t${s.page}\t${s.printed ?? "–"}\t${s.approximate ? "estimated" : "exact"}\t${expect}`,
    );
  }
  return 0;
}

/** Runs the tool; returns the exit status. */
export function main(argv: readonly string[]): number {
  const [command, ...rest] = argv;
  try {
    switch (command) {
      case "modes":
        return modes(rest);
      case "schemes":
        return schemes(rest);
      case "build":
        return build(rest);
      case "verify":
        return verify(rest);
      case "seal":
        return seal(rest);
      case "resolve":
        return showResolve(rest);
      case "page":
        return showPage(rest);
      case "check":
        return check(rest);
      case "sample":
        return sample(rest);
      default:
        throw new UsageError(
          command === undefined ? "" : `unknown command ${command}`,
        );
    }
  } catch (error) {
    if (error instanceof UsageError) {
      console.error(
        error.message === "" ? USAGE : `${error.message}\n${USAGE}`,
      );
      return 2;
    }
    if (error instanceof PassagesError || isExpectedError(error)) {
      console.error(error.message);
      return 1;
    }
    throw error;
  }
}

if (import.meta.main) process.exitCode = main(process.argv.slice(2));
