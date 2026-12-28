// The format checks of one content file against the data files and the other
// content files: languages of every text, inline marks, ids, citations,
// references, and the rules of each kind of file (docs/CONTENT-FORMAT.md).
// The shape of the file was checked before (content-yaml.ts).

import {
  formatTarget,
  markInPlainText,
  parseInline,
  parseTarget,
} from "./content-inline.ts";
import type { RefTarget } from "./content-inline.ts";
import {
  DATA_FILES,
  GLOSSARY_SEGMENT,
  IMAGES_DIR,
  RESERVED_IDS,
  SOURCES_SEGMENT,
  YAML_EXTENSION,
  docByKey,
  personOf,
  templateFieldFilled,
  templateFieldNames,
} from "./content-model.ts";
import type {
  ContentModel,
  Pantheon,
  PendingRef,
  SourceInfo,
  SourceLabels,
} from "./content-model.ts";
import { otherParentValues } from "./content-schema.ts";
import type {
  Approval,
  Check,
  Citation,
  ContentFile,
  Flag,
  GlossaryApproval,
  LoadedGlossaryEntry,
  LoadedGodPage,
  LoadedImage,
  LoadedPeople,
  LoadedPlainPage,
  LoadedQuiz,
  PathSegment,
  RelativeEntry,
} from "./content-schema.ts";
import {
  QUIZ_OPTIONS,
  carriesQuizStatements,
  quizStatementsOf,
  statementAddress,
} from "./content-quiz.ts";
import type { Question } from "./content-quiz.ts";
import type { SourcesPage } from "./sources-page.ts";
import { translatorsOf } from "./content-translators.ts";
import {
  citables,
  citeLists,
  localise,
  pathText,
  textSites,
} from "./content-walk.ts";
import { isRealDate, listOf } from "./content-yaml.ts";
import type { AddProblem, YamlSource } from "./content-yaml.ts";

// ---------------------------------------------------------------------------
// The checks of one content file

export interface Lookup {
  languageCodes: string[];
  /** Tags a name or foreign words may carry: the foreign languages and the languages of the site. */
  tags: string[];
  pantheonIds: string[];
  domainIds: string[];
  relationIds: string[];
  glossaryKindIds: string[];
  licenceIds: string[];
  sectionIds: string[];
  sources: Map<string, SourceInfo>;
  sourceLabels: Map<string, SourceLabels>;
  volumes: Set<string> | null;
  pantheons: Map<string, Pantheon>;
}

export interface FileContext {
  model: ContentModel;
  lookup: Lookup;
  doc: ContentFile;
  source: YamlSource;
  add: AddProblem;
  /** The pantheon a short reference `[[id|words]]` belongs to; null when the file has none. */
  homePantheon: string | null;
}

function checkTarget(
  context: FileContext,
  path: readonly PathSegment[],
  target: RefTarget,
  words: string,
): void {
  const { model, lookup, add, source } = context;
  let key: string;
  let exists: boolean;
  switch (target.kind) {
    case "external":
      return;
    case "page": {
      const pantheon = target.pantheon ?? context.homePantheon;
      if (pantheon === null) {
        add(
          "reference",
          path,
          `the reference "${target.id}" names no pantheon, and this file belongs to none: write <pantheon>/${target.id}`,
        );
        return;
      }
      if (!lookup.pantheonIds.includes(pantheon)) {
        add(
          "reference",
          path,
          `unknown pantheon "${pantheon}" in the reference "${formatTarget(target)}" (known: ${listOf(lookup.pantheonIds)})`,
        );
        return;
      }
      key = `${pantheon}/${target.id}`;
      // A person of the list has no page either, but is no mistyped id.
      exists = model.gods.has(key) || personOf(model, key) !== undefined;
      break;
    }
    case "glossary":
      key = `glossary:${target.id}`;
      exists = model.glossary.has(target.id);
      break;
    case "plain":
      key = `page:${target.id}`;
      // A page the site makes itself is no file, and never pending.
      exists =
        model.plainPages.has(target.id) ||
        (target.id === SOURCES_SEGMENT && model.sourcesPage !== null) ||
        (target.id === GLOSSARY_SEGMENT && model.glossary.size > 0);
      break;
  }
  if (!exists && !model.unreadable.includes(key)) {
    const pending: PendingRef = {
      file: source.file,
      path: pathText(path),
      target: key,
      text: words,
    };
    const position = source.locate(path);
    if (position !== undefined) pending.line = position.line;
    model.pending.push(pending);
  }
}

/**
 * The reference of something a page names (a relative, a symbol): it leads
 * to a file of a kind that fits, and where that file exists its main name is
 * the name the page prints, in every language of both.
 */
function checkNamedRef(
  context: FileContext,
  pantheon: string,
  path: readonly PathSegment[],
  name: Readonly<Record<string, string>>,
  ref: string,
  rule: {
    what: string;
    kinds: readonly RefTarget["kind"][];
    expected: string;
  },
): void {
  const { model, add } = context;
  const target = parseTarget(ref);
  if (typeof target === "string") {
    add("reference", [...path, "ref"], target);
    return;
  }
  if (!rule.kinds.includes(target.kind)) {
    add(
      "reference",
      [...path, "ref"],
      `a ${rule.what} is ${rule.expected}, not "${ref}"`,
    );
    return;
  }
  checkTarget(
    context,
    [...path, "ref"],
    target,
    Object.values(name).join(" / "),
  );
  const key = `${target.kind === "page" ? (target.pantheon ?? pantheon) : pantheon}/${target.kind === "external" ? "" : target.id}`;
  const named =
    target.kind === "page"
      ? (model.gods.get(key)?.name ?? personOf(model, key)?.name)
      : target.kind === "glossary"
        ? model.glossary.get(target.id)?.term
        : undefined;
  if (named === undefined) return;
  for (const [code, ours] of Object.entries(name)) {
    const theirs = named[code];
    if (theirs !== undefined && theirs !== ours) {
      add(
        "reference",
        [...path, "name", code],
        `the ${rule.what} is named "${ours}", but "${ref}" has the name "${theirs}" in "${code}"; the two must agree`,
      );
    }
  }
}

function checkTag(
  context: FileContext,
  path: readonly PathSegment[],
  tag: string,
): void {
  if (!context.lookup.tags.includes(tag)) {
    context.add(
      "language",
      path,
      `unknown language tag "${tag}" (known: ${listOf(context.lookup.tags)}; new tags are added in ${DATA_FILES.foreignLanguages})`,
    );
  }
}

function checkSentence(
  context: FileContext,
  path: readonly PathSegment[],
  text: string,
): void {
  const parsed = parseInline(text);
  for (const issue of parsed.issues) {
    context.add(
      "inline",
      path,
      `${issue.message} (at character ${issue.offset + 1})`,
    );
  }
  for (const node of parsed.nodes) {
    if (node.type === "ref") checkTarget(context, path, node.target, node.text);
    else if (node.type === "foreign") checkTag(context, path, node.lang);
  }
}

/**
 * Checks the languages of every text of a file and returns the languages in
 * which the file is complete. A file holds every text of a language or none
 * of them, so that a page is never half translated.
 */
export function checkTexts(context: FileContext): string[] {
  const { lookup, add, doc } = context;
  const sites = textSites(doc);
  const first = new Map<string, PathSegment[]>();
  for (const site of sites) {
    if (typeof site.value === "string") {
      const mark = markInPlainText(site.value);
      if (mark !== null) add("inline", site.path, mark);
      continue;
    }
    for (const [code, text] of Object.entries(site.value)) {
      const path = [...site.path, code];
      if (!lookup.languageCodes.includes(code)) {
        add(
          "language",
          path,
          `unknown language "${code}" (${DATA_FILES.languages} has: ${listOf(lookup.languageCodes)})`,
        );
        continue;
      }
      if (!first.has(code)) first.set(code, path);
      if (site.rich) {
        checkSentence(context, path, text);
      } else {
        const mark = markInPlainText(text);
        if (mark !== null) add("inline", path, mark);
      }
    }
  }
  const complete: string[] = [];
  for (const code of lookup.languageCodes) {
    const firstPath = first.get(code);
    if (firstPath === undefined) continue;
    let missing = 0;
    for (const site of sites) {
      if (typeof site.value === "string" || site.value[code] !== undefined)
        continue;
      missing++;
      add(
        "language",
        site.path,
        `no text in "${code}", though the file has "${code}" texts (the first is ${pathText(firstPath)}); a file holds every text of a language, or none`,
      );
    }
    if (missing === 0) complete.push(code);
  }
  if (first.size === 0)
    add("language", [], "the file has no text in any language of the site");
  return complete;
}

function checkCitation(
  context: FileContext,
  path: readonly PathSegment[],
  cite: Citation,
): void {
  const { lookup, add } = context;
  if (!lookup.sources.has(cite.source)) {
    add(
      "source",
      [...path, "source"],
      `unknown source id "${cite.source}" (known: ${listOf(lookup.sources.keys())})`,
    );
  } else {
    const labels = lookup.sourceLabels.get(cite.source);
    if (labels === undefined) {
      add(
        "source",
        [...path, "source"],
        `source "${cite.source}" has no entry in ${DATA_FILES.sources}, which says how its citations are printed`,
      );
    } else if (
      cite.work !== undefined &&
      !Object.hasOwn(labels.works, cite.work)
    ) {
      add(
        "source",
        [...path, "work"],
        `unknown work "${cite.work}" of source "${cite.source}" (${DATA_FILES.sources} has: ${listOf(Object.keys(labels.works))})`,
      );
    } else if (
      cite.work === undefined &&
      labels.title === undefined &&
      Object.keys(labels.works).length > 0
    ) {
      add(
        "source",
        path,
        `source "${cite.source}" holds several works: name one with "work" (${listOf(Object.keys(labels.works))})`,
      );
    }
  }
  const translated = lookup.sourceLabels.get(cite.source);
  const passage = localise(cite.passage, context.model.defaultLanguage);
  if (
    translated !== undefined &&
    passage !== undefined &&
    translatorsOf(translated, cite.work, passage) === null
  ) {
    add(
      "citation",
      [...path, "passage"],
      `cannot tell from "${passage}" who translated it: "${cite.source}" has several translators (${DATA_FILES.sources}), so the passage is written as an address of the source`,
    );
  }
  if (lookup.volumes !== null && !lookup.volumes.has(cite.volume)) {
    add(
      "citation",
      [...path, "volume"],
      `unknown volume "${cite.volume}" (the source library has: ${listOf(lookup.volumes)})`,
    );
  }
  cite.pages.forEach((page, i) => {
    const previous = cite.pages[i - 1];
    if (previous !== undefined && page <= previous) {
      add(
        "citation",
        [...path, "pages", i],
        `scan page ${page} follows ${previous}: pages are listed once each, in rising order`,
      );
    }
  });
  (cite.quotes ?? []).forEach((quote, i) => {
    const quotePath = [...path, "quotes", i];
    if (quote.page !== undefined && !cite.pages.includes(quote.page)) {
      add(
        "citation",
        [...quotePath, "page"],
        `scan page ${quote.page} is not among the pages of the citation (${cite.pages.join(", ")})`,
      );
    }
    for (const [code, shown] of Object.entries(quote.shown ?? {})) {
      if (!lookup.languageCodes.includes(code)) {
        add(
          "language",
          [...quotePath, "shown", code],
          `unknown language "${code}" (${DATA_FILES.languages} has: ${listOf(lookup.languageCodes)})`,
        );
      }
      if (shown.ours === true && shown.text === undefined) {
        add(
          "citation",
          [...quotePath, "shown", code],
          'a quote in our own translation ("ours: true") needs its "text"',
        );
      }
    }
  });
}

function checkVerdict(
  context: FileContext,
  path: readonly PathSegment[],
  check: Check | undefined,
): void {
  if (check === undefined) return;
  if (!isRealDate(check.date)) {
    context.add(
      "shape",
      [...path, "date"],
      `"${check.date}" is not a date of the calendar`,
    );
  }
  if (check.verdict !== "supported" && check.note === undefined) {
    context.add(
      "rule",
      path,
      `the verdict "${check.verdict}" needs a "note" that says what is not supported`,
    );
  }
}

function checkFlags(
  context: FileContext,
  path: readonly PathSegment[],
  flags: Flag[] | undefined,
): void {
  (flags ?? []).forEach((flag, i) => {
    if (!isRealDate(flag.date)) {
      context.add(
        "shape",
        [...path, i, "date"],
        `"${flag.date}" is not a date of the calendar`,
      );
    }
    if (
      flag.lang !== undefined &&
      !context.lookup.languageCodes.includes(flag.lang)
    ) {
      context.add(
        "language",
        [...path, i, "lang"],
        `unknown language "${flag.lang}" (${DATA_FILES.languages} has: ${listOf(context.lookup.languageCodes)})`,
      );
    }
  });
}

/** Citations, verdicts and flags of everything in the file that carries them; the ids of the file. */
export function checkCitables(
  context: FileContext,
  citationsNeeded: boolean,
): void {
  const { add, doc } = context;
  const ids = new Map<string, string>();
  const claimId = (id: string, path: readonly PathSegment[]): void => {
    const earlier = ids.get(id);
    if (earlier !== undefined) {
      add(
        "id",
        [...path, "id"],
        `the id "${id}" is already used at ${earlier}; ids are unique in a file`,
      );
    } else {
      ids.set(id, pathText(path));
    }
  };
  if (doc.fileType === "god-page") {
    (doc.myths ?? []).forEach((myth, i) => {
      claimId(myth.id, ["myths", i]);
    });
    (doc.variants ?? []).forEach((variant, i) => {
      claimId(variant.id, ["variants", i]);
    });
  }
  for (const citable of citables(doc)) {
    const item = citable.item;
    if (citable.kind !== "name" && citable.kind !== "domain") {
      claimId(citable.item.id, citable.path);
    }
    if (citable.kind === "name") {
      checkTag(context, [...citable.path, "lang"], citable.item.lang);
      const mark = markInPlainText(citable.item.text);
      if (mark !== null) add("inline", [...citable.path, "text"], mark);
    } else {
      checkVerdict(context, [...citable.path, "check"], citable.item.check);
      checkFlags(context, [...citable.path, "flags"], citable.item.flags);
    }
    if (citable.kind === "claim") {
      const claim = citable.item;
      if (claim.cites !== undefined && claim.exempt !== undefined) {
        add(
          "rule",
          citable.path,
          'the claim has both "cites" and "exempt"; a sentence about mythology is cited, any other is exempt',
        );
      } else if (
        citationsNeeded &&
        claim.cites === undefined &&
        claim.exempt === undefined
      ) {
        add(
          "rule",
          citable.path,
          'the claim has no citation: give "cites" with at least one citation, or "exempt" with the reason the sentence says nothing about mythology',
        );
      }
    }
    (item.cites ?? []).forEach((cite, i) => {
      checkCitation(context, [...citable.path, "cites", i], cite);
    });
  }
  for (const list of citeLists(doc)) {
    if (list.owner !== null) continue;
    list.cites.forEach((cite, i) => {
      checkCitation(context, [...list.path, i], cite);
    });
  }
}

/** The stamps of the checkers: known language, real date, whole text, `of` where it belongs. */
export function checkStamps(
  context: FileContext,
  complete: readonly string[],
): void {
  const { add, doc, lookup, model } = context;
  for (const [code, stamp] of Object.entries(doc.checked ?? {})) {
    const path = ["checked", code];
    if (!lookup.languageCodes.includes(code)) {
      add(
        "language",
        path,
        `unknown language "${code}" (${DATA_FILES.languages} has: ${listOf(lookup.languageCodes)})`,
      );
      continue;
    }
    if (!isRealDate(stamp.date)) {
      add(
        "shape",
        [...path, "date"],
        `"${stamp.date}" is not a date of the calendar`,
      );
    }
    if (!complete.includes(code)) {
      add(
        "approval",
        path,
        `checked in "${code}", but the file does not hold every text in "${code}"`,
      );
    }
    if (code === model.defaultLanguage && stamp.of !== undefined) {
      add(
        "shape",
        [...path, "of"],
        `"of" belongs to a translation: it names the "${code}" text a translation was compared with`,
      );
    }
    if (code !== model.defaultLanguage && stamp.of === undefined) {
      add(
        "shape",
        path,
        `missing "of": the fingerprint of the "${model.defaultLanguage}" text the translation was compared with, as tools/content/stamp.ts writes it`,
      );
    }
  }
}

export function checkApprovals(
  context: FileContext,
  complete: readonly string[],
): void {
  const { add, doc, lookup, model } = context;
  const approvals: Record<string, Approval | GlossaryApproval> =
    doc.approvals ?? {};
  for (const [code, approval] of Object.entries(approvals)) {
    const path = ["approvals", code];
    if (!lookup.languageCodes.includes(code)) {
      add(
        "language",
        path,
        `unknown language "${code}" (${DATA_FILES.languages} has: ${listOf(lookup.languageCodes)})`,
      );
      continue;
    }
    if (!isRealDate(approval.date)) {
      add(
        "shape",
        [...path, "date"],
        `"${approval.date}" is not a date of the calendar`,
      );
    }
    if (!complete.includes(code)) {
      add(
        "approval",
        path,
        `approved in "${code}", but the file does not hold every text in "${code}"`,
      );
    }
    if (
      "with" in approval &&
      !model.gods.has(approval.with) &&
      !model.unreadable.includes(approval.with)
    ) {
      add(
        "reference",
        [...path, "with"],
        `no page "${approval.with}": an entry is approved with the page that first needs it`,
      );
    }
  }
}

export function checkFileName(context: FileContext, expectedId: string): void {
  if (context.doc.id !== expectedId) {
    context.add(
      "id",
      ["id"],
      `the id is "${context.doc.id}", but the file is named "${expectedId}${YAML_EXTENSION}"; the two must agree`,
    );
  }
}

export function checkGodPage(
  context: FileContext,
  page: LoadedGodPage,
  pantheonOfPath: string,
): void {
  const { add, lookup, model } = context;
  if (page.pantheon !== pantheonOfPath) {
    add(
      "id",
      ["pantheon"],
      `the pantheon is "${page.pantheon}", but the file is in the folder "${pantheonOfPath}"; the two must agree`,
    );
  }
  const domainsSeen = new Set<string>();
  (page.domains ?? []).forEach((entry, i) => {
    if (!lookup.domainIds.includes(entry.domain)) {
      add(
        "reference",
        ["domains", i, "domain"],
        `unknown domain "${entry.domain}" (${DATA_FILES.domains} has: ${listOf(lookup.domainIds)})`,
      );
    }
    if (domainsSeen.has(entry.domain)) {
      add(
        "id",
        ["domains", i, "domain"],
        `the domain "${entry.domain}" is listed twice`,
      );
    }
    domainsSeen.add(entry.domain);
  });
  const variantIds = (page.variants ?? []).map((variant) => variant.id);
  (page.relatives ?? []).forEach((relative, i) => {
    const path = ["relatives", i];
    if (!lookup.relationIds.includes(relative.kind)) {
      add(
        "reference",
        [...path, "kind"],
        `unknown kind of relation "${relative.kind}" (${DATA_FILES.relations} has: ${listOf(lookup.relationIds)})`,
      );
    }
    if (
      relative.variant !== undefined &&
      !variantIds.includes(relative.variant)
    ) {
      add(
        "reference",
        [...path, "variant"],
        `no variant "${relative.variant}" in this file (variants: ${listOf(variantIds)})`,
      );
    }
    checkOtherParent(context, page, relative, path);
    if (relative.ref === undefined) return;
    checkNamedRef(context, page.pantheon, path, relative.name, relative.ref, {
      what: "relative",
      kinds: ["page", "glossary"],
      expected: `a god or group page ("<pantheon>/<id>" or "<id>") or a glossary entry ("glossary:<id>")`,
    });
  });
  (page.symbols ?? []).forEach((symbol, i) => {
    if (symbol.ref === undefined) return;
    checkNamedRef(
      context,
      page.pantheon,
      ["symbols", i],
      symbol.name,
      symbol.ref,
      {
        what: "symbol",
        kinds: ["glossary"],
        expected: `a glossary entry ("glossary:<id>")`,
      },
    );
  });
  const targets = new Set<string>();
  // A relative that belongs to a variant is part of that other version.
  const ofVariant = new Map<string, string>();
  for (const citable of citables(page)) {
    if (citable.kind === "name" || citable.kind === "domain") continue;
    if (citable.where.startsWith("variant:")) continue;
    if (citable.kind === "relative" && citable.item.variant !== undefined) {
      ofVariant.set(citable.item.id, citable.item.variant);
      continue;
    }
    targets.add(citable.item.id);
  }
  for (const myth of page.myths ?? []) targets.add(myth.id);
  (page.variants ?? []).forEach((variant, i) => {
    const other = ofVariant.get(variant.of);
    if (other !== undefined) {
      add(
        "reference",
        ["variants", i, "of"],
        `"${variant.of}" is a relative of the variant "${other}", not of the main version: "of" names what the main version says`,
      );
    } else if (!targets.has(variant.of)) {
      add(
        "reference",
        ["variants", i, "of"],
        `"${variant.of}" is not the id of a claim, myth, symbol or relative of the main version in this file`,
      );
    }
  });
  const sectionsSeen = new Set<string>();
  (page.sections ?? []).forEach((section, i) => {
    if (!lookup.sectionIds.includes(section.kind)) {
      add(
        "reference",
        ["sections", i, "kind"],
        `unknown kind of section "${section.kind}" (${DATA_FILES.sections} has: ${listOf(lookup.sectionIds)})`,
      );
    }
    if (sectionsSeen.has(section.kind)) {
      add(
        "id",
        ["sections", i, "kind"],
        `the section "${section.kind}" appears twice`,
      );
    }
    sectionsSeen.add(section.kind);
  });
  const template = templateFieldNames(model, page);
  (page.notKnown ?? []).forEach((field, i) => {
    if (!template.includes(field)) {
      add(
        "reference",
        ["notKnown", i],
        `"${field}" is not a part of the page template (parts: ${listOf(template)})`,
      );
    } else if (templateFieldFilled(page, field)) {
      add(
        "rule",
        ["notKnown", i],
        `"${field}" is marked as not known from the sources, but the file fills it; it is one or the other`,
      );
    }
    if ((page.notKnown ?? []).indexOf(field) !== i) {
      add("id", ["notKnown", i], `"${field}" is listed twice`);
    }
  });
  if (
    page.image !== undefined &&
    !model.images.has(page.image) &&
    !model.unreadable.includes(`image:${page.image}`)
  ) {
    add(
      "reference",
      ["image"],
      `no image record "${page.image}" (${IMAGES_DIR}/ has: ${listOf(model.images.keys())})`,
    );
  }
  checkFlags(context, ["flags"], page.flags);
}

/** `otherParent` stands where the data allows it, and names a relative of the kind the data asks for. */
function checkOtherParent(
  context: FileContext,
  page: LoadedGodPage,
  relative: RelativeEntry,
  path: readonly PathSegment[],
): void {
  const { add, model } = context;
  const other = relative.otherParent;
  if ((otherParentValues as readonly string[]).includes(relative.id)) {
    add(
      "id",
      [...path, "id"],
      `"${relative.id}" is a value of "otherParent" and cannot be the id of a relative`,
    );
  }
  if (other === undefined) return;
  const wanted = model.relations.find(
    (kind) => kind.id === relative.kind,
  )?.otherParent;
  const at = [...path, "otherParent"];
  if (wanted === undefined) {
    add(
      "rule",
      at,
      `a relative of the kind "${relative.kind}" takes no "otherParent": it belongs to ${listOf(model.relations.filter((kind) => kind.otherParent !== undefined).map((kind) => kind.id))}`,
    );
    return;
  }
  if ((otherParentValues as readonly string[]).includes(other)) return;
  const named = (page.relatives ?? []).find((item) => item.id === other);
  if (named?.kind !== wanted) {
    add(
      "reference",
      at,
      `"${other}" is not a relative of the kind "${wanted}" in this file; expected its id, or ${otherParentValues.join(" or ")}`,
    );
  } else if (
    named.variant !== undefined &&
    named.variant !== relative.variant
  ) {
    add(
      "reference",
      at,
      `"${other}" belongs to the variant "${named.variant}", and "${relative.id}" does not`,
    );
  }
}

/** The people without a page: each key is free, and each relation leads to someone. */
export function checkPeople(context: FileContext, file: LoadedPeople): void {
  const { add, lookup, model } = context;
  for (const [key, person] of Object.entries(file.people)) {
    const pantheon = key.split("/")[0] ?? "";
    if (!lookup.pantheonIds.includes(pantheon)) {
      add(
        "reference",
        ["people", key],
        `unknown pantheon "${pantheon}" (known: ${listOf(lookup.pantheonIds)})`,
      );
    }
    if (model.gods.has(key)) {
      add(
        "rule",
        ["people", key],
        `"${key}" has a page: take the entry out of this list`,
      );
    }
    (person.relatives ?? []).forEach((relative, i) => {
      const path = ["people", key, "relatives", i];
      if (!lookup.relationIds.includes(relative.kind)) {
        add(
          "reference",
          [...path, "kind"],
          `unknown kind of relation "${relative.kind}" (${DATA_FILES.relations} has: ${listOf(lookup.relationIds)})`,
        );
      }
      if (relative.ref === undefined) {
        add("reference", path, 'a relation of this list needs a "ref"');
        return;
      }
      checkNamedRef(context, pantheon, path, relative.name, relative.ref, {
        what: "relative",
        kinds: ["page", "glossary"],
        expected: `a page or a person of this list ("<pantheon>/<id>") or a glossary entry ("glossary:<id>")`,
      });
    });
  }
  checkFlags(context, ["flags"], file.flags);
}

export function checkGlossaryEntry(
  context: FileContext,
  entry: LoadedGlossaryEntry,
): void {
  const { add, lookup } = context;
  if (RESERVED_IDS.includes(entry.id)) {
    add(
      "id",
      ["id"],
      `every page of the site uses the id "${entry.id}" itself, and an entry has its id as the fragment of its address; choose another id`,
    );
  }
  if (!lookup.glossaryKindIds.includes(entry.kind)) {
    add(
      "reference",
      ["kind"],
      `unknown kind "${entry.kind}" (${DATA_FILES.glossaryKinds} has: ${listOf(lookup.glossaryKindIds)})`,
    );
  }
  (entry.pantheons ?? []).forEach((pantheon, i) => {
    if (!lookup.pantheonIds.includes(pantheon)) {
      add(
        "reference",
        ["pantheons", i],
        `unknown pantheon "${pantheon}" (known: ${listOf(lookup.pantheonIds)})`,
      );
    }
  });
  checkFlags(context, ["flags"], entry.flags);
}

export function checkImage(context: FileContext, image: LoadedImage): void {
  const { add, lookup } = context;
  if (!lookup.licenceIds.includes(image.licence)) {
    add(
      "reference",
      ["licence"],
      `unknown licence "${image.licence}" (${DATA_FILES.licences} has: ${listOf(lookup.licenceIds)})`,
    );
  }
  // The build names its versions after the file: two records whose files
  // differ in the ending only would get each other's picture.
  if (image.file.slice(0, image.file.lastIndexOf(".")) !== image.id) {
    add(
      "rule",
      ["file"],
      `the image file "${image.file}" must have the id as its name: "${image.id}" and the ending`,
    );
  }
  if (image.fileSha256 === null) {
    add(
      "file",
      ["file"],
      `the image file "${image.file}" is not next to its record`,
    );
  }
  if (image.aiGenerated) {
    if (image.ai === undefined) {
      add(
        "rule",
        ["aiGenerated"],
        'an AI-generated image needs "ai" with the tool, the date and the prompt',
      );
    }
  } else {
    if (image.ai !== undefined) {
      add(
        "rule",
        ["ai"],
        '"ai" describes an AI-generated image, but "aiGenerated" is false',
      );
    }
    if (image.origin === undefined) {
      add("rule", [], 'missing "origin": the address the image was taken from');
    }
    if (image.institution === undefined) {
      add(
        "rule",
        [],
        'missing "institution": the museum or library that holds the work',
      );
    }
  }
  if (image.ai !== undefined && !isRealDate(image.ai.date)) {
    add(
      "shape",
      ["ai", "date"],
      `"${image.ai.date}" is not a date of the calendar`,
    );
  }
  checkFlags(context, ["flags"], image.flags);
}

export function checkPlainPage(
  context: FileContext,
  page: LoadedPlainPage,
): void {
  const { add, lookup } = context;
  if (page.place === "pantheon") {
    if (page.pantheon === undefined) {
      add(
        "rule",
        ["place"],
        'a page with "place: pantheon" names its "pantheon"',
      );
    } else if (!lookup.pantheonIds.includes(page.pantheon)) {
      add(
        "reference",
        ["pantheon"],
        `unknown pantheon "${page.pantheon}" (known: ${listOf(lookup.pantheonIds)})`,
      );
    }
    if (page.subject !== "mythology") {
      add(
        "rule",
        ["subject"],
        `the introduction to a mythology is about mythology: a page with "place: pantheon" has "subject: mythology", so that every sentence of it is cited or carries a reason`,
      );
    }
  } else if (page.pantheon !== undefined) {
    add(
      "rule",
      ["pantheon"],
      `"pantheon" belongs to a page with "place: pantheon", not "place: ${page.place}"`,
    );
  }
  page.body.forEach((block, i) => {
    const path = ["body", i];
    if (block.type === "heading") {
      if (block.text === undefined)
        add("rule", path, 'a heading needs its "text"');
      if (block.claims !== undefined)
        add("rule", [...path, "claims"], 'a heading has "text", not "claims"');
    } else {
      if (block.claims === undefined)
        add("rule", path, `a ${block.type} needs its "claims"`);
      if (block.text !== undefined)
        add(
          "rule",
          [...path, "text"],
          `a ${block.type} has "claims", not "text"`,
        );
    }
  });
  checkFlags(context, ["flags"], page.flags);
}

/**
 * The form in which two options of a question are compared: letter case,
 * runs of spaces and a full stop at the end make no other answer.
 */
function sameAnswer(text: string): string {
  return text
    .normalize("NFC")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[.!?…]+$/, "")
    .trim();
}

/** The options of a question: how many, their ids and words, and one right answer. */
function checkOptions(
  context: FileContext,
  question: Question,
  path: readonly PathSegment[],
): void {
  const { add } = context;
  const { options } = question;
  const at = [...path, "options"];
  if (
    options.length < QUIZ_OPTIONS.least ||
    options.length > QUIZ_OPTIONS.most
  ) {
    add(
      "rule",
      at,
      `the question "${question.id}" has ${options.length} option${options.length === 1 ? "" : "s"}; it needs ${QUIZ_OPTIONS.least} or ${QUIZ_OPTIONS.most}`,
    );
  }
  const right = options.filter((option) => option.right === true);
  if (right.length !== 1) {
    add(
      "rule",
      at,
      `the question "${question.id}" has ${right.length === 0 ? "no right option" : `${right.length} right options (${listOf(right.map((option) => option.id))})`}; exactly one carries "right: true"`,
    );
  }
  const ids = new Set<string>();
  const words = new Map<string, string>();
  options.forEach((option, i) => {
    if (ids.has(option.id)) {
      add(
        "id",
        [...at, i, "id"],
        `the option "${option.id}" stands twice in the question "${question.id}"`,
      );
    }
    ids.add(option.id);
    for (const [code, text] of Object.entries(option.text)) {
      const key = `${code}\n${sameAnswer(text)}`;
      const earlier = words.get(key);
      if (earlier === undefined) words.set(key, option.id);
      else {
        add(
          "rule",
          [...at, i, "text", code],
          `the options "${earlier}" and "${option.id}" are the same answer in "${code}": "${text}"`,
        );
      }
    }
  });
}

/** The files a question is about, and the statements its right answer rests on. */
function checkQuizRefs(
  context: FileContext,
  quiz: LoadedQuiz,
  question: Question,
  path: readonly PathSegment[],
): void {
  const { add, model } = context;
  /** The file a key names, when a quiz may lead to it; anything else is reported. */
  const fileOf = (
    key: string,
    at: readonly PathSegment[],
  ): ContentFile | null => {
    const doc = docByKey(model, key);
    if (doc !== undefined && carriesQuizStatements(doc)) return doc;
    // A file that failed the shape check was reported already.
    if (!model.unreadable.includes(key)) {
      add(
        "reference",
        at,
        doc === undefined
          ? `no content file with the key "${key}"`
          : `"${key}" is no page a question can rest on: expected a god or group page ("<pantheon>/<id>"), a glossary entry ("glossary:<id>") or an introduction ("page:<id>")`,
      );
    }
    return null;
  };

  const seen = new Set<string>();
  question.from.forEach((ref, i) => {
    const at = [...path, "from", i];
    if (seen.has(statementAddress(ref))) {
      add("rule", at, `"${statementAddress(ref)}" is listed twice`);
    }
    seen.add(statementAddress(ref));
    const doc = fileOf(ref.page, [...at, "page"]);
    if (doc === null) return;
    const statements = quizStatementsOf(doc).map((citable) => citable.ref);
    if (!statements.includes(ref.statement)) {
      add(
        "reference",
        [...at, "statement"],
        `"${ref.page}" has no cited statement "${ref.statement}" (it has: ${listOf(statements)})`,
      );
    }
  });

  question.about.forEach((key, i) => {
    const at = [...path, "about", i];
    if (question.about.indexOf(key) !== i) {
      add("rule", at, `"${key}" is listed twice`);
      return;
    }
    const doc = fileOf(key, at);
    if (doc === null) return;
    if (!question.from.some((ref) => ref.page === key)) {
      add(
        "rule",
        at,
        `the question is about "${key}", but rests on no statement of it: the answer is found on every page a question is about`,
      );
    }
    const { pantheon } = quiz;
    if (pantheon === undefined) return;
    const fits =
      doc.fileType === "glossary"
        ? (doc.pantheons ?? []).includes(pantheon)
        : "pantheon" in doc && doc.pantheon === pantheon;
    if (!fits) {
      add(
        "rule",
        at,
        `"${key}" does not belong to "${pantheon}", the pantheon of this quiz: a question across mythologies stands in a quiz without "pantheon"`,
      );
    }
  });
}

/**
 * A quiz: its questions, each with its options, its references and, where it
 * names the source it follows, the words that name it. Whether a question
 * has to name one is for the content check (content-rules-quiz.ts).
 */
export function checkQuiz(context: FileContext, quiz: LoadedQuiz): void {
  const { add, lookup } = context;
  if (quiz.pantheon === undefined) {
    if (lookup.pantheonIds.includes(quiz.id)) {
      add(
        "rule",
        ["id"],
        `"${quiz.id}" is a pantheon: its quiz states "pantheon: ${quiz.id}", and a quiz across mythologies has another id`,
      );
    }
  } else if (!lookup.pantheonIds.includes(quiz.pantheon)) {
    add(
      "reference",
      ["pantheon"],
      `unknown pantheon "${quiz.pantheon}" (known: ${listOf(lookup.pantheonIds)})`,
    );
  } else if (quiz.id !== quiz.pantheon) {
    add(
      "id",
      ["id"],
      `the quiz of the pantheon "${quiz.pantheon}" has the id "${quiz.id}"; it has the id of its pantheon, so that there is one for each`,
    );
  }

  const ids = new Map<string, number>();
  quiz.questions.forEach((question, i) => {
    const path = ["questions", i];
    const earlier = ids.get(question.id);
    if (earlier === undefined) ids.set(question.id, i);
    else {
      add(
        "id",
        [...path, "id"],
        `the id "${question.id}" is already used at questions[${earlier}]; ids are unique in a file`,
      );
    }
    checkOptions(context, question, path);
    checkQuizRefs(context, quiz, question, path);
    for (const [code, text] of Object.entries(question.text)) {
      const { nodes } = parseInline(text);
      if (nodes.some((node) => node.type === "ref")) {
        add(
          "inline",
          [...path, "text", code],
          "a question holds no reference, which could lead to the answer: put it into the explanation",
        );
      }
      const words = question.follows?.words[code];
      const plain = nodes.map((node) => node.text).join("");
      if (words !== undefined && !plain.includes(words)) {
        add(
          "rule",
          [...path, "follows", "words", code],
          `the question does not hold the words "${words}", which are to name the source it follows; copy them from the question, letter for letter`,
        );
      }
    }
    checkVerdict(context, [...path, "check"], question.check);
    checkFlags(context, [...path, "flags"], question.flags);
  });
  checkFlags(context, ["flags"], quiz.flags);
}

/** The flags of the Sources page; its texts were checked when it was read. */
export function checkSourcesPage(
  context: FileContext,
  page: SourcesPage,
): void {
  checkFlags(context, ["flags"], page.flags);
}
