// `npm run check`: every check of the repository, in order. The same command
// runs locally and on GitHub.
//
//   node tools/check.ts                  run every step, then print a summary
//   node tools/check.ts --only lint      run one step (may be repeated)
//   node tools/check.ts --list           print the steps and their commands
//
// To add a check, add one line to STEPS. A step passes when its command exits
// with 0. `needs` names the earlier step whose output the step reads; when
// that step fails, the step is skipped and counts as not passed.

import { main } from "./check/runner.ts";
import type { Step } from "./check/runner.ts";

export const STEPS: readonly Step[] = [
  { name: "format", command: "npm run --silent format:check" },
  { name: "lint", command: "npm run --silent lint" },
  { name: "types", command: "npm run --silent typecheck" },
  { name: "unit", command: "npm run --silent test:unit" },
  { name: "build", command: "npm run --silent build" },
  { name: "links", command: "node tools/check/links.ts dist", needs: "build" },
  {
    name: "outside-requests",
    command: "node tools/check/outside-requests.ts dist",
    needs: "build",
  },
  { name: "browser", command: "npm run --silent test:browser", needs: "build" },
];

if (import.meta.main) {
  process.exitCode = main(STEPS, process.argv.slice(2));
}
