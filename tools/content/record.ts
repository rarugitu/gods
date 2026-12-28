// What tools/content/stamp.ts and tools/content/approve.ts have in common:
// the arguments, opening one content file with everything it is judged by,
// and putting one record into it. Not a command of its own.

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { docByKey, formatProblem, loadContent } from "../lib/content.ts";
import type { ContentFile, ContentModel } from "../lib/content.ts";
import { RecordError, replaceFile, withRecord } from "../lib/content-record.ts";
import type {
  CheckerStamp,
  ChecksApproval,
  RecordBlock,
} from "../lib/content-record.ts";
import { isLibraryFault, openContent } from "./check.ts";
import type { BridgeLoader, OpenContent } from "./check.ts";

export class UsageError extends Error {
  override name = "UsageError";
}

export interface RecordArguments {
  key: string;
  lang: string;
  /** Only where the tool takes it: the page a glossary entry goes with. */
  with: string | null;
  dryRun: boolean;
  root: string;
  /** The date to record; the system clock's when none is given. */
  today: string;
}

export function parseRecordArguments(
  argv: readonly string[],
  takesWith: boolean,
): RecordArguments {
  const parsed: RecordArguments = {
    key: "",
    lang: "",
    with: null,
    dryRun: false,
    root: process.cwd(),
    today: new Date().toISOString().slice(0, 10),
  };
  const words: string[] = [];
  const take = (index: number, option: string): string => {
    const value = argv[index];
    if (value === undefined || value.startsWith("--")) {
      throw new UsageError(`${option} needs a value`);
    }
    return value;
  };
  for (let i = 0; i < argv.length; i++) {
    const argument = argv[i] ?? "";
    if (argument === "--with" && takesWith) {
      parsed.with = take(++i, "--with");
    } else if (argument === "--dry-run") {
      parsed.dryRun = true;
    } else if (argument === "--root") {
      parsed.root = take(++i, "--root");
    } else if (argument === "--today") {
      parsed.today = take(++i, "--today");
      if (
        !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(parsed.today) ||
        Number.isNaN(new Date(`${parsed.today}T00:00:00Z`).getTime())
      ) {
        throw new UsageError("--today needs a date as YYYY-MM-DD");
      }
    } else if (argument.startsWith("--")) {
      throw new UsageError(`unknown option "${argument}"`);
    } else {
      words.push(argument);
    }
  }
  const [key, lang, ...rest] = words;
  if (key === undefined || lang === undefined || rest.length > 0) {
    throw new UsageError("give one file key and one language");
  }
  return { ...parsed, key, lang };
}

export interface OpenFile {
  content: OpenContent;
  model: ContentModel;
  doc: ContentFile;
}

/**
 * Opens the file a record is for. Returns the exit code instead when there
 * is nothing to record in: no content, a format problem anywhere, an unknown
 * file or language.
 */
export async function openFile(
  args: RecordArguments,
  err: (line: string) => void,
  bridge?: BridgeLoader,
): Promise<OpenFile | number> {
  if (!existsSync(join(args.root, "content"))) {
    err(`${args.root} has no content/ folder`);
    return 2;
  }
  let content: OpenContent;
  try {
    content = await openContent(args.root, bridge);
  } catch (error) {
    if (!isLibraryFault(error)) throw error;
    err(`the source library cannot be read: ${error.message}`);
    return 1;
  }
  const { model } = content;
  if (model.problems.length > 0) {
    for (const problem of model.problems) err(formatProblem(problem));
    err("nothing recorded: the format check fails; correct the problems above");
    return 1;
  }
  const doc = docByKey(model, args.key);
  if (doc === undefined) {
    err(`no content file with the key "${args.key}"`);
    return 1;
  }
  if (!model.languages.some((language) => language.code === args.lang)) {
    err(`unknown language "${args.lang}"`);
    return 1;
  }
  return { content, model, doc };
}

/**
 * Writes one record into a content file, or throws a `RecordError` and
 * leaves the file alone. Before the file is touched the loader reads the new
 * text, and `counts` must say of the file it finds that the record holds: so
 * a file that was edited since it was opened is noticed too.
 */
export function writeRecord(
  args: RecordArguments,
  doc: ContentFile,
  block: RecordBlock,
  record: ChecksApproval | CheckerStamp,
  counts: (model: ContentModel, doc: ContentFile) => boolean,
): void {
  const file = join(args.root, doc.sourceFile);
  const before = readFileSync(file, "utf8");
  const after = withRecord(before, block, args.lang, record);
  const model = loadContent({
    root: args.root,
    texts: new Map([[doc.sourceFile, after]]),
  });
  const written = docByKey(model, args.key);
  if (
    model.problems.length > 0 ||
    written === undefined ||
    !counts(model, written)
  ) {
    throw new RecordError(
      "the record would not count once it is written: the content has changed since it was read, so run the tool again",
    );
  }
  if (!args.dryRun) replaceFile(file, before, after);
}
