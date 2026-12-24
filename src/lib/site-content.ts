// Reads the content for a build and refuses to go on when the build must not
// be made: when the content has format problems, and, for the public build,
// when an approval no longer matches its text ("the build fails until the
// file is approved again", docs/PLAN.md, section 7) or an approval by the
// checks does not hold.

import { existsSync } from "node:fs";
import { join } from "node:path";

import {
  ContentError,
  assertNoProblems,
  loadContent,
} from "../../tools/lib/content.ts";
import type { ContentModel } from "../../tools/lib/content.ts";
import { listVolumes } from "../../tools/lib/library.ts";
import { loadPlan, planVolumes } from "../../tools/lib/plan.ts";
import type { BuildSettings } from "../../tools/lib/site.ts";
import { staleApprovals, unmetApprovals } from "./visibility.ts";

/**
 * The volume ids citations may name, found the way the format check finds
 * them (tools/content/validate.ts): every scan of the fetch plan, or, where a
 * root has no plan, every volume of its library.
 */
function knownVolumes(root: string): string[] | undefined {
  const plan = join(root, "sources", "fetch-plan.json");
  if (existsSync(plan)) {
    return planVolumes(loadPlan(plan)).map((volume) => volume.id);
  }
  const library = join(root, "sources", "library");
  if (existsSync(join(library, "volumes.json"))) {
    return listVolumes({ root: library }).map((volume) => volume.id);
  }
  return undefined;
}

/**
 * The content of a build. Throws a `ContentError` that names every problem
 * when the content fails the format check, in any build, and when a public
 * build finds an approval that the text has outgrown, or an approval by the
 * checks whose conditions do not hold. The draft build shows such a page with
 * a banner instead.
 */
export function loadSiteContent(settings: BuildSettings): ContentModel {
  const root = settings.contentRoot;
  const volumes = knownVolumes(root);
  const model = loadContent(
    volumes === undefined ? { root } : { root, volumes },
  );
  assertNoProblems(model);
  if (settings.mode === "public") {
    const stale = staleApprovals(model);
    if (stale.length > 0) {
      const lines = stale.map(
        (item) =>
          `${item.sourceFile}: the text in "${item.lang}", or the evidence of its citations, has changed since its approval`,
      );
      throw new ContentError(
        `The public build stops: ${stale.length} approval${stale.length === 1 ? " no longer matches" : "s no longer match"} the text. ` +
          `The changed text is checked and approved again, or the change is taken back.\n${lines.join("\n")}`,
      );
    }
    const unmet = unmetApprovals(model);
    if (unmet.length > 0) {
      const lines = unmet.map(
        (item) =>
          `${item.sourceFile}: approved by the checks in "${item.lang}", but: ${item.reasons.join("; ")}`,
      );
      throw new ContentError(
        `The public build stops: ${unmet.length} approval${unmet.length === 1 ? "" : "s"} by the checks ${unmet.length === 1 ? "does" : "do"} not hold.\n${lines.join("\n")}`,
      );
    }
  }
  return model;
}
