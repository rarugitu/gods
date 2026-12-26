// The people without a page: content/data/people.yaml
// (docs/CONTENT-FORMAT.md, section 6). Gods, heroes and others whom pages
// name as relatives and who have no page and no glossary entry. The list
// gives each of them one id, so that two pages mean the same person by the
// same reference and two people of one name stay two; and it holds the
// relations that no page can hold, those between two people without a page.
//
// The key of a person is the key their page would have (`<pantheon>/<id>`).
// A reference to it does not change when the page is written: the entry is
// then taken out of the list.
//
// The file is checked and approved like a page, under `data:people`. A root
// without it has no such list, and the rules that need one do not run.

import { z } from "zod";

import {
  ApprovalSchema,
  FlagSchema,
  PAGE_KEY_PATTERN,
  RelativeEntrySchema,
  StampSchema,
} from "./content-schema.ts";

/** The id of the file among the data files, and its key among all content. */
export const PEOPLE_ID = "people";
export const PEOPLE_KEY = `data:${PEOPLE_ID}`;

const line = z
  .string()
  .regex(/^[^\n]+$/, "must be one line of text, and not empty");

/** `group`: several people under one name. `unnamed`: the sources give no name. */
export const PERSON_KINDS = ["group", "unnamed"] as const;

export const PersonSchema = z.strictObject({
  /** The name in each language, as every page prints it. */
  name: z.record(z.string(), line),
  is: z.enum(PERSON_KINDS).optional(),
  /** Why this is not the other person or entry of the same name. Not shown. */
  distinct: line.optional(),
  /** Relations to others, each cited; no variants. */
  relatives: z
    .array(
      RelativeEntrySchema.omit({
        variant: true,
        otherParent: true,
        oneSided: true,
      }),
    )
    .min(1)
    .optional(),
});

export type Person = z.infer<typeof PersonSchema>;

export const PeopleFileSchema = z.strictObject({
  people: z.record(
    z
      .string()
      .regex(PAGE_KEY_PATTERN, "expected a key such as <pantheon>/<id>"),
    PersonSchema,
  ),
  flags: z.array(FlagSchema).min(1).optional(),
  checked: z.record(z.string(), StampSchema).optional(),
  approvals: z.record(z.string(), ApprovalSchema).optional(),
});

export type PeopleFile = z.infer<typeof PeopleFileSchema>;
