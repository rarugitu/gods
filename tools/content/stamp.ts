// Records the stamp of a checker: the last act of the pre-check or of the
// language check (docs/CONTENT-FORMAT.md, section 10).
//
//   node tools/content/stamp.ts <file key> <language>
//
//   --dry-run           say what would happen, and write nothing
//   --root <dir>        the project root instead of the working directory
//   --today YYYY-MM-DD  the date to record instead of the system clock's
//
// Whoever runs it says: I am a fresh agent, I have read everything a reader
// of this language sees of this file as it is now, the parts without a
// verdict included, and I stand by it. No script can know that. What a script
// can see it asks for: every text is there, no flag is open and, in the
// default language, every statement has a current verdict "supported".
//
// The stamp holds the fingerprint of the text and, on a translation, that of
// everything it was compared with. An approval by the checks counts only while
// both match. tools/content/approve.ts never writes a stamp.
//
// Exit code: 0 recorded, or stamped already; 1 refused; 2 wrong usage.

import {
  fingerprint,
  stampConditions,
  stampState,
  stampWords,
  textFingerprint,
} from "../lib/content.ts";
import { RecordError } from "../lib/content-record.ts";
import type { CheckerStamp } from "../lib/content-record.ts";
import {
  UsageError,
  openFile,
  parseRecordArguments,
  writeRecord,
} from "./record.ts";
import type { RecordArguments } from "./record.ts";

const USAGE = `Usage:
  node tools/content/stamp.ts <file key> <language> [--dry-run] [--root <dir>] [--today YYYY-MM-DD]`;

/** Runs the tool; returns the exit code. */
export async function main(
  argv: readonly string[],
  out: (line: string) => void = console.log,
  err: (line: string) => void = console.error,
): Promise<number> {
  let args: RecordArguments;
  try {
    args = parseRecordArguments(argv, false);
  } catch (error) {
    if (!(error instanceof UsageError)) throw error;
    err(`${error.message}\n${USAGE}`);
    return 2;
  }
  const opened = await openFile(args, err);
  if (typeof opened === "number") return opened;
  const { model, doc } = opened;
  const { key, lang } = args;

  // The conditions first: a verdict or a flag can change under a stamp whose
  // text is still the same, and such a file is not in order.
  const missing = stampConditions(doc, lang);
  if (missing.length > 0) {
    err(`${key} cannot be stamped in "${lang}". What is missing:`);
    for (const fault of missing) err(`  - ${fault}`);
    err("nothing recorded");
    return 1;
  }
  if (stampState(doc, lang) === "current") {
    out(
      `${key} is stamped in "${lang}" already: ${stampWords(doc, lang)}; nothing written`,
    );
    return 0;
  }
  const stamp: CheckerStamp = {
    date: args.today,
    fingerprint: fingerprint(doc, lang),
    ...(lang === model.defaultLanguage
      ? {}
      : { of: textFingerprint(doc, lang) }),
  };
  try {
    writeRecord(
      args,
      doc,
      "checked",
      stamp,
      (_model, written) => stampState(written, lang) === "current",
    );
  } catch (error) {
    if (!(error instanceof RecordError)) throw error;
    err(`${doc.sourceFile}: ${error.message}; nothing recorded`);
    return 1;
  }
  out(
    `${args.dryRun ? "would stamp" : "stamped"} ${key} ${lang}: ${stamp.date}, ${stamp.fingerprint}${stamp.of === undefined ? "" : `, of ${stamp.of}`}`,
  );
  return 0;
}

if (import.meta.main) {
  process.exitCode = await main(process.argv.slice(2));
}
