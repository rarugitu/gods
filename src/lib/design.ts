// Which of the two proposed designs a draft build wears. Temporary: the
// owner picks one of them at gate G3, and this file then goes away with the
// other design (docs/DESIGN.md, "After the choice").
//
//   NUMINA_DESIGN=a|b    read by the draft build and the draft preview only;
//                        without it they wear the first design
//
// A public build has no design yet and never reads the variable: it keeps
// the plain values of src/styles/tokens.css.

export const DESIGN_ENV = "NUMINA_DESIGN";

export const DESIGNS = ["a", "b"] as const;
export type Design = (typeof DESIGNS)[number];

export function resolveDesign(
  draft: boolean,
  env: Readonly<Record<string, string | undefined>>,
): Design | null {
  if (!draft) return null;
  const given = env[DESIGN_ENV]?.trim() ?? "";
  if (given === "") return DESIGNS[0];
  const design = DESIGNS.find((id) => id === given);
  if (design === undefined) {
    throw new Error(
      `${DESIGN_ENV} must be one of ${DESIGNS.join(", ")}: got ${JSON.stringify(given)}`,
    );
  }
  return design;
}
