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

import { join } from "node:path";

import type {
  PassageAnswer,
  PassageChecker,
  PassageQuery,
} from "./content-rules-core.ts";
import type { LibraryAccess } from "./content-rules-library.ts";
import { checkCitation, loadSchemes } from "./passages.ts";
import type { PassagesOptions } from "./passages.ts";

/** The checker of a project root: its `sources/passages/` and `sources/library/`. */
export function passageCheckerFromRoot(
  root: string,
  library: LibraryAccess,
): PassageChecker {
  const options: PassagesOptions = {
    root: join(root, "sources", "passages"),
    libraryRoot: join(root, "sources", "library"),
    volumes: library
      .list()
      .map((volume) => ({ id: volume.id, sources: volume.sources })),
  };
  return (query: PassageQuery): PassageAnswer => {
    // A source without an address scheme is not a wrong address: its
    // passages are not indexed, and the citation is listed as unchecked.
    try {
      const known = loadSchemes(options).schemes.some(
        (scheme) => scheme.source === query.source,
      );
      if (!known) {
        return {
          status: "unchecked",
          message: `cannot be checked: source "${query.source}" has no address scheme in the passage index`,
        };
      }
    } catch (error) {
      return {
        status: "unchecked",
        message: `cannot be checked: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
    const forms =
      query.work === undefined
        ? [query.passage]
        : [query.passage, `${query.work} ${query.passage}`];
    let invalid: PassageAnswer | null = null;
    for (const passage of forms) {
      let result;
      try {
        result = checkCitation(
          {
            source: query.source,
            passage,
            volume: query.volume,
            page: query.page,
          },
          options,
        );
      } catch (error) {
        return {
          status: "unchecked",
          message: `cannot be checked: ${error instanceof Error ? error.message : String(error)}`,
        };
      }
      if (result.status === "invalid") {
        invalid ??= {
          status: "invalid",
          message: `the address cannot be checked against the passage index: ${result.message}`,
        };
        continue;
      }
      if (result.status === "mismatch") {
        return {
          status: "mismatch",
          message: `the passage index disagrees with the citation: ${result.message}`,
        };
      }
      return { status: result.status, message: result.message };
    }
    return (
      invalid ?? {
        status: "unchecked",
        message: "cannot be checked: no passage",
      }
    );
  };
}
