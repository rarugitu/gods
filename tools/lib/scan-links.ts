// Addresses that open a scan of the source library at one page, for the
// review sheets: the owner reads a quoted passage and follows the link to the
// page it was taken from.
//
// Both patterns were tried against the live readers on 2026-12-23
// (review/README.md, "Scan links"):
//
// - Polona: `https://polona.pl/item-view/<object>?page=<n>` opens the reader
//   at the scan page with index n, counted from 0. That is the page index of
//   the library (`[[page n …]]` in text.txt).
// - Internet Archive: `https://archive.org/details/<item>/page/n<k>/mode/1up`
//   opens the reader at the k-th leaf that is part of the book, counted from
//   0. That is NOT the leaf number, which is the page index of the library:
//   a scan may begin with a colour card that the reader leaves out. k is the
//   position of the page in the volume's text file, so it needs the volume's
//   list of pages.
//
// Nothing here fetches anything, and no volume of the library is named.

import type { Volume, VolumeMeta } from "./library.ts";

/** The Polona reader, opened at the scan page with this index (from 0). */
export function polonaPageUrl(objectId: string, pageIndex: number): string {
  return `https://polona.pl/item-view/${encodeURIComponent(objectId)}?page=${pageIndex}`;
}

/**
 * The Internet Archive's reader, opened at the page at `position` (from 0)
 * among the leaves that are part of the book.
 */
export function archivePageUrl(itemId: string, position: number): string {
  return `https://archive.org/details/${encodeURIComponent(itemId)}/page/n${position}/mode/1up`;
}

export interface ScanPageLink {
  url: string;
  /**
   * True when the address opens the scan at the page itself. False when it
   * only opens the scan, and the reader has to go to the page by its number.
   */
  exact: boolean;
}

/** A scan as the fetch plan or a volume's origin record names it. */
export interface ScanAddress {
  provider: string;
  /** The Polona object or the Internet Archive item. */
  originId: string;
  /** The scan as SOURCES.md links it. */
  scanUrl: string;
}

/**
 * The address of one scan page of a scan that is not in the library (a scan
 * without recognised text is in the fetch plan only). A Polona page is
 * addressed by its index alone; an Internet Archive page is not, so that
 * link leads to the scan as a whole.
 */
export function plannedScanPageUrl(
  scan: ScanAddress,
  pageIndex: number,
): ScanPageLink {
  if (
    scan.provider === "polona" &&
    Number.isInteger(pageIndex) &&
    pageIndex >= 0
  ) {
    return { url: polonaPageUrl(scan.originId, pageIndex), exact: true };
  }
  return { url: scan.scanUrl, exact: false };
}

function isVolume(volume: Volume | VolumeMeta): volume is Volume {
  return "pages" in volume;
}

/**
 * The address of one scan page of a volume. `pageIndex` is the page index of
 * the library. Give the loaded volume where it is at hand: an Internet
 * Archive page can only be addressed through the volume's list of pages.
 * Without it, or for a page the volume does not hold, the link leads to the
 * scan as a whole (`exact: false`).
 */
export function scanPageUrl(
  volume: Volume | VolumeMeta,
  pageIndex: number,
): ScanPageLink {
  const meta = isVolume(volume) ? volume.meta : volume;
  const whole: ScanPageLink = { url: meta.origin.scanUrl, exact: false };
  if (!Number.isInteger(pageIndex) || pageIndex < 0) return whole;
  if (isVolume(volume)) {
    const position = volume.pages.findIndex((page) => page.index === pageIndex);
    if (position < 0) return whole;
    if (meta.origin.provider === "archive.org") {
      return { url: archivePageUrl(meta.origin.id, position), exact: true };
    }
  }
  if (meta.origin.provider === "polona") {
    return { url: polonaPageUrl(meta.origin.id, pageIndex), exact: true };
  }
  return whole;
}
