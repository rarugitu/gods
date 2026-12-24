// Reading a content file: YAML with the place of every part, the shape check
// (zod) with messages in the words of the format, and the form in which a
// problem is reported. Used by the loader (content.ts); see
// docs/CONTENT-FORMAT.md, "The format check".

import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

import {
  LineCounter,
  isMap,
  isPair,
  isScalar,
  isSeq,
  parseDocument,
} from "yaml";
import type { Document } from "yaml";
import type { z } from "zod";

import { normaliseText } from "./content-fingerprint.ts";
import { DATE_PATTERN } from "./content-schema.ts";
import type { PathSegment } from "./content-schema.ts";
import { pathText } from "./content-walk.ts";

// ---------------------------------------------------------------------------
// Problems

export type ProblemCode =
  | "yaml"
  | "file"
  | "shape"
  | "unknown-key"
  | "id"
  | "language"
  | "reference"
  | "inline"
  | "source"
  | "citation"
  | "approval"
  | "rule";

export interface Problem {
  /** The file, relative to the project root, with forward slashes. */
  file: string;
  /** Line in the file, from 1, where it is known. */
  line?: number;
  column?: number;
  /** The path inside the file, e.g. `summary[2].cites[0].source`; empty for the file itself. */
  path: string;
  code: ProblemCode;
  /** What is wrong and what was expected. */
  message: string;
}

/** One line per problem: `file:line path: message`. */
export function formatProblem(problem: Problem): string {
  const place =
    problem.line === undefined
      ? problem.file
      : `${problem.file}:${problem.line}`;
  return problem.path === ""
    ? `${place}: ${problem.message}`
    : `${place} ${problem.path}: ${problem.message}`;
}

// ---------------------------------------------------------------------------
// Reading YAML with positions

interface Position {
  line: number;
  column: number;
}

export interface YamlSource {
  /** Relative to the project root, with forward slashes. */
  file: string;
  /** The parsed value, strings normalised; undefined when the file could not be read. */
  value: unknown;
  /** Where a path of the document is in the file. */
  locate(path: readonly PathSegment[]): Position | undefined;
}

export type AddProblem = (
  code: ProblemCode,
  path: readonly PathSegment[],
  message: string,
) => void;

function rangeStart(node: unknown): number | undefined {
  if (typeof node !== "object" || node === null) return undefined;
  const range = (node as { range?: readonly number[] | null }).range;
  return range?.[0];
}

function keyText(key: unknown): string {
  return isScalar(key) ? String(key.value) : String(key);
}

function locateIn(
  document: Document,
  counter: LineCounter,
  path: readonly PathSegment[],
): Position | undefined {
  // The place of the deepest part of the path that is in the file: a key
  // that is missing is reported at the map it is missing from. A path of
  // which nothing is found has no place.
  let node: unknown = document.contents;
  let offset: number | undefined;
  for (const segment of path) {
    if (isMap(node)) {
      const pair = node.items.find(
        (item) => isPair(item) && keyText(item.key) === String(segment),
      );
      if (pair === undefined) break;
      offset = rangeStart(pair.key) ?? offset;
      node = pair.value;
    } else if (isSeq(node)) {
      const item: unknown = node.items[Number(segment)];
      if (item === undefined) break;
      offset = rangeStart(item) ?? offset;
      node = item;
    } else {
      break;
    }
  }
  if (offset === undefined) return undefined;
  const position = counter.linePos(offset);
  return { line: position.line, column: position.col };
}

/** A key that JavaScript would not store as a key of a map. */
const PROTOTYPE_KEY = "__proto__";

/**
 * Characters no text of the site holds: the control characters, but for the
 * line break and the tab. YAML only lets them in through an escape.
 */
// eslint-disable-next-line no-control-regex
const CONTROL_CHARACTER = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/u;

interface Fault {
  path: PathSegment[];
  message: string;
}

/**
 * Brings every string of a parsed value into the stored form (see
 * `normaliseText`), and lists what no content file may hold: a control
 * character in a text, and the one key that would vanish without a word.
 */
function normaliseStrings(
  value: unknown,
  path: PathSegment[],
  faults: Fault[],
): unknown {
  if (typeof value === "string") {
    const text = normaliseText(value);
    const control = CONTROL_CHARACTER.exec(text);
    if (control !== null) {
      const point = (control[0].codePointAt(0) ?? 0)
        .toString(16)
        .toUpperCase()
        .padStart(4, "0");
      faults.push({
        path,
        message: `the text holds the control character U+${point}: a text is made of letters, marks, spaces and line breaks`,
      });
    }
    return text;
  }
  if (Array.isArray(value)) {
    return value.map((item, i) => normaliseStrings(item, [...path, i], faults));
  }
  if (typeof value === "object" && value !== null) {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      if (key === PROTOTYPE_KEY) {
        faults.push({
          path: [...path, key],
          message: `unknown key "${key}": this key cannot be used in a content file`,
        });
        continue;
      }
      out[key] = normaliseStrings(item, [...path, key], faults);
    }
    return out;
  }
  return value;
}

export function readYaml(
  root: string,
  file: string,
  problems: Problem[],
  /** The text to read in place of the file's own. */
  given?: string,
): YamlSource {
  const none: YamlSource = { file, value: undefined, locate: () => undefined };
  let text: string;
  try {
    text = given ?? readFileSync(join(root, file), "utf8");
  } catch {
    problems.push({
      file,
      path: "",
      code: "file",
      message: "the file is missing or cannot be read",
    });
    return none;
  }
  const counter = new LineCounter();
  const document = parseDocument(text, {
    lineCounter: counter,
    version: "1.2",
    uniqueKeys: true,
    merge: false,
    prettyErrors: false,
  });
  if (document.errors.length > 0) {
    const lines = text.split("\n");
    for (const error of document.errors) {
      const position = counter.linePos(error.pos[0]);
      // The commonest cause by far: a sentence that starts with a mark.
      const written = lines[position.line - 1] ?? "";
      const hint = /^\s*(?:- )?[^\s#:]+:\s+[[{*&]/.test(written)
        ? " (a text that starts with [, {, * or & must stand in quotes)"
        : "";
      problems.push({
        file,
        line: position.line,
        column: position.col,
        path: "",
        code: "yaml",
        message: `not valid YAML: ${error.message}${hint}`,
      });
    }
    return none;
  }
  // A warning of the parser is a value that was not read as written (a tag
  // the format does not know, say): strict means that this is a problem too.
  for (const warning of document.warnings) {
    const position = counter.linePos(warning.pos[0]);
    problems.push({
      file,
      line: position.line,
      column: position.col,
      path: "",
      code: "yaml",
      message: `not valid YAML: ${warning.message}`,
    });
  }
  if (document.warnings.length > 0) return none;
  let value: unknown;
  const faults: Fault[] = [];
  try {
    value = normaliseStrings(document.toJS({ maxAliasCount: 0 }), [], faults);
  } catch (error) {
    problems.push({
      file,
      path: "",
      code: "yaml",
      message: `not valid YAML: ${error instanceof Error ? error.message : String(error)} (anchors and aliases are not used in content files)`,
    });
    return none;
  }
  if (faults.length > 0) {
    for (const fault of faults) {
      const position = locateIn(document, counter, fault.path);
      const problem: Problem = {
        file,
        path: pathText(fault.path),
        code:
          fault.path[fault.path.length - 1] === PROTOTYPE_KEY
            ? "unknown-key"
            : "shape",
        message: fault.message,
      };
      if (position !== undefined) {
        problem.line = position.line;
        problem.column = position.column;
      }
      problems.push(problem);
    }
    return none;
  }
  return {
    file,
    value,
    locate: (path) => locateIn(document, counter, path),
  };
}

export function adder(source: YamlSource, problems: Problem[]): AddProblem {
  return (code, path, message) => {
    const position = source.locate(path);
    const problem: Problem = {
      file: source.file,
      path: pathText(path),
      code,
      message,
    };
    if (position !== undefined) {
      problem.line = position.line;
      problem.column = position.column;
    }
    problems.push(problem);
  };
}

// ---------------------------------------------------------------------------
// Shape: from zod issues to messages

export function describe(value: unknown): string {
  if (value === undefined) return "nothing";
  if (value === null) return "an empty value";
  if (typeof value === "string") {
    const short = value.length > 40 ? `${value.slice(0, 40)}…` : value;
    return `the text ${JSON.stringify(short)}`;
  }
  if (typeof value === "number") return `the number ${value}`;
  if (typeof value === "boolean") return `${value}`;
  if (Array.isArray(value)) return "a list";
  return "a map of keys and values";
}

function expectedWord(expected: unknown): string {
  switch (expected) {
    case "string":
      return "text";
    case "number":
      return "a number";
    case "int":
      return "a whole number";
    case "boolean":
      return "true or false";
    case "array":
      return "a list";
    case "object":
    case "record":
      return "a map of keys and values";
    default:
      return String(expected);
  }
}

function valueAt(root: unknown, path: readonly PathSegment[]): unknown {
  let value = root;
  for (const segment of path) {
    if (typeof value !== "object" || value === null) return undefined;
    value = (value as Record<string, unknown>)[String(segment)];
  }
  return value;
}

function property(value: unknown, name: string): unknown {
  if (typeof value !== "object" || value === null) return undefined;
  return (value as Record<string, unknown>)[name];
}

/**
 * The keys a schema allows at a path, where the schema can tell. It reads the
 * definitions zod 4 keeps on its schemas (`def.type`, `def.shape`,
 * `def.element`, `def.valueType`, `def.innerType`); for anything else it
 * gives no answer, and the message then goes without the list of keys.
 */
function allowedKeys(
  schema: unknown,
  path: readonly PathSegment[],
): string[] | undefined {
  const inner = (value: unknown): unknown => {
    let current = value;
    for (let i = 0; i < 5; i++) {
      const next = property(property(current, "def"), "innerType");
      if (next === undefined) break;
      current = next;
    }
    return current;
  };
  let current = inner(schema);
  for (const segment of path) {
    const def = property(current, "def");
    switch (property(def, "type")) {
      case "object":
        current = property(property(def, "shape"), String(segment));
        break;
      case "array":
        current = property(def, "element");
        break;
      case "record":
        current = property(def, "valueType");
        break;
      default:
        return undefined;
    }
    current = inner(current);
  }
  const def = property(current, "def");
  const shape = property(def, "shape");
  if (
    property(def, "type") !== "object" ||
    typeof shape !== "object" ||
    shape === null
  ) {
    return undefined;
  }
  return Object.keys(shape);
}

interface LooseIssue {
  code?: string;
  path: PropertyKey[];
  message: string;
  expected?: unknown;
  keys?: unknown;
  values?: unknown;
  origin?: unknown;
  minimum?: unknown;
}

function segments(path: readonly PropertyKey[]): PathSegment[] {
  return path.map((part) => (typeof part === "number" ? part : String(part)));
}

function reportIssue(
  issue: LooseIssue,
  schema: unknown,
  raw: unknown,
  add: AddProblem,
): void {
  const path = segments(issue.path);
  const found = valueAt(raw, path);
  switch (issue.code) {
    case "unrecognized_keys": {
      const allowed = allowedKeys(schema, path);
      const hint =
        allowed === undefined
          ? ""
          : `; the keys allowed here are: ${allowed.join(", ")}`;
      const keys = Array.isArray(issue.keys) ? issue.keys : [];
      for (const key of keys) {
        add(
          "unknown-key",
          [...path, String(key)],
          `unknown key "${String(key)}"${hint}`,
        );
      }
      return;
    }
    case "invalid_type": {
      const expected = expectedWord(issue.expected);
      if (found === undefined) {
        add("shape", path, `missing; expected ${expected}`);
      } else if (typeof found === "number" && issue.expected === "string") {
        add(
          "shape",
          path,
          `expected text, found ${describe(found)} (put it in quotes)`,
        );
      } else {
        add("shape", path, `expected ${expected}, found ${describe(found)}`);
      }
      return;
    }
    case "too_small": {
      if (issue.origin === "array") {
        add(
          "shape",
          path,
          `the list is empty; it needs at least ${String(issue.minimum)} item (leave the key out when there is nothing to list)`,
        );
      } else if (issue.origin === "number" || issue.origin === "int") {
        add(
          "shape",
          path,
          `expected a number of at least ${String(issue.minimum)}, found ${describe(found)}`,
        );
      } else {
        add("shape", path, issue.message);
      }
      return;
    }
    case "invalid_format":
      add("shape", path, `${issue.message}; found ${describe(found)}`);
      return;
    case "invalid_value": {
      const values = Array.isArray(issue.values)
        ? issue.values.map(String)
        : [];
      add(
        "shape",
        path,
        `expected one of: ${values.join(", ")}; found ${describe(found)}`,
      );
      return;
    }
    case "invalid_union": {
      if (
        typeof found === "object" &&
        found !== null &&
        !Array.isArray(found)
      ) {
        const lines = Object.entries(found).filter(
          ([, item]) =>
            typeof item !== "string" || item === "" || item.includes("\n"),
        );
        for (const [key, item] of lines) {
          add(
            "shape",
            [...path, key],
            `expected one line of text, found ${describe(item)}`,
          );
        }
        if (lines.length > 0) return;
      }
      add(
        "shape",
        path,
        `expected one line of text, or one line per language; found ${describe(found)}`,
      );
      return;
    }
    default:
      add("shape", path, issue.message);
  }
}

export function checkShape<S extends z.ZodType>(
  schema: S,
  source: YamlSource,
  add: AddProblem,
): z.infer<S> | undefined {
  if (source.value === undefined) return undefined;
  if (
    typeof source.value !== "object" ||
    source.value === null ||
    Array.isArray(source.value)
  ) {
    add(
      "shape",
      [],
      `expected a map of keys and values, found ${describe(source.value)}`,
    );
    return undefined;
  }
  const result = schema.safeParse(source.value);
  if (result.success) return result.data;
  for (const issue of result.error.issues as unknown as LooseIssue[]) {
    reportIssue(issue, schema, source.value, add);
  }
  return undefined;
}

// ---------------------------------------------------------------------------
// Small checks used everywhere

export function isRealDate(text: string): boolean {
  if (!DATE_PATTERN.test(text)) return false;
  const date = new Date(`${text}T00:00:00Z`);
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === text
  );
}

export function listOf(values: Iterable<string>): string {
  const all = [...values];
  return all.length === 0 ? "none" : all.join(", ");
}

export function sha256Hex(data: Uint8Array): string {
  return createHash("sha256").update(data).digest("hex");
}

/** The entries of a folder, without hidden files; empty when there is no folder. */
export function entriesOf(
  path: string,
): { name: string; directory: boolean }[] {
  if (!existsSync(path)) return [];
  return readdirSync(path)
    .filter((name) => !name.startsWith("."))
    .sort()
    .map((name) => ({
      name,
      directory: statSync(join(path, name)).isDirectory(),
    }));
}
