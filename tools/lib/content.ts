// The content loader: reads the data files and every content file under a
// project root, checks their format, resolves their references and returns
// one typed model. The format is described for people in
// docs/CONTENT-FORMAT.md.
//
// The site and every content tool read content through this module. It has
// no side effects when imported, takes the root folder as an argument and
// names no pantheon, language, domain or kind of relation: those are data.
//
// What is checked here is the FORMAT: YAML, shape, unknown keys, ids, the
// languages of every text, and that every reference leads somewhere or is a
// declared plain name. The deeper content checks (quotes against the library,
// ranks, approvals against the text) are built on the model this returns.

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import {
  checkApprovals,
  checkStamps,
  checkCitables,
  checkFileName,
  checkGlossaryEntry,
  checkGodPage,
  checkImage,
  checkPeople,
  checkPlainPage,
  checkQuiz,
  checkSourcesPage,
  checkTexts,
} from "./content-checks.ts";
import type { FileContext, Lookup } from "./content-checks.ts";
import { loadData } from "./content-data.ts";
import {
  DATA_DIR,
  DATA_FILES,
  GLOSSARY_DIR,
  GODS_DIR,
  IMAGES_DIR,
  OWN_ADDRESSES,
  PAGES_DIR,
  QUIZZES_DIR,
  YAML_EXTENSION,
  docByKey,
} from "./content-model.ts";
import type { ContentModel, LoadOptions, SourceInfo } from "./content-model.ts";
import { PEOPLE_ID, PEOPLE_KEY, PeopleFileSchema } from "./content-people.ts";
import { QuizFileSchema, findQuizStatements } from "./content-quiz.ts";
import {
  GlossaryEntrySchema,
  GodPageSchema,
  ID_EXPECTED,
  ID_PATTERN,
  ImageRecordSchema,
  PlainPageSchema,
} from "./content-schema.ts";
import type {
  ContentFile,
  LoadedGlossaryEntry,
  LoadedGodPage,
  LoadedImage,
  LoadedPlainPage,
  LoadedQuiz,
} from "./content-schema.ts";
import {
  adder,
  checkShape,
  entriesOf,
  listOf,
  readYaml,
  sha256Hex,
} from "./content-yaml.ts";
import type { Problem, YamlSource } from "./content-yaml.ts";
import { readSourcesPage } from "./sources-page.ts";
import { parseSources } from "./sources.ts";

export * from "./content-approvals.ts";
export * from "./content-fingerprint.ts";
export * from "./content-inline.ts";
export * from "./content-model.ts";
export * from "./content-people.ts";
export * from "./content-quiz.ts";
export * from "./content-schema.ts";
export * from "./content-walk.ts";
export { formatProblem } from "./content-yaml.ts";
export type { Problem, ProblemCode } from "./content-yaml.ts";

// ---------------------------------------------------------------------------
// Loading

function relativeSources(
  root: string,
  file: string,
  problems: Problem[],
): SourceInfo[] {
  let text: string;
  try {
    text = readFileSync(join(root, file), "utf8");
  } catch {
    problems.push({
      file,
      path: "",
      code: "file",
      message: "the sources list is missing or cannot be read",
    });
    return [];
  }
  try {
    return parseSources(text, file).sources.map((source) => ({
      id: source.id,
      rank: source.rank,
      group: source.group,
    }));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const match = /^(.*?):([0-9]+): (.*)$/s.exec(message);
    const problem: Problem = {
      file,
      path: "",
      code: "source",
      message: match?.[3] ?? message,
    };
    if (match?.[2] !== undefined) problem.line = Number(match[2]);
    problems.push(problem);
    return [];
  }
}

interface Pending<T> {
  doc: T;
  source: YamlSource;
  /** The id the file name gives. */
  nameId: string;
  /** For a god page: the pantheon its folder gives. */
  folder: string;
}

function yamlFilesOf(
  root: string,
  dir: string,
  problems: Problem[],
  allowOthers: boolean,
): { nameId: string; file: string }[] {
  const out: { nameId: string; file: string }[] = [];
  for (const entry of entriesOf(join(root, dir))) {
    const file = `${dir}/${entry.name}`;
    if (entry.directory) {
      problems.push({
        file,
        path: "",
        code: "file",
        message: "unexpected folder",
      });
    } else if (entry.name.endsWith(YAML_EXTENSION)) {
      const nameId = entry.name.slice(0, -YAML_EXTENSION.length);
      if (!ID_PATTERN.test(nameId)) {
        problems.push({
          file,
          path: "",
          code: "id",
          message: `badly formed file name: expected ${ID_EXPECTED}, then "${YAML_EXTENSION}"`,
        });
      } else {
        out.push({ nameId, file });
      }
    } else if (!allowOthers && entry.name !== "README.md") {
      problems.push({
        file,
        path: "",
        code: "file",
        message: `unexpected file: content files end in "${YAML_EXTENSION}"`,
      });
    }
  }
  return out;
}

/**
 * Reads and checks all content under a project root.
 *
 * Never throws for a fault in the content: every fault is a `Problem` in
 * `model.problems`. A file that fails the shape check is left out of the
 * model; a file with other problems is kept. Use the model only when
 * `problems` is empty (`assertNoProblems`).
 */
export function loadContent(options: string | LoadOptions = {}): ContentModel {
  const given: LoadOptions =
    typeof options === "string" ? { root: options } : options;
  const root = given.root ?? process.cwd();
  const contentDir = (given.contentDir ?? "content").replace(/\/+$/, "");
  const problems: Problem[] = [];

  const sources: SourceInfo[] =
    given.sources !== undefined
      ? [...given.sources]
      : relativeSources(root, given.sourcesFile ?? "docs/SOURCES.md", problems);
  const data = loadData(root, contentDir, sources, problems);

  const model: ContentModel = {
    root,
    contentDir,
    ...data,
    sourcesPage: null,
    people: null,
    defaultLanguage:
      data.languages.find((language) => language.default)?.code ?? "",
    sources,
    gods: new Map(),
    glossary: new Map(),
    images: new Map(),
    plainPages: new Map(),
    quizzes: new Map(),
    docLanguages: new Map(),
    pending: [],
    unreadable: [],
    problems,
  };
  const sourcesPageFile = `${contentDir}/${DATA_DIR}/${DATA_FILES.sourcesPage}`;
  const sourcesPageSource =
    problems.length === 0 &&
    given.sources === undefined &&
    existsSync(join(root, sourcesPageFile))
      ? readYaml(
          root,
          sourcesPageFile,
          problems,
          given.texts?.get(sourcesPageFile),
        )
      : null;
  if (sourcesPageSource !== null) {
    model.sourcesPage = readSourcesPage(
      sourcesPageSource,
      readFileSync(join(root, given.sourcesFile ?? "docs/SOURCES.md"), "utf8"),
      data,
      model.defaultLanguage,
      problems,
    );
  }
  if (problems.length > 0) {
    // Content files are checked against the data files, so faulty data would
    // bury the real fault under hundreds of false ones.
    problems.push({
      file: contentDir,
      path: "",
      code: "rule",
      message:
        "the content files were not checked: correct the problems above first",
    });
    return model;
  }

  const lookup: Lookup = {
    languageCodes: data.languages.map((language) => language.code),
    tags: [
      ...data.foreignLanguages.map((language) => language.id),
      ...data.languages.map((language) => language.code),
    ],
    pantheonIds: data.pantheons.map((pantheon) => pantheon.id),
    domainIds: data.domains.map((domain) => domain.id),
    relationIds: data.relations.map((relation) => relation.id),
    glossaryKindIds: data.glossaryKinds.map((kind) => kind.id),
    licenceIds: data.licences.map((licence) => licence.id),
    sectionIds: data.sectionKinds.map((kind) => kind.id),
    sources: new Map(sources.map((source) => [source.id, source])),
    sourceLabels: new Map(
      data.sourceLabels.map((labels) => [labels.id, labels]),
    ),
    volumes: given.volumes === undefined ? null : new Set(given.volumes),
    pantheons: new Map(
      data.pantheons.map((pantheon) => [pantheon.id, pantheon]),
    ),
  };

  for (const entry of entriesOf(join(root, contentDir))) {
    const expected = [
      DATA_DIR,
      GODS_DIR,
      GLOSSARY_DIR,
      IMAGES_DIR,
      PAGES_DIR,
      QUIZZES_DIR,
    ];
    if (
      entry.directory
        ? !expected.includes(entry.name)
        : entry.name !== "README.md"
    ) {
      problems.push({
        file: `${contentDir}/${entry.name}`,
        path: "",
        code: "file",
        message: `unexpected ${entry.directory ? "folder" : "file"}; the content folders are: ${expected.join(", ")}`,
      });
    }
  }

  // 1. Read every file and check its shape.
  const images: Pending<LoadedImage>[] = [];
  const imagesDir = `${contentDir}/${IMAGES_DIR}`;
  const imageFilesUsed = new Set<string>();
  for (const { nameId, file } of yamlFilesOf(root, imagesDir, problems, true)) {
    const source = readYaml(root, file, problems, given.texts?.get(file));
    const parsed = checkShape(
      ImageRecordSchema,
      source,
      adder(source, problems),
    );
    if (parsed === undefined) {
      model.unreadable.push(`image:${nameId}`);
      continue;
    }
    const imagePath = join(root, imagesDir, parsed.file);
    const fileSha256 = existsSync(imagePath)
      ? sha256Hex(readFileSync(imagePath))
      : null;
    imageFilesUsed.add(parsed.file);
    const doc: LoadedImage = {
      ...parsed,
      fileType: "image",
      defaultLanguage: model.defaultLanguage,
      key: `image:${nameId}`,
      sourceFile: file,
      fileSha256,
    };
    images.push({ doc, source, nameId, folder: "" });
    model.images.set(nameId, doc);
  }
  for (const entry of entriesOf(join(root, imagesDir))) {
    if (entry.directory || entry.name.endsWith(YAML_EXTENSION)) continue;
    if (!imageFilesUsed.has(entry.name)) {
      problems.push({
        file: `${imagesDir}/${entry.name}`,
        path: "",
        code: "file",
        message:
          "no image record names this file: every image has a record next to it",
      });
    }
  }

  const glossary: Pending<LoadedGlossaryEntry>[] = [];
  for (const { nameId, file } of yamlFilesOf(
    root,
    `${contentDir}/${GLOSSARY_DIR}`,
    problems,
    false,
  )) {
    const source = readYaml(root, file, problems, given.texts?.get(file));
    const parsed = checkShape(
      GlossaryEntrySchema,
      source,
      adder(source, problems),
    );
    if (parsed === undefined) {
      model.unreadable.push(`glossary:${nameId}`);
      continue;
    }
    const doc: LoadedGlossaryEntry = {
      ...parsed,
      fileType: "glossary",
      defaultLanguage: model.defaultLanguage,
      key: `glossary:${nameId}`,
      sourceFile: file,
    };
    glossary.push({ doc, source, nameId, folder: "" });
    model.glossary.set(nameId, doc);
  }

  const gods: Pending<LoadedGodPage>[] = [];
  const godsDir = `${contentDir}/${GODS_DIR}`;
  for (const entry of entriesOf(join(root, godsDir))) {
    const folder = `${godsDir}/${entry.name}`;
    if (!entry.directory) {
      if (entry.name !== "README.md") {
        problems.push({
          file: folder,
          path: "",
          code: "file",
          message: `unexpected file: god and group pages are in one folder per pantheon (${listOf(lookup.pantheonIds)})`,
        });
      }
      continue;
    }
    if (!lookup.pantheonIds.includes(entry.name)) {
      problems.push({
        file: folder,
        path: "",
        code: "reference",
        message: `unknown pantheon "${entry.name}" (${DATA_FILES.pantheons} has: ${listOf(lookup.pantheonIds)})`,
      });
      continue;
    }
    for (const { nameId, file } of yamlFilesOf(root, folder, problems, false)) {
      const source = readYaml(root, file, problems, given.texts?.get(file));
      const parsed = checkShape(GodPageSchema, source, adder(source, problems));
      const key = `${entry.name}/${nameId}`;
      if (parsed === undefined) {
        model.unreadable.push(key);
        continue;
      }
      const doc: LoadedGodPage = {
        ...parsed,
        fileType: "god-page",
        defaultLanguage: model.defaultLanguage,
        key,
        sourceFile: file,
      };
      gods.push({ doc, source, nameId, folder: entry.name });
      model.gods.set(key, doc);
    }
  }

  const plainPages: Pending<LoadedPlainPage>[] = [];
  for (const { nameId, file } of yamlFilesOf(
    root,
    `${contentDir}/${PAGES_DIR}`,
    problems,
    false,
  )) {
    const source = readYaml(root, file, problems, given.texts?.get(file));
    const parsed = checkShape(PlainPageSchema, source, adder(source, problems));
    if (parsed === undefined) {
      model.unreadable.push(`page:${nameId}`);
      continue;
    }
    const doc: LoadedPlainPage = {
      ...parsed,
      fileType: "plain-page",
      defaultLanguage: model.defaultLanguage,
      key: `page:${nameId}`,
      sourceFile: file,
    };
    plainPages.push({ doc, source, nameId, folder: "" });
    model.plainPages.set(nameId, doc);
  }

  const peopleFile = `${contentDir}/${DATA_DIR}/${DATA_FILES.people}`;
  const peopleSource = existsSync(join(root, peopleFile))
    ? readYaml(root, peopleFile, problems, given.texts?.get(peopleFile))
    : null;
  if (peopleSource !== null) {
    const parsed = checkShape(
      PeopleFileSchema,
      peopleSource,
      adder(peopleSource, problems),
    );
    if (parsed === undefined) model.unreadable.push(PEOPLE_KEY);
    else {
      model.people = {
        ...parsed,
        fileType: "people",
        id: PEOPLE_ID,
        defaultLanguage: model.defaultLanguage,
        key: PEOPLE_KEY,
        sourceFile: peopleFile,
      };
    }
  }

  // The quizzes come last: their questions rest on statements of the files
  // above, which are put next to them here.
  const quizzes: Pending<LoadedQuiz>[] = [];
  for (const { nameId, file } of yamlFilesOf(
    root,
    `${contentDir}/${QUIZZES_DIR}`,
    problems,
    false,
  )) {
    const source = readYaml(root, file, problems, given.texts?.get(file));
    const parsed = checkShape(QuizFileSchema, source, adder(source, problems));
    if (parsed === undefined) {
      model.unreadable.push(`quiz:${nameId}`);
      continue;
    }
    const doc: LoadedQuiz = {
      ...parsed,
      fileType: "quiz",
      defaultLanguage: model.defaultLanguage,
      key: `quiz:${nameId}`,
      sourceFile: file,
      statements: findQuizStatements(
        parsed,
        (key) => docByKey(model, key),
        model.relations,
      ),
    };
    quizzes.push({ doc, source, nameId, folder: "" });
    model.quizzes.set(nameId, doc);
  }

  // 2. Check every file against the data files and the other files.
  const run = <T extends ContentFile>(
    pending: Pending<T>,
    homePantheon: string | null,
    citationsNeeded: boolean,
    own: (context: FileContext) => void,
  ): void => {
    const context: FileContext = {
      model,
      lookup,
      doc: pending.doc,
      source: pending.source,
      add: adder(pending.source, problems),
      homePantheon,
    };
    checkFileName(context, pending.nameId);
    const complete = checkTexts(context);
    model.docLanguages.set(pending.doc.key, complete);
    checkCitables(context, citationsNeeded);
    own(context);
    checkStamps(context, complete);
    checkApprovals(context, complete);
  };
  for (const pending of images) {
    run(pending, null, true, (context) => {
      checkImage(context, pending.doc);
    });
  }
  for (const pending of glossary) {
    run(pending, null, true, (context) => {
      checkGlossaryEntry(context, pending.doc);
    });
  }
  for (const pending of gods) {
    run(pending, pending.folder, true, (context) => {
      checkGodPage(context, pending.doc, pending.folder);
    });
  }
  for (const pending of plainPages) {
    const page = pending.doc;
    run(
      pending,
      page.pantheon ?? null,
      page.subject === "mythology",
      (context) => {
        checkPlainPage(context, page);
      },
    );
  }

  if (peopleSource !== null && model.people !== null) {
    const people = model.people;
    run(
      { doc: people, source: peopleSource, nameId: PEOPLE_ID, folder: "" },
      null,
      true,
      (context) => {
        checkPeople(context, people);
      },
    );
  }

  for (const pending of quizzes) {
    // A reference in an explanation names its pantheon, as in the glossary.
    run(pending, null, true, (context) => {
      checkQuiz(context, pending.doc);
    });
  }

  if (sourcesPageSource !== null && model.sourcesPage !== null) {
    // Its texts were checked when it was read: it has them in every language.
    const page = model.sourcesPage;
    const context: FileContext = {
      model,
      lookup,
      doc: page,
      source: sourcesPageSource,
      add: adder(sourcesPageSource, problems),
      homePantheon: null,
    };
    model.docLanguages.set(page.key, lookup.languageCodes);
    checkSourcesPage(context, page);
    checkStamps(context, lookup.languageCodes);
    checkApprovals(context, lookup.languageCodes);
  }

  // 3. Places that only one plain page can take, and addresses that clash.
  const taken = new Map<string, string>();
  for (const pending of plainPages) {
    const page = pending.doc;
    const add = adder(pending.source, problems);
    const place =
      page.place === "pantheon"
        ? `pantheon:${page.pantheon ?? ""}`
        : page.place === "page"
          ? `page:${page.id}`
          : page.place;
    const earlier = taken.get(place);
    if (earlier !== undefined) {
      add(
        "rule",
        ["place"],
        `${earlier} already takes this place; one page per place`,
      );
    }
    taken.set(place, page.sourceFile);
    if (
      page.place === "page" &&
      (lookup.pantheonIds.includes(page.id) || OWN_ADDRESSES.has(page.id))
    ) {
      add(
        "id",
        ["id"],
        `a page with the id "${page.id}" would have the address of ${OWN_ADDRESSES.get(page.id) ?? "a pantheon"}; choose another id`,
      );
    }
  }
  model.pending.sort(
    (a, b) =>
      (a.file < b.file ? -1 : a.file > b.file ? 1 : 0) ||
      (a.line ?? 0) - (b.line ?? 0) ||
      (a.path < b.path ? -1 : a.path > b.path ? 1 : 0),
  );
  return model;
}
