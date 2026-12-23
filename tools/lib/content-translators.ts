// The translator of a passage, for a source that has more than one.
//
// content/data/sources.yaml names one translator for a source and, where
// parts of the book are by others, the passages of each of them
// (`otherTranslators`). A citation prints the translator of the passage it
// cites; a passage that runs from one translator's part into another's
// prints both, in the order of the text.
//
// The passages are compared by the numbers of the address: "10.111" lies in
// "10–12", "p. 40" in "p. 33–45". The page says nothing about which level a
// number belongs to, so both are written in the source's own scheme
// (sources/passages/schemes.json), where the levels stand in one order;
// tests/unit/review-data.test.ts compares the result with the translators
// that the passage indexes record.

/** One part of a source by another translator than the rest. */
export interface TranslatorPart {
  /** The work the passages belong to, where the source holds several. */
  work?: string;
  /** The passages, in the form of the source's addresses; upper levels alone name the whole of them ("10–12": books). */
  passages: string;
  translator: string;
}

/** A stretch of a text: the numbers of its first and its last place. */
export interface PassageSpan {
  start: number[];
  end: number[];
}

const PLACE = String.raw`\d+[a-z]?(?:\.\d+[a-z]?)*`;
/** "10.111", "10.111–115", "p. 33–45", "11 p. 284", "929a–929t". */
const ITEM = new RegExp(
  `^(?:(${PLACE}) )?(?:p\\. )?(${PLACE})(?:–(${PLACE}))?$`,
  "u",
);

function numbersOf(place: string): number[] {
  return place.split(".").map((part) => Number.parseInt(part, 10));
}

/**
 * Compares two places on the levels both have. A shorter place names all
 * that lies under it, so 0 means: the same place, or one inside the other.
 */
function compare(a: readonly number[], b: readonly number[]): number {
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    const difference = (a[i] ?? 0) - (b[i] ?? 0);
    if (difference !== 0) return difference;
  }
  return 0;
}

/**
 * The stretches an address names, or null when it is not made of numbers (a
 * headword, a named part, free words) or runs backwards.
 */
export function passageSpans(passage: string): PassageSpan[] | null {
  const spans: PassageSpan[] = [];
  for (const item of passage.split("; ")) {
    const match = ITEM.exec(item);
    if (match === null || match[2] === undefined) return null;
    const upper = match[1] === undefined ? [] : numbersOf(match[1]);
    const start = [...upper, ...numbersOf(match[2])];
    if (match[3] === undefined) {
      spans.push({ start, end: start });
      continue;
    }
    // The end of a range leaves out the levels it shares with the start.
    const last = numbersOf(match[3]);
    if (last.length > start.length) return null;
    const end = [...start.slice(0, start.length - last.length), ...last];
    if (compare(start, end) > 0) return null;
    spans.push({ start, end });
  }
  return spans;
}

/** True when two stretches share a place. */
export function spansMeet(a: PassageSpan, b: PassageSpan): boolean {
  return compare(a.end, b.start) >= 0 && compare(b.end, a.start) >= 0;
}

/** The place that follows a stretch, on the level its end is given on. */
function after(span: PassageSpan): number[] {
  const last = span.end[span.end.length - 1] ?? 0;
  return [...span.end.slice(0, -1), last + 1];
}

function translatorsOfSpan(
  span: PassageSpan,
  main: string,
  parts: readonly { span: PassageSpan; translator: string }[],
): string[] {
  const names: string[] = [];
  let from = span.start;
  for (const part of parts) {
    if (compare(part.span.end, from) < 0) continue;
    if (compare(span.end, part.span.start) < 0) break;
    const before = compare(from, part.span.start);
    if (before < 0 || (before === 0 && from.length < part.span.start.length)) {
      names.push(main);
    }
    names.push(part.translator);
    const beyond = compare(span.end, part.span.end);
    if (
      beyond < 0 ||
      (beyond === 0 && span.end.length >= part.span.end.length)
    ) {
      return names;
    }
    from = after(part.span);
  }
  names.push(main);
  return names;
}

/**
 * The translators of a passage, each once, in the order of the text. Null
 * when the source has several and the passage cannot be read, so that
 * nobody can tell whose it is.
 */
export function translatorsOf(
  labels: {
    translator?: string;
    otherTranslators?: readonly TranslatorPart[];
  },
  work: string | undefined,
  passage: string,
): string[] | null {
  const main = labels.translator;
  if (main === undefined) return [];
  const parts = (labels.otherTranslators ?? [])
    .filter((part) => part.work === undefined || part.work === work)
    .flatMap((part) =>
      (passageSpans(part.passages) ?? []).map((span) => ({
        span,
        translator: part.translator,
      })),
    )
    .sort((a, b) => compare(a.span.start, b.span.start));
  if (parts.length === 0) return [main];
  const spans = passageSpans(passage);
  if (spans === null) return null;
  return [
    ...new Set(spans.flatMap((span) => translatorsOfSpan(span, main, parts))),
  ];
}
