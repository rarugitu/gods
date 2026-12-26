// The data files of content/data/: languages, pantheons, domains, kinds of
// relation and the other lists (docs/CONTENT-FORMAT.md, "Data files"). Read
// and checked before any content file, because every content file is checked
// against them.

import { join } from "node:path";

import type { z } from "zod";

import { markInPlainText } from "./content-inline.ts";
import { DATA_DIR, DATA_FILES, OWN_ADDRESSES } from "./content-model.ts";
import type {
  Domain,
  Labelled,
  Language,
  Licence,
  Pantheon,
  RelationKind,
  SectionKind,
  SourceGroup,
  SourceInfo,
  SourceLabels,
} from "./content-model.ts";
import {
  DomainsFileSchema,
  ForeignLanguagesFileSchema,
  GROUP_PATTERN,
  GlossaryKindsFileSchema,
  ID_EXPECTED,
  ID_PATTERN,
  LANGUAGE_TAG_PATTERN,
  LanguagesFileSchema,
  LicencesFileSchema,
  PantheonsFileSchema,
  RelationsFileSchema,
  SectionsFileSchema,
  SourceGroupsFileSchema,
  SourceLabelsFileSchema,
  TEMPLATE_FIELDS,
} from "./content-schema.ts";
import type { LangMap, PathSegment } from "./content-schema.ts";
import { passageSpans, spansMeet } from "./content-translators.ts";
import {
  adder,
  checkShape,
  entriesOf,
  listOf,
  readYaml,
} from "./content-yaml.ts";
import type { AddProblem, Problem } from "./content-yaml.ts";

/**
 * The parts of a source by other translators: each names passages that can
 * be read, in a work the source has, and no two of them share a passage.
 */
function checkTranslators(
  add: AddProblem,
  id: string,
  labels: SourceLabels,
): void {
  const parts = labels.otherTranslators ?? [];
  const works = Object.keys(labels.works);
  if (labels.translator === undefined) {
    add(
      "rule",
      [id, "otherTranslators"],
      'parts by other translators need a "translator" for the rest of the source',
    );
  }
  parts.forEach((part, i) => {
    const path = [id, "otherTranslators", i];
    if (works.length > 0 && part.work === undefined) {
      add(
        "rule",
        path,
        `the source holds several works: name one with "work" (${listOf(works)})`,
      );
    } else if (part.work !== undefined && !works.includes(part.work)) {
      add(
        "rule",
        [...path, "work"],
        `unknown work "${part.work}" (this source has: ${listOf(works)})`,
      );
    }
    const spans = passageSpans(part.passages);
    if (spans === null) {
      add(
        "rule",
        [...path, "passages"],
        `cannot read "${part.passages}": write the passages as the addresses of the source, or their upper levels alone ("10–12", "p. 33–45")`,
      );
      return;
    }
    for (const other of parts.slice(0, i)) {
      if (other.work !== part.work) continue;
      const theirs = passageSpans(other.passages) ?? [];
      if (spans.some((span) => theirs.some((item) => spansMeet(span, item)))) {
        add(
          "rule",
          [...path, "passages"],
          `"${part.passages}" and "${other.passages}" share a passage: each passage has one translator`,
        );
      }
    }
  });
}

// ---------------------------------------------------------------------------
// The data files

export interface DataContext {
  root: string;
  dataDir: string;
  problems: Problem[];
  languageCodes: string[];
}

/** A data file must give every label in every language of the site. */
function checkLabels(
  context: DataContext,
  add: AddProblem,
  path: readonly PathSegment[],
  labels: LangMap | undefined,
): void {
  if (labels === undefined) return;
  for (const code of Object.keys(labels)) {
    if (!context.languageCodes.includes(code)) {
      add(
        "language",
        [...path, code],
        `unknown language "${code}" (${DATA_FILES.languages} has: ${listOf(context.languageCodes)})`,
      );
    }
  }
  for (const code of context.languageCodes) {
    if (labels[code] === undefined) {
      add(
        "language",
        path,
        `no text in "${code}"; a data file gives every text in every language (${listOf(context.languageCodes)})`,
      );
    }
    const mark = markInPlainText(labels[code] ?? "");
    if (mark !== null) add("inline", [...path, code], mark);
  }
}

function checkKeys(
  add: AddProblem,
  keys: readonly string[],
  pattern: RegExp,
  expected: string,
): void {
  for (const key of keys) {
    if (!pattern.test(key))
      add("id", [key], `badly formed key "${key}": expected ${expected}`);
  }
  const lower = new Map<string, string>();
  for (const key of keys) {
    const earlier = lower.get(key.toLowerCase());
    if (earlier !== undefined) {
      add("id", [key], `"${key}" and "${earlier}" differ only in letter case`);
    }
    lower.set(key.toLowerCase(), key);
  }
}

interface Data {
  languages: Language[];
  pantheons: Pantheon[];
  domains: Domain[];
  relations: RelationKind[];
  glossaryKinds: Labelled[];
  foreignLanguages: Labelled[];
  licences: Licence[];
  sectionKinds: SectionKind[];
  sourceGroups: SourceGroup[];
  sourceLabels: SourceLabels[];
}

export function loadData(
  root: string,
  contentDir: string,
  sources: readonly SourceInfo[],
  problems: Problem[],
): Data {
  const dataDir = `${contentDir}/${DATA_DIR}`;
  const data: Data = {
    languages: [],
    pantheons: [],
    domains: [],
    relations: [],
    glossaryKinds: [],
    foreignLanguages: [],
    licences: [],
    sectionKinds: [],
    sourceGroups: [],
    sourceLabels: [],
  };
  const known: string[] = Object.values(DATA_FILES);
  for (const entry of entriesOf(join(root, dataDir))) {
    if (entry.directory || !known.includes(entry.name)) {
      problems.push({
        file: `${dataDir}/${entry.name}`,
        path: "",
        code: "file",
        message: `unexpected ${entry.directory ? "folder" : "file"}; the data files are: ${known.join(", ")}`,
      });
    }
  }

  const before = problems.length;
  // Languages come first: every other file is checked against them.
  {
    const source = readYaml(
      root,
      `${dataDir}/${DATA_FILES.languages}`,
      problems,
    );
    const add = adder(source, problems);
    const parsed = checkShape(LanguagesFileSchema, source, add);
    if (parsed !== undefined) {
      const codes = Object.keys(parsed);
      checkKeys(
        add,
        codes,
        LANGUAGE_TAG_PATTERN,
        "a language code such as those of BCP 47",
      );
      data.languages = Object.entries(parsed).map(([code, entry]) => ({
        code,
        name: entry.name,
        default: entry.default === true,
      }));
      const defaults = data.languages.filter((language) => language.default);
      if (data.languages.length === 0) {
        add("rule", [], "lists no language");
      } else if (defaults.length !== 1) {
        add(
          "rule",
          [],
          `exactly one language must have "default: true", found ${defaults.length}`,
        );
      }
    }
  }
  if (data.languages.length === 0 || problems.length > before) {
    // Every label of the other data files is checked against the languages.
    return data;
  }
  const context: DataContext = {
    root,
    dataDir,
    problems,
    languageCodes: data.languages.map((language) => language.code),
  };
  const read = <S extends z.ZodType>(
    name: string,
    schema: S,
    keyPattern: RegExp,
    keyExpected: string,
  ): { parsed: z.infer<S> | undefined; add: AddProblem } => {
    const source = readYaml(root, `${dataDir}/${name}`, problems);
    const add = adder(source, problems);
    const parsed = checkShape(schema, source, add);
    if (parsed !== undefined) {
      checkKeys(
        add,
        Object.keys(parsed as Record<string, unknown>),
        keyPattern,
        keyExpected,
      );
    }
    return { parsed, add };
  };

  {
    const { parsed, add } = read(
      DATA_FILES.sections,
      SectionsFileSchema,
      ID_PATTERN,
      ID_EXPECTED,
    );
    for (const [id, entry] of Object.entries(parsed ?? {})) {
      checkLabels(context, add, [id, "title"], entry.title);
      if ((TEMPLATE_FIELDS as readonly string[]).includes(id)) {
        add(
          "id",
          [id],
          `"${id}" is the name of a fixed part of the page template and cannot be a kind of section`,
        );
      }
      data.sectionKinds.push({ id, title: entry.title });
    }
  }
  {
    const { parsed, add } = read(
      DATA_FILES.pantheons,
      PantheonsFileSchema,
      ID_PATTERN,
      ID_EXPECTED,
    );
    const orders = new Map<number, string>();
    const sectionIds = data.sectionKinds.map((kind) => kind.id);
    for (const [id, entry] of Object.entries(parsed ?? {})) {
      checkLabels(context, add, [id, "name"], entry.name);
      checkLabels(context, add, [id, "mythology"], entry.mythology);
      checkLabels(context, add, [id, "gods"], entry.gods);
      if (entry.familyNote !== undefined)
        checkLabels(context, add, [id, "familyNote"], entry.familyNote);
      const own = OWN_ADDRESSES.get(id);
      if (own !== undefined) {
        add(
          "id",
          [id],
          `"${id}" is the address of ${own} and cannot be a pantheon`,
        );
      }
      const earlier = orders.get(entry.order);
      if (earlier !== undefined) {
        add(
          "rule",
          [id, "order"],
          `order ${entry.order} is already used by "${earlier}"`,
        );
      }
      orders.set(entry.order, id);
      (entry.sections ?? []).forEach((section, i) => {
        if (!sectionIds.includes(section)) {
          add(
            "reference",
            [id, "sections", i],
            `unknown kind of section "${section}" (${DATA_FILES.sections} has: ${listOf(sectionIds)})`,
          );
        }
      });
      data.pantheons.push({
        id,
        name: entry.name,
        mythology: entry.mythology,
        gods: entry.gods,
        order: entry.order,
        accent: entry.accent,
        sections: entry.sections ?? [],
        ...(entry.familyNote === undefined
          ? {}
          : { familyNote: entry.familyNote }),
      });
    }
    data.pantheons.sort((a, b) => a.order - b.order);
    if (parsed !== undefined && data.pantheons.length === 0)
      add("rule", [], "lists no pantheon");
  }
  const labelled = (
    name: string,
    schema: typeof GlossaryKindsFileSchema,
    target: Labelled[],
  ): void => {
    const { parsed, add } = read(name, schema, ID_PATTERN, ID_EXPECTED);
    for (const [id, entry] of Object.entries(parsed ?? {})) {
      checkLabels(context, add, [id, "label"], entry.label);
      target.push({ id, label: entry.label });
    }
  };
  {
    const { parsed, add } = read(
      DATA_FILES.domains,
      DomainsFileSchema,
      ID_PATTERN,
      ID_EXPECTED,
    );
    for (const [id, entry] of Object.entries(parsed ?? {})) {
      checkLabels(context, add, [id, "label"], entry.label);
      checkLabels(context, add, [id, "means"], entry.means);
      data.domains.push({ id, label: entry.label, means: entry.means });
    }
  }
  labelled(
    DATA_FILES.glossaryKinds,
    GlossaryKindsFileSchema,
    data.glossaryKinds,
  );
  {
    const { parsed, add } = read(
      DATA_FILES.foreignLanguages,
      ForeignLanguagesFileSchema,
      LANGUAGE_TAG_PATTERN,
      "a language tag such as those of BCP 47",
    );
    for (const [id, entry] of Object.entries(parsed ?? {})) {
      checkLabels(context, add, [id, "label"], entry.label);
      data.foreignLanguages.push({ id, label: entry.label });
    }
  }
  {
    const { parsed, add } = read(
      DATA_FILES.relations,
      RelationsFileSchema,
      ID_PATTERN,
      ID_EXPECTED,
    );
    const all = parsed ?? {};
    for (const [id, entry] of Object.entries(all)) {
      checkLabels(context, add, [id, "label"], entry.label);
      const inverse = all[entry.inverse];
      if (inverse === undefined) {
        add(
          "reference",
          [id, "inverse"],
          `unknown kind of relation "${entry.inverse}" (known: ${listOf(Object.keys(all))})`,
        );
      } else if (inverse.inverse !== id) {
        add(
          "rule",
          [id, "inverse"],
          `the inverse of "${id}" is "${entry.inverse}", but the inverse of "${entry.inverse}" is "${inverse.inverse}"; the two must name each other`,
        );
      }
      const kind: RelationKind = {
        id,
        label: entry.label,
        inverse: entry.inverse,
      };
      if (entry.otherParent !== undefined) {
        kind.otherParent = entry.otherParent;
        if (all[entry.otherParent] === undefined) {
          add(
            "reference",
            [id, "otherParent"],
            `unknown kind of relation "${entry.otherParent}" (known: ${listOf(Object.keys(all))})`,
          );
        }
      }
      data.relations.push(kind);
    }
  }
  {
    const { parsed, add } = read(
      DATA_FILES.licences,
      LicencesFileSchema,
      ID_PATTERN,
      ID_EXPECTED,
    );
    for (const [id, entry] of Object.entries(parsed ?? {})) {
      checkLabels(context, add, [id, "label"], entry.label);
      const licence: Licence = { id, label: entry.label };
      if (entry.url !== undefined) licence.url = entry.url;
      data.licences.push(licence);
    }
  }
  {
    const { parsed, add } = read(
      DATA_FILES.sourceGroups,
      SourceGroupsFileSchema,
      GROUP_PATTERN,
      "a group of the sources list: one capital letter",
    );
    const groups = [...new Set(sources.map((source) => source.group))];
    for (const [id, entry] of Object.entries(parsed ?? {})) {
      checkLabels(context, add, [id, "label"], entry.label);
      if (!groups.includes(id)) {
        add(
          "reference",
          [id],
          `no source of the sources list is in group "${id}" (groups there: ${listOf(groups)})`,
        );
      }
      data.sourceGroups.push({
        id,
        label: entry.label,
        ourTranslation: entry.ourTranslation === true,
      });
    }
    if (parsed !== undefined) {
      for (const group of groups) {
        if (parsed[group] === undefined) {
          add("rule", [], `group "${group}" of the sources list has no entry`);
        }
      }
    }
  }
  {
    const { parsed, add } = read(
      DATA_FILES.sources,
      SourceLabelsFileSchema,
      ID_PATTERN,
      ID_EXPECTED,
    );
    const sourceIds = sources.map((source) => source.id);
    for (const [id, entry] of Object.entries(parsed ?? {})) {
      if (!sourceIds.includes(id)) {
        add(
          "source",
          [id],
          `unknown source id "${id}" (known: ${listOf(sourceIds)})`,
        );
      }
      checkLabels(context, add, [id, "author"], entry.author);
      checkLabels(context, add, [id, "title"], entry.title);
      const works = entry.works ?? {};
      for (const [work, item] of Object.entries(works)) {
        if (!ID_PATTERN.test(work)) {
          add(
            "id",
            [id, "works", work],
            `badly formed key "${work}": expected ${ID_EXPECTED}`,
          );
        }
        checkLabels(context, add, [id, "works", work, "title"], item.title);
      }
      if (
        entry.author === undefined &&
        entry.title === undefined &&
        Object.keys(works).length === 0
      ) {
        add(
          "rule",
          [id],
          'a source needs an "author", a "title" or "works" for its citations',
        );
      }
      const labels: SourceLabels = { id, works };
      if (entry.author !== undefined) labels.author = entry.author;
      if (entry.title !== undefined) labels.title = entry.title;
      if (entry.translator !== undefined) labels.translator = entry.translator;
      if (entry.language !== undefined) {
        labels.language = entry.language;
        if (!context.languageCodes.includes(entry.language)) {
          add(
            "language",
            [id, "language"],
            `unknown language "${entry.language}" (${DATA_FILES.languages} has: ${listOf(context.languageCodes)})`,
          );
        }
        if (entry.translator === undefined) {
          add(
            "rule",
            [id, "language"],
            'the language of a translation stands beside its "translator"',
          );
        }
      }
      if (entry.otherTranslators !== undefined) {
        labels.otherTranslators = entry.otherTranslators.map(
          ({ work, ...part }) =>
            work === undefined ? part : { ...part, work },
        );
        checkTranslators(add, id, labels);
      }
      data.sourceLabels.push(labels);
    }
  }
  return data;
}
