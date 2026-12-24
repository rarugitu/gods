// The bridge from the content rules to the passage index
// (tools/lib/passages.ts): checks that a cited passage sits on the cited
// scan page of the cited volume.
//
// The passage index reads addresses in the canonical form of its schemes
// ("theogony 453–506"; "1.15–40"). A content file states the work of a
// citation in its own field, so the passage is tried as written first, and
// then with the work in front of it. A passage that is neither is reported
// as "invalid": the rule turns that into a warning, not a failure, because
// the format does not yet say that every passage is written canonically.
//
// The original text of a work (source "originals") is cited as the
// translated work: `work: theogony`, `passage: "453–506"`. The address of
// its scheme opens with the source whose original is meant, "hesiod
// theogony 453–506", and the content file does not name that source. It
// follows from the work: the works of "originals" in content/data/
// sources.yaml are the works of the schemes that print an original, and no
// two of those schemes share a work id (`originalAddress`).
//
// Two answers must not be mixed up:
//   "unchecked"  by the state of the index nothing can be said, and nobody
//                is at fault: the volume has no page index yet, or the
//                source has no address scheme. A note.
//   "failed"     the check itself failed: the index is stale (the stored
//                text changed after it was built), a hand index is not the
//                file that was sealed, a file cannot be read, or the
//                comparison threw. An error, because until it is repaired
//                nothing is known about the citation, and a wrong address
//                would pass.

import { join } from "node:path";

import type {
  PassageAnswer,
  PassageChecker,
  PassageQuery,
} from "./content-rules-core.ts";
import type { LibraryAccess } from "./content-rules-library.ts";
import { checkCitation, loadSchemes } from "./passages.ts";
import type { PassagesOptions, Scheme } from "./passages.ts";

function failed(error: unknown): PassageAnswer {
  return {
    status: "failed",
    message: `the check against the passage index failed, so nothing is known about this address: ${error instanceof Error ? error.message : String(error)}`,
  };
}

/**
 * The address of an original text, from the work a content citation names:
 * the source that prints that work with its original, then the work where
 * that source's addresses name it, then the passage ("hesiod theogony
 * 453–506", "iliad 1.1–7"). When the work is no work of such a source, or
 * of two of them, the answer says so in `message` and nothing is guessed.
 */
export function originalAddress(
  schemes: readonly Scheme[],
  work: string,
  passage: string,
): { address: string } | { message: string } {
  const printing = schemes.filter((scheme) => scheme.original !== undefined);
  const targets = printing.filter((scheme) =>
    scheme.works.some((item) => item.id === work),
  );
  const [target, ...others] = targets;
  if (target === undefined) {
    return {
      message: `the citation names the work "${work}", which is no work of a source that is indexed with its original text (their works: ${printing.flatMap((scheme) => scheme.works.map((item) => item.id)).join(", ") || "none"})`,
    };
  }
  if (others.length > 0) {
    return {
      message: `the citation names the work "${work}", which ${targets.map((scheme) => `"${scheme.source}"`).join(" and ")} both have: the source whose original is meant cannot be told from the work`,
    };
  }
  const named = target.works.length !== 1 || target.namesWork === true;
  return {
    address: named
      ? `${target.source} ${work} ${passage}`
      : `${target.source} ${passage}`,
  };
}

/** The checker of a project root: its `sources/passages/` and `sources/library/`. */
export function passageCheckerFromRoot(
  root: string,
  library: LibraryAccess,
): PassageChecker {
  const options: PassagesOptions = {
    root: join(root, "sources", "passages"),
    libraryRoot: join(root, "sources", "library"),
    volumes: library.list().map((volume) => ({
      id: volume.id,
      sources: volume.sources,
      text: volume.hasText ? "recognised" : "none",
    })),
  };
  return (query: PassageQuery): PassageAnswer => {
    // A source without an address scheme is not a wrong address: its
    // passages are not indexed, and the citation is listed as unchecked.
    let schemes: readonly Scheme[];
    try {
      schemes = loadSchemes(options).schemes;
    } catch (error) {
      return failed(error);
    }
    const scheme = schemes.find((item) => item.source === query.source);
    if (scheme === undefined) {
      return {
        status: "unchecked",
        message: `cannot be checked: source "${query.source}" has no address scheme in the passage index`,
      };
    }
    const forms = [query.passage];
    let invalid: PassageAnswer | null = null;
    if (query.work !== undefined && scheme.delegates === "sources") {
      const original = originalAddress(schemes, query.work, query.passage);
      if ("address" in original) forms.push(original.address);
      else {
        invalid = {
          status: "invalid",
          message: `the address cannot be checked against the passage index: ${original.message}`,
        };
      }
    } else if (query.work !== undefined) {
      forms.push(`${query.work} ${query.passage}`);
    }
    for (const passage of forms) {
      let result;
      try {
        result = checkCitation(
          {
            source: query.source,
            passage,
            volume: query.volume,
            page: query.page,
            pages: query.pages,
          },
          options,
        );
      } catch (error) {
        return failed(error);
      }
      switch (result.status) {
        case "invalid":
          // Of two forms that are both refused, the one with the work in
          // front is the one the citation means.
          if (invalid === null || passage !== query.passage) {
            invalid = {
              status: "invalid",
              message: `the address cannot be checked against the passage index: ${result.message}`,
            };
          }
          continue;
        case "mismatch":
          return {
            status: "mismatch",
            message: `the passage index disagrees with the citation: ${result.message}`,
          };
        case "ok":
          if (result.approximate !== true)
            return { status: "ok", message: "ok" };
          return {
            status: "ok",
            approximate: true,
            ...(result.wholeVolume === true
              ? { wholeVolume: query.volume }
              : {}),
            message: `the passage index puts the passage on scan page ${query.page} of "${query.volume}", but cannot be exact: ${(result.doubts ?? [result.message]).join("; ")}`,
          };
        case "unchecked":
        case "unlisted":
          return { status: result.status, message: result.message };
      }
    }
    return (
      invalid ?? {
        status: "unchecked",
        message: "cannot be checked: no passage",
      }
    );
  };
}
