// Checks the record of a stored volume against the fetch plan and against
// what the fetch tool writes. The checksums tie a text to its record; these
// checks tie the record to the scan it names, so that a record changed by
// hand, or the text and record of another scan put in its place, is seen.
//
// Used by tools/sources/verify.ts.

import { ARCHIVE, POLONA } from "./fetchers.ts";
import { IMAGES_NAME } from "./library.ts";
import type { Page, VolumeMeta } from "./library.ts";
import { NOTICE_RULES } from "./notices.ts";
import type { PlanVolume } from "./plan.ts";

/** What the fetch tool records as the format of each library's text. */
const TEXT_FORMAT: Record<VolumeMeta["origin"]["provider"], string> = {
  "archive.org": "djvu-xml",
  polona: "alto",
};

/** True for a day of the calendar written YYYY-MM-DD. */
export function isCalendarDate(text: string): boolean {
  if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(text)) return false;
  const date = new Date(`${text}T00:00:00Z`);
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === text
  );
}

/** The leaf numbers of "622 (Color Card), 623 (White Card)"; "none" has none. */
function leavesLeftOut(text: string): number[] | null {
  if (text === "none") return [];
  const leaves: number[] = [];
  for (const item of text.split(/, (?=[0-9]+ \()/)) {
    const match = /^([0-9]+) \(.*\)$/.exec(item);
    if (match === null) return null;
    leaves.push(Number(match[1]));
  }
  return leaves;
}

/**
 * Looks for what the record of a volume says that cannot be so.
 *
 * `pages`: the pages of the stored text, or null if it could not be read
 * (that is reported elsewhere). `images`: the content of the volume's
 * `images.json`, or null if the file is not there.
 */
export function checkRecord(
  meta: VolumeMeta,
  planned: PlanVolume,
  pages: readonly Pick<Page, "index">[] | null,
  images: string | null,
): string[] {
  const problems: string[] = [];
  const at = `volume "${meta.id}"`;
  const origin = meta.origin;
  if (meta.label !== planned.label) {
    problems.push(
      `${at}: the label is "${meta.label}", the plan says "${planned.label}"`,
    );
  }
  if (origin.textFormat !== TEXT_FORMAT[origin.provider]) {
    problems.push(
      `${at}: the text format is recorded as "${origin.textFormat}"; text from ${origin.provider} is "${TEXT_FORMAT[origin.provider]}"`,
    );
  }
  if (!isCalendarDate(meta.fetchedOn)) {
    problems.push(`${at}: the fetch date "${meta.fetchedOn}" is not a date`);
  }
  if (origin.fetched.length === 0) {
    problems.push(`${at}: no fetched address is recorded`);
  }
  // Every address the fetch tool asks is one of the scan library, and names
  // the scan.
  const home =
    origin.provider === "polona"
      ? new URL(POLONA.contents(origin.id)).origin
      : new URL(ARCHIVE.metadata(origin.id)).origin;
  for (const address of origin.fetched) {
    if (!address.startsWith(`${home}/`) || !address.includes(origin.id)) {
      problems.push(
        `${at}: the fetched address ${address} is not an address of ${origin.id} at ${home}`,
      );
    }
  }
  const indexes = pages === null ? null : new Set(pages.map((p) => p.index));
  for (const removal of meta.removed) {
    if (!NOTICE_RULES.includes(removal.rule)) {
      problems.push(
        `${at}: a removal names the rule "${removal.rule}", which tools/lib/notices.ts does not have`,
      );
    }
    const absent =
      indexes === null ? [] : removal.pages.filter((p) => !indexes.has(p));
    if (removal.pages.length === 0 || absent.length > 0) {
      problems.push(
        `${at}: the removal by "${removal.rule}" names ${removal.pages.length === 0 ? "no page" : `scan page ${absent.join(", ")}, which the volume does not have`}`,
      );
    }
  }
  if (origin.provider === "polona") {
    // The page images of a Polona scan are reached through this list, and
    // the list has one entry per scan page.
    if (meta.files[IMAGES_NAME] === undefined) {
      problems.push(`${at}: the manifest records no ${IMAGES_NAME}`);
    } else if (images !== null) {
      let list: unknown;
      try {
        list = JSON.parse(images);
      } catch {
        list = null;
      }
      const entries =
        typeof list === "object" && list !== null
          ? (list as { pages?: unknown }).pages
          : undefined;
      if (
        !Array.isArray(entries) ||
        (list as { imageUrl?: unknown }).imageUrl !== POLONA.imageTemplate
      ) {
        problems.push(
          `${at}: ${IMAGES_NAME} is not the list of page images the fetch tool writes`,
        );
      } else if (entries.length !== meta.pageCount) {
        problems.push(
          `${at}: ${IMAGES_NAME} lists ${entries.length} page images, the volume has ${meta.pageCount} scan pages`,
        );
      }
    }
  } else {
    // The scan's own record says how many leaves it has and which of them
    // are left out; the rest are the scan pages of the volume.
    const leaves = Number(origin.record["leaves"]);
    const leftOut = leavesLeftOut(origin.record["leavesLeftOut"] ?? "");
    if (!Number.isInteger(leaves) || leftOut === null) {
      problems.push(
        `${at}: the record does not say how many leaves the scan has and which are left out`,
      );
    } else {
      if (leaves - leftOut.length !== meta.pageCount) {
        problems.push(
          `${at}: the scan has ${leaves} leaves and ${leftOut.length} are left out, but the volume has ${meta.pageCount} scan pages`,
        );
      }
      const stored = leftOut.filter((leaf) => indexes?.has(leaf) === true);
      if (stored.length > 0) {
        problems.push(
          `${at}: scan page ${stored.join(", ")} is stored, but the record says that leaf is left out`,
        );
      }
    }
  }
  return problems;
}

/**
 * The volumes of the manifest stand in the order of the plan. Returns the
 * first volume that is out of place, or null.
 */
export function firstOutOfOrder(
  stored: readonly string[],
  plan: readonly string[],
): string | null {
  let last = -1;
  for (const id of stored) {
    const position = plan.indexOf(id);
    if (position < 0) continue;
    if (position < last) return id;
    last = position;
  }
  return null;
}
