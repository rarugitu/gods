// Looks the quoted passages of a citation up in the source library, for the
// review sheets: is the passage where the citation says it is, and which
// address opens the scan at that page?
//
// A look-up never throws for a fault in the content or the library: a volume
// that is missing, a page that is not there, a text that fails its checksum
// are all results, and the sheet shows them. Nothing is hidden.
//
// The library is read when a sheet is made, never from a copy: volumes are
// still being added to it.

import { existsSync } from "node:fs";
import { join } from "node:path";

import { LibraryError, findQuote, loadVolume } from "./library.ts";
import type { Volume } from "./library.ts";
import { PlanError, loadPlan, planVolumes } from "./plan.ts";
import { plannedScanPageUrl, scanPageUrl } from "./scan-links.ts";
import type { ScanAddress, ScanPageLink } from "./scan-links.ts";

/**
 * - `cited-page`: the passage stands word for word on a scan page the
 *   citation names.
 * - `elsewhere`: it is in the volume, but on other scan pages.
 * - `split`: its first words end one page and the rest start the next
 *   (only page numbers and running heads between them). Weaker evidence
 *   than one run of words. The same search as the content check makes.
 * - `not-found`: it is not in the stored text of the volume.
 * - `from-image`: the volume has no recognised text; the words were read
 *   from the page image and no script can find them.
 * - `unchecked`: it could not be looked up, for the reason in `detail`.
 */
export type LookupState =
  | "cited-page"
  | "elsewhere"
  | "split"
  | "not-found"
  | "from-image"
  | "unchecked";

export interface QuoteLookup {
  state: LookupState;
  /** The scan pages the passage was found on. */
  pages: number[];
  /**
   * For `split`: true when the citation names both pages and the quote does
   * not name one page of its own, which is when the content check accepts
   * the quote.
   */
  onCitedPage?: boolean;
  /** Why it could not be checked, or what else is wrong. */
  detail?: string;
}

export interface ScanPage {
  index: number;
  /** False when the volume is not in the library or has no such scan page. */
  exists: boolean;
  /** The page number printed on the page, as the scan library records it. */
  printed: string | null;
  /** False when the scan page has no recognised text. */
  hasText: boolean;
  /** Null when nothing is known of the scan. */
  link: ScanPageLink | null;
}

/** A planned scan: where it is, and whether the library can hold its text. */
export interface PlannedScan extends ScanAddress {
  /** False for a scan without recognised text, which is never in the library. */
  hasText: boolean;
}

export interface Library {
  /** The folder that holds volumes.json. */
  root: string;
  /** The scans of the fetch plan by volume id; empty when the root has no plan. */
  planned: Map<string, PlannedScan>;
}

export interface VolumeAccess {
  id: string;
  /** Null when the volume could not be read. */
  volume: Volume | null;
  /** Why the volume could not be read. */
  error?: string;
  /** The scan as the fetch plan has it, when the volume is not in the library. */
  planned?: PlannedScan;
}

/** The source library of a project root (`<root>/sources/`). */
export function openLibrary(projectRoot: string): Library {
  const planned = new Map<string, PlannedScan>();
  const planPath = join(projectRoot, "sources", "fetch-plan.json");
  if (existsSync(planPath)) {
    try {
      for (const volume of planVolumes(loadPlan(planPath))) {
        planned.set(volume.id, {
          provider: volume.provider,
          originId: volume.originId,
          scanUrl: volume.scanUrl,
          hasText: volume.text !== "none",
        });
      }
    } catch (error) {
      // A plan that cannot be read costs the links to scans that are not in
      // the library; the sheet then says that such a volume is unknown.
      if (!(error instanceof PlanError)) throw error;
    }
  }
  return { root: join(projectRoot, "sources", "library"), planned };
}

/** Reads a volume of the library. A failure is part of the result. */
export function openVolume(library: Library, id: string): VolumeAccess {
  try {
    return { id, volume: loadVolume(id, { root: library.root }) };
  } catch (error) {
    if (!(error instanceof LibraryError)) throw error;
    const access: VolumeAccess = { id, volume: null, error: error.message };
    const planned = library.planned.get(id);
    if (planned !== undefined) {
      access.planned = planned;
      access.error = planned.hasText
        ? `volume "${id}" is in the fetch plan but not in the library yet`
        : `volume "${id}" has no recognised text: it is read from the page images`;
    }
    return access;
  }
}

/** What the library knows of one scan page of a volume. */
export function scanPage(access: VolumeAccess, index: number): ScanPage {
  const volume = access.volume;
  if (volume === null) {
    return {
      index,
      exists: false,
      printed: null,
      hasText: false,
      link:
        access.planned === undefined
          ? null
          : plannedScanPageUrl(access.planned, index),
    };
  }
  const page = volume.pages.find((item) => item.index === index);
  return {
    index,
    exists: page !== undefined,
    printed: page?.printed ?? null,
    hasText: page !== undefined && page.text !== "",
    link: scanPageUrl(volume, index),
  };
}

/**
 * Looks one quoted passage up. `expected` are the scan pages it should stand
 * on: the page the quote names, or else every page of its citation.
 * `fromImage` is the quote's own mark that its words were read from the page
 * image.
 */
export function lookUpQuote(
  access: VolumeAccess,
  quote: string,
  expected: readonly number[],
  fromImage = false,
): QuoteLookup {
  const volume = access.volume;
  if (volume === null) {
    if (fromImage && access.planned?.hasText === false) {
      return { state: "from-image", pages: [] };
    }
    return {
      state: "unchecked",
      pages: [],
      detail: access.error ?? "the volume could not be read",
    };
  }
  const marked = fromImage
    ? {
        detail:
          "the quote is marked as read from the page image, but the volume has recognised text",
      }
    : {};
  try {
    const onCited: number[] = [];
    for (const page of expected) {
      if (findQuote(volume, quote, { page }).length > 0) onCited.push(page);
    }
    if (onCited.length > 0) {
      return { state: "cited-page", pages: onCited, ...marked };
    }
    const anywhere = findQuote(volume, quote, { allowSplit: true });
    const whole = anywhere.filter((match) => match.kind === "page");
    if (whole.length > 0) {
      return {
        state: "elsewhere",
        pages: whole.flatMap((match) => match.pages),
        ...marked,
      };
    }
    const split = anywhere[0];
    if (split !== undefined) {
      return {
        state: "split",
        pages: split.pages,
        onCitedPage: split.pages.every((page) => expected.includes(page)),
        ...marked,
      };
    }
  } catch (error) {
    if (!(error instanceof LibraryError)) throw error;
    return { state: "unchecked", pages: [], detail: error.message };
  }

  const pages = expected.map((index) => scanPage(access, index));
  const absent = pages.filter((page) => !page.exists);
  if (pages.length > 0 && absent.length === pages.length) {
    return {
      state: "unchecked",
      pages: [],
      detail: `the volume has no scan page ${absent.map((page) => page.index).join(", ")}`,
    };
  }
  if (pages.length > 0 && pages.every((page) => !page.hasText)) {
    return {
      state: "unchecked",
      pages: [],
      detail:
        "the cited scan page has no recognised text: compare with the page image",
    };
  }
  return { state: "not-found", pages: [], ...marked };
}
