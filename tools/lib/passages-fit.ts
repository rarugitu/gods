// Gives the pages of a division their first and last number, from the
// numbers that were read on the pages and the count of lines between them.
// Shared by the numbering modes that count lines (passages-modes/); it
// imports nothing of the build.

/** See `fitLines`: what a link between two numbers costs if the count disagrees. */
const INEXACT_COST = 0.75;
/**
 * See `fitLines`: what a break in the printed numbering costs. A page whose
 * numbers were misread the same way twice needs two breaks, one into it and
 * one out of it, and is dropped instead; a stretch of the book that is
 * misnumbered also needs two, but more numbers stand behind it.
 */
const BREAK_COST = 1.5;
/** See `fitLines`: a number read this many times on one page is firm. */
const FIRM_WEIGHT = 2;

export interface FitPage {
  page: number;
  /** Lines of the work counted on the page. */
  count: number;
  /**
   * What was read on the page about the number of its first line: each
   * value with its weight (how many numbers on the page point to it). At
   * most one of them is used.
   */
  reads: { value: number; weight: number }[];
  /** The first line number set by an override. */
  forced?: number;
}

export interface FittedPage {
  page: number;
  from: number;
  to: number;
  /**
   * `read`: the number was read on the page. `start`: the first page of a
   * book. `counted`: counted on from the nearest page where it was read, in
   * agreement with the next such page. `estimated`: the count disagrees
   * with the numbers read, or a number read twice on the page itself was
   * not used, so the lines of the page are an estimate. `override`: set by
   * hand.
   */
  basis: "read" | "start" | "counted" | "estimated" | "override";
}

export interface FitResult {
  pages: FittedPage[];
  /** The largest disagreement between count and numbers, in lines. */
  maxError: number;
  /** Numbers that were read but do not fit the pages around them. */
  rejected: { page: number; value: number }[];
  /**
   * Where the printed numbering itself does not run on: the page that starts
   * `step` lines later (or, if negative, earlier) than the lines before it
   * end.
   */
  breaks: { page: number; step: number }[];
}

/**
 * Gives every page of a book its first and last line number.
 *
 * The numbers read on the pages are the evidence; the count of lines joins
 * them. The largest set of numbers that agree with one another and with the
 * counts is kept (a number is misread more often than a line is miscounted),
 * and the pages between them are filled in by counting.
 *
 * The numbering printed in a book can itself be faulty: it steps back or
 * jumps ahead, and from there on runs on regularly again. Such a break is
 * accepted only between two firm numbers, each set by hand or read at least
 * twice on its page (two numbers of one margin that agree), and it is
 * reported, so that a person can look at the pages.
 */
export function fitLines(input: readonly FitPage[]): FitResult {
  const pages = input.filter((p) => p.count > 0 || p.forced !== undefined);
  if (pages.length === 0)
    return { pages: [], maxError: 0, rejected: [], breaks: [] };
  const sums = [0];
  for (const page of pages)
    sums.push((sums[sums.length - 1] ?? 0) + page.count);
  const counted = (i: number, j: number): number =>
    (sums[j] ?? 0) - (sums[i] ?? 0);

  interface Anchor {
    at: number;
    value: number;
    weight: number;
    /** Always kept: the start of the book or an override. */
    fixed: boolean;
    /** Trusted enough to prove a break in the printed numbering. */
    firm: boolean;
  }
  const anchors: Anchor[] = [];
  pages.forEach((page, at) => {
    if (page.forced !== undefined)
      anchors.push({
        at,
        value: page.forced,
        weight: 1,
        fixed: true,
        firm: true,
      });
    else if (at === 0)
      anchors.push({ at, value: 1, weight: 1, fixed: true, firm: true });
    else {
      for (const { value, weight } of page.reads) {
        anchors.push({
          at,
          value,
          weight,
          fixed: false,
          firm: weight >= FIRM_WEIGHT,
        });
      }
    }
  });
  // The usual number of lines on a page of this book, and the most a page
  // can hold.
  const tally = new Map<number, number>();
  for (const page of pages)
    tally.set(page.count, (tally.get(page.count) ?? 0) + 1);
  const usual =
    [...tally].sort((x, y) => y[1] - x[1] || y[0] - x[0])[0]?.[0] ?? 0;
  const most = usual + 2;
  // Two numbers agree if the lines between them can be the lines counted.
  // The count may be two lines too high on a page (a note, a line broken in
  // two by the recognition); it may be much too low, because the recognition
  // loses lines, but a page never holds more than `most`.
  type Link = "exact" | "inexact" | "break" | "none";
  const link = (a: Anchor, b: Anchor): Link => {
    const gap = b.at - a.at;
    const lines = counted(a.at, b.at);
    const between = b.value - a.value;
    if (between === lines) return "exact";
    const slack = 2 * gap + (a.at === 0 ? 3 : 0);
    if (
      between > 0 &&
      between >= lines - slack &&
      between <= Math.max(lines + slack, most * gap)
    ) {
      return "inexact";
    }
    // Out by a whole hundred: the first digit of the numbers was lost or
    // misread ("55" for 155), which happens to all numbers of a page alike.
    if ((between - lines) % 100 === 0) return "none";
    return a.firm && b.firm ? "break" : "none";
  };
  // The heaviest chain of anchors in which each agrees with the one before.
  // Fixed anchors (the start of the book, overrides) are always in it.
  const best: number[] = [];
  const from: number[] = [];
  anchors.forEach((anchor, j) => {
    let score = j === 0 ? anchor.weight : Number.NEGATIVE_INFINITY;
    let source = -1;
    for (let i = j - 1; i >= 0; i--) {
      const earlier = anchors[i];
      if (earlier === undefined || earlier.at === anchor.at) continue;
      const reached = best[i] ?? Number.NEGATIVE_INFINITY;
      // Two links whose numbers and count differ cost more than one number
      // read once is worth: of three numbers in a row, the middle one is
      // dropped if it disagrees with the count on both sides and the outer
      // two agree with it (a misread or misprinted head). One such link
      // costs less, so the last number of a book is kept.
      const kind = link(earlier, anchor);
      const cost =
        kind === "exact" ? 0 : kind === "inexact" ? INEXACT_COST : BREAK_COST;
      const gain = reached + anchor.weight - cost;
      if (kind !== "none" && gain > score) {
        score = gain;
        source = i;
      }
      if (earlier.fixed) break;
    }
    best.push(score);
    from.push(source);
  });
  let lastFixed = 0;
  anchors.forEach((anchor, j) => {
    if (anchor.fixed) lastFixed = j;
  });
  let end = lastFixed;
  for (let j = lastFixed + 1; j < anchors.length; j++) {
    if (
      (best[j] ?? Number.NEGATIVE_INFINITY) >
      (best[end] ?? Number.NEGATIVE_INFINITY)
    )
      end = j;
  }
  const chain: Anchor[] = [];
  for (let j = end; j >= 0; j = from[j] ?? -1) {
    const anchor = anchors[j];
    if (anchor === undefined) break;
    chain.unshift(anchor);
    if (j === 0) break;
  }
  // Of a page that gave no number to the chain, the value most numbers
  // pointed to is reported.
  const kept = new Set(chain.map((a) => a.at));
  const rejected: { page: number; value: number }[] = [];
  const reported = new Set<number>();
  const doubted = new Map<number, number>();
  for (const anchor of anchors) {
    if (kept.has(anchor.at) || reported.has(anchor.at)) continue;
    reported.add(anchor.at);
    rejected.push({ page: pages[anchor.at]?.page ?? -1, value: anchor.value });
    // A firm number that was not used: the page says one thing and the
    // pages around it another.
    if (anchor.firm) doubted.set(anchor.at, anchor.value);
  }

  const uncertainEnd = new Set<number>();
  const breakAt = new Map<number, number>();
  const firsts = new Array<number>(pages.length).fill(0);
  const basis = new Array<FittedPage["basis"]>(pages.length).fill("counted");
  let maxError = 0;
  chain.forEach((anchor, c) => {
    firsts[anchor.at] = anchor.value;
    basis[anchor.at] =
      pages[anchor.at]?.forced !== undefined
        ? "override"
        : anchor.at === 0
          ? "start"
          : "read";
    const next = chain[c + 1];
    const stop = next === undefined ? pages.length : next.at;
    const total = next === undefined ? null : next.value - anchor.value;
    const lines = counted(anchor.at, stop);
    const kind = next === undefined ? "exact" : link(anchor, next);
    if (kind === "exact" || kind === "break" || total === null) {
      for (let k = anchor.at + 1; k < stop; k++) {
        firsts[k] = anchor.value + counted(anchor.at, k);
        basis[k] = "counted";
      }
      if (kind === "break" && next !== undefined && total !== null) {
        // The numbering breaks somewhere between the two numbers. It is put
        // before the later one; if pages lie between, they may be on the
        // wrong side of it.
        breakAt.set(next.at, total - lines);
        if (stop - anchor.at > 1) {
          maxError = Math.max(maxError, Math.abs(total - lines));
          for (let k = anchor.at + 1; k < stop; k++) basis[k] = "estimated";
          uncertainEnd.add(anchor.at);
        }
      }
      return;
    }
    if (stop - anchor.at > 1)
      maxError = Math.max(maxError, Math.abs(total - lines));
    // The count and the numbers disagree. Lines the recognition lost are
    // given back to the pages that fall short of the usual number; lines
    // counted too many are taken from the pages that exceed it; what is left
    // is spread evenly.
    const lengths = pages.slice(anchor.at, stop).map((p) => p.count);
    let owed = total - lines;
    const step = owed > 0 ? 1 : -1;
    for (let i = 0; i < lengths.length && owed !== 0; i++) {
      const room = Math.max((usual - (lengths[i] ?? 0)) * step, 0);
      const give = Math.min(Math.abs(owed), room);
      lengths[i] = (lengths[i] ?? 0) + step * give;
      owed -= step * give;
    }
    for (
      let i = 0, idle = 0;
      owed !== 0 && idle < lengths.length;
      i = (i + 1) % lengths.length
    ) {
      if (step < 0 && (lengths[i] ?? 0) <= 1) {
        idle++;
        continue;
      }
      idle = 0;
      lengths[i] = (lengths[i] ?? 0) + step;
      owed -= step;
    }
    let first = anchor.value;
    for (let k = anchor.at + 1; k < stop; k++) {
      first += lengths[k - anchor.at - 1] ?? 0;
      firsts[k] = first;
      basis[k] = "estimated";
    }
    // The last line of the anchor's own page is an estimate too.
    if (stop - anchor.at > 1) uncertainEnd.add(anchor.at);
  });
  for (const [at, value] of doubted) {
    const off = Math.abs(value - (firsts[at] ?? value));
    // Not a doubt: the number agrees after all, or its first digit was lost.
    if (off % 100 === 0) continue;
    maxError = Math.max(maxError, off);
    uncertainEnd.add(at);
  }
  const fitted = pages.map((page, at): FittedPage => {
    const first = firsts[at] ?? 1;
    const next = firsts[at + 1];
    const byCount = first + Math.max(page.count, 1) - 1;
    return {
      page: page.page,
      from: first,
      to:
        next === undefined || breakAt.has(at + 1)
          ? byCount
          : Math.max(next - 1, first),
      basis: uncertainEnd.has(at) ? "estimated" : (basis[at] ?? "counted"),
    };
  });
  const breaks = [...breakAt].map(([at, step]) => ({
    page: pages[at]?.page ?? -1,
    step,
  }));
  return { pages: fitted, maxError, rejected, breaks };
}
