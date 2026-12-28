// The review sheet of a file in the default language: the claim review. Every
// statement stands with the passages it rests on, a link to each scan page,
// the result of looking the passage up in the library, the checker's verdict
// and the flags. What needs attention comes first.

import {
  bestRank,
  docByKey,
  fingerprint,
  hasCoveredEvidence,
  languagesOf,
  localise,
  restsOnOurTranslation,
  templateStatus,
  variantStatements,
  variantTargets,
} from "./content.ts";
import type {
  ContentFile,
  LoadedGlossaryEntry,
  LoadedGodPage,
  LoadedImage,
  LoadedPeople,
  LoadedPlainPage,
  Variant,
} from "./content.ts";
import {
  anchor,
  anchorId,
  blockQuote,
  code,
  diffQuote,
  diffWords,
  escapeAttribute,
  escapeMarkdown,
  link,
  table,
} from "./review-markdown.ts";
import {
  GENERATED_NOTE,
  ICON,
  approvalFault,
  approvalSection,
  stampText,
  carriedEntries,
  citationFacts,
  citationFaults,
  citeView,
  docTitle,
  flagWords,
  flagsFor,
  formatProblems,
  glossaryRefs,
  imageOf,
  languageName,
  legendSection,
  linkToFile,
  linkToSheet,
  localWords,
  lookupReasons,
  lookupWords,
  nameForm,
  noticeBlock,
  printedCitation,
  sectionTitle,
  sheetPath,
  statementFlags,
  statementViews,
  statementWords,
  statesLine,
  stateText,
  takesVerdict,
  verdictCounts,
} from "./review-parts.ts";
import type {
  CiteView,
  QuoteView,
  Reason,
  ReviewContext,
  StatementView,
} from "./review-parts.ts";
import {
  questionAnchor,
  questionsOf,
  quizAttention,
  quizCounts,
  quizLines,
} from "./review-quiz.ts";
import type { SourcesPage } from "./sources-page.ts";
import { plainPieces } from "./sources-view.ts";
import type { TextBlock, TextPiece } from "./sources-view.ts";

interface Section {
  id: string;
  title: string;
  lines: string[];
}

const CONTENTS_LINK = `<sub>${link("↑ contents", "#contents")}</sub>`;

function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** True when the sentences of the file need a citation or a reason. */
function needsCitations(doc: ContentFile): boolean {
  return !(
    doc.fileType === "sources-page" ||
    (doc.fileType === "plain-page" && doc.subject === "site")
  );
}

// ---------------------------------------------------------------------------
// One statement

/** What pages show of a quote, said under its look-up on the claim sheet. */
function shownLines(
  context: ReviewContext,
  view: QuoteView,
  lang: string,
  indent: string,
): string[] {
  const { model } = context;
  const name = escapeMarkdown(languageName(model, lang));
  const others = Object.keys(view.quote.shown ?? {})
    .filter((code_) => code_ !== lang)
    .map((code_) => escapeMarkdown(languageName(model, code_)));
  const sheets = others.length === 1 ? "that sheet" : "those sheets";
  const also =
    others.length === 0
      ? ""
      : ` (also shown on the ${others.join(" and the ")} page: see ${sheets})`;
  const shown = view.quote.shown?.[lang];
  if (shown === undefined) {
    return others.length === 0
      ? []
      : [
          "",
          `${indent}Not shown on the ${name} page; shown on the ${others.join(" and the ")} page (see ${sheets}).`,
        ];
  }
  if (shown.text === undefined) {
    return [
      "",
      `${indent}**Shown on the ${name} page** as it stands${shown.ours === true ? ", marked as our translation" : ""}${also}.`,
    ];
  }
  if (shown.ours === true) {
    return [
      "",
      `${indent}**Shown on the ${name} page in our own translation**, marked as ours${also}:`,
      "",
      ...blockQuote(shown.text, indent),
    ];
  }
  return [
    "",
    `${indent}**Shown on the ${name} page in these words**; where they differ from the stored text they are bold${also}:`,
    "",
    ...diffQuote(diffWords(view.quote.text, shown.text).b, indent),
  ];
}

/** One citation as a list item: how it is printed, where it is, its passages. */
function citationLines(
  context: ReviewContext,
  view: CiteView,
  lang: string,
): string[] {
  const lines = [
    `- ${printedCitation(context.model, view.cite, lang)}<br>${citationFacts(view)}`,
  ];
  for (const fault of citationFaults(view)) {
    lines.push("", `  ${ICON.warn} ${fault}`);
  }
  if (view.quotes.length === 0) {
    lines.push("", `  ${ICON.warn} No passage is quoted for this citation.`);
  }
  for (const quote of view.quotes) {
    const { level, words } = lookupWords(view, quote.lookup);
    lines.push(
      "",
      ...blockQuote(quote.quote.text, "  "),
      "",
      `  ${ICON[level]} ${words}`,
      ...shownLines(context, quote, lang, "  "),
    );
  }
  lines.push("");
  return lines;
}

function checkerLine(view: StatementView): string | null {
  if (view.citable.kind === "name") return null;
  const check = view.citable.item.check;
  if (check === undefined) {
    return takesVerdict(view.citable)
      ? `${ICON.unknown} **Checker:** no verdict yet.`
      : null;
  }
  const note =
    check.note === undefined
      ? ""
      : ` ${escapeMarkdown(check.note).replace(/\n+/g, " ")}`;
  const stale =
    view.check === "stale"
      ? ` ${ICON.warn} **Stale**: the sentence, a citation or a quoted passage changed after this verdict.`
      : "";
  switch (check.verdict) {
    case "supported":
      return `${ICON.ok} **Checker: supported** (${check.date}).${note}${stale}`;
    case "partly":
      return `${ICON.warn} **Checker: partly supported** (${check.date}).${note}${stale}`;
    case "not-supported":
      return `${ICON.fail} **Checker: not supported** (${check.date}).${note}${stale}`;
  }
}

/** Why a statement is listed under "Needs attention"; empty when it is not. */
function reasonsOf(
  context: ReviewContext,
  view: StatementView,
  lang: string,
): Reason[] {
  const { model } = context;
  const reasons: Reason[] = [];
  const citable = view.citable;
  const oneLine = (text: string): string =>
    escapeMarkdown(text).replace(/\n+/g, " ");
  if (citable.kind !== "name") {
    const check = citable.item.check;
    if (check?.verdict === "not-supported") {
      reasons.push({
        order: 0,
        words: `${ICON.fail} **Not supported**, says the checker: ${oneLine(check.note ?? "")}`,
      });
    }
    if (check?.verdict === "partly") {
      reasons.push({
        order: 10,
        words: `${ICON.warn} **Partly supported**, says the checker: ${oneLine(check.note ?? "")}`,
      });
    }
    if (view.check === "stale") {
      reasons.push({
        order: 20,
        words: `${ICON.warn} **Verdict stale**: the statement changed after the check`,
      });
    }
  }
  if (
    citable.kind === "claim" &&
    citable.item.cites === undefined &&
    citable.item.exempt === undefined &&
    needsCitations(view.doc)
  ) {
    reasons.push({
      order: 5,
      words: `${ICON.fail} **No citation** and no reason for being without one`,
    });
  }
  for (const flag of flagsFor(
    statementFlags(citable),
    lang,
    model.defaultLanguage,
  )) {
    reasons.push({
      order: flag.status === "open" ? 25 : 90,
      words: flagWords(flag),
    });
  }
  reasons.push(...lookupReasons(view));
  const cites = citable.item.cites;
  if (restsOnOurTranslation(model, cites)) {
    reasons.push({
      order: 60,
      words: "Rests only on **our own translation** of the source",
    });
  }
  const bare = view.cites.filter((cite) => cite.quotes.length === 0).length;
  if (bare > 0) {
    reasons.push({
      order: 70,
      words: `**No quoted passage** for ${plural(bare, "citation")}`,
    });
  }
  if (citable.kind === "claim" && citable.item.exempt !== undefined) {
    reasons.push({
      order: 80,
      words: `**Exempt** from citation: ${oneLine(citable.item.exempt)}`,
    });
  }
  return reasons.sort((a, b) => a.order - b.order);
}

/** A statement in full: what it says, its citations and passages, the verdict, the flags. */
function statementLines(
  context: ReviewContext,
  view: StatementView,
  lang: string,
): string[] {
  const { model } = context;
  const citable = view.citable;
  const lines = [
    `#### ${anchor(view.anchor)}${code(citable.ref)}`,
    "",
    `<strong>${statementWords(context, view, lang)}</strong>`,
    "",
  ];
  if (citable.kind === "relative" && citable.item.variant !== undefined) {
    lines.push(
      `Belongs to the variant ${link(code(citable.item.variant), `#${anchorId("var", citable.item.variant)}`)}, not to the main version.`,
      "",
    );
  }
  if (citable.kind === "relative" && citable.item.oneSided !== undefined) {
    lines.push(
      `The page of the relative does not record this. Reason given: ${escapeMarkdown(citable.item.oneSided)}`,
      "",
    );
  }
  if (citable.kind === "claim" && citable.item.exempt !== undefined) {
    lines.push(
      `No citation: the sentence is **exempt**. Reason given: ${escapeMarkdown(citable.item.exempt)}`,
      "",
    );
  } else if (citable.kind === "claim" && citable.item.cites === undefined) {
    lines.push(
      needsCitations(view.doc)
        ? `${ICON.fail} **No citation** and no reason for being without one.`
        : "No citation is needed: the page is about the site itself.",
      "",
    );
  }
  for (const cite of view.cites) {
    lines.push(...citationLines(context, cite, lang));
  }
  const checker = checkerLine(view);
  if (checker !== null) lines.push(checker, "");
  for (const flag of flagsFor(
    statementFlags(citable),
    lang,
    model.defaultLanguage,
  )) {
    lines.push(flagWords(flag), "");
  }
  return lines;
}

// ---------------------------------------------------------------------------
// The sections of a god or group page

function namesSection(
  context: ReviewContext,
  doc: LoadedGodPage | LoadedGlossaryEntry,
  views: readonly StatementView[],
  lang: string,
): string[] {
  const { model } = context;
  const lines: string[] = [];
  const main = doc.fileType === "glossary" ? doc.term : doc.name;
  lines.push(
    `- **${doc.fileType === "glossary" ? "Term" : "Main name"}:** ${localWords(model, main, lang)}`,
  );
  if (doc.original !== undefined) {
    lines.push(`- **Original form:** ${nameForm(model, doc.original)}`);
  }
  if (doc.otherNames !== undefined) {
    lines.push(
      `- **Other spellings:** ${doc.otherNames.map((form) => nameForm(model, form)).join("; ")}`,
    );
  }
  lines.push("");
  const cited = views.filter(
    (view) => view.citable.kind === "name" && view.cites.length > 0,
  );
  if (cited.length > 0) {
    lines.push("Name forms that carry a citation:", "");
    for (const view of cited)
      lines.push(...statementLines(context, view, lang));
  }
  return lines;
}

function sourceOfRank(context: ReviewContext, rank: number | null): string {
  if (rank === null) return "no source";
  const source = context.model.sources.find((item) => item.rank === rank);
  return `rank ${rank}${source === undefined ? "" : ` (${code(source.id)})`}`;
}

/** How the ranks of a variant and of the main version compare; `fault` when the variant outranks it. */
function variantRanks(
  context: ReviewContext,
  page: LoadedGodPage,
  variant: Variant,
): { words: string; fault: boolean } {
  const { model } = context;
  const main = bestRank(
    model,
    variantTargets(page, variant).flatMap((item) => item.item.cites ?? []),
  );
  const other = bestRank(
    model,
    variantStatements(page, variant).flatMap((item) => item.item.cites ?? []),
  );
  const sides = `Main version: ${sourceOfRank(context, main)}. This variant: ${sourceOfRank(context, other)}.`;
  if (main === null || other === null) {
    return {
      words: `${sides} ${ICON.warn} The ranks cannot be compared.`,
      fault: true,
    };
  }
  if (main < other) {
    return {
      words: `${sides} ${ICON.ok} The main version has the higher-ranked source.`,
      fault: false,
    };
  }
  if (main === other) {
    return {
      words: `${sides} Both rest on the same source.`,
      fault: false,
    };
  }
  return {
    words: `${sides} ${ICON.warn} **The variant has the higher-ranked source**: the main version should come from the highest-ranked source.`,
    fault: true,
  };
}

function variantLines(
  context: ReviewContext,
  page: LoadedGodPage,
  variant: Variant,
  views: readonly StatementView[],
  lang: string,
): string[] {
  const title = variant.title?.[lang];
  const lines = [
    `### ${anchor(anchorId("var", variant.id))}Variant ${code(variant.id)}${title === undefined ? "" : `: ${escapeMarkdown(title)}`}`,
    "",
  ];
  const myth = (page.myths ?? []).find((item) => item.id === variant.of);
  if (myth !== undefined) {
    lines.push(
      `Differs from the myth ${link(code(myth.id), `#${anchorId("myth", myth.id)}`)} (${localWords(context.model, myth.title, lang)}).`,
    );
  } else {
    const target = views.find(
      (view) =>
        view.citable.ref === variant.of &&
        !view.citable.where.startsWith("variant:"),
    );
    lines.push(
      target === undefined
        ? `${ICON.warn} Differs from ${code(variant.of)}, which is not on the page.`
        : `Differs from ${link(code(variant.of), `#${target.anchor}`)} (${escapeMarkdown(target.where)}): ${statementWords(context, target, lang)}`,
    );
  }
  lines.push("", variantRanks(context, page, variant).words, "");
  const relatives = views.filter(
    (view) =>
      view.citable.kind === "relative" &&
      view.citable.item.variant === variant.id,
  );
  if (variant.noRelative !== undefined) {
    lines.push(
      `No relative carries this variant. Reason given: ${escapeMarkdown(variant.noRelative)}`,
      "",
    );
  }
  if (relatives.length > 0) {
    lines.push(
      `Relatives that belong to this variant: ${relatives.map((view) => link(code(view.citable.ref), `#${view.anchor}`)).join(", ")}.`,
      "",
    );
  }
  for (const view of views) {
    if (view.citable.where === `variant:${variant.id}`) {
      lines.push(...statementLines(context, view, lang));
    }
  }
  return lines;
}

const TEMPLATE_WORDS: Record<string, string> = {
  original: "Original form",
  otherNames: "Other spellings",
  domains: "Domains",
  symbols: "Symbols",
  relatives: "Relatives",
  myths: "Main myths",
  variants: "Variants",
  image: "Image",
};

function templateSection(
  context: ReviewContext,
  page: LoadedGodPage,
  lang: string,
): string[] {
  const rows = templateStatus(context.model, page).map((part) => [
    escapeMarkdown(
      TEMPLATE_WORDS[part.field] ??
        sectionTitle(context.model, part.field, lang),
    ),
    part.state === "filled"
      ? "filled"
      : part.state === "not-known"
        ? "**not known from the sources**: the page prints this marker"
        : `${ICON.warn} **missing**: neither filled nor marked as not known`,
  ]);
  return [
    "Every part of the page template is filled, or marked as not known from the sources after every source that covers the pantheon was searched.",
    "",
    ...table(["Part", "State"], rows),
    "",
  ];
}

function godSections(
  context: ReviewContext,
  page: LoadedGodPage,
  views: readonly StatementView[],
  lang: string,
): Section[] {
  const { model } = context;
  const sections: Section[] = [];
  const of = (where: string): string[] =>
    views
      .filter((view) => view.citable.where === where)
      .flatMap((view) => statementLines(context, view, lang));

  sections.push({
    id: "sec-names",
    title: "Names",
    lines: namesSection(context, page, views, lang),
  });
  if (page.domains !== undefined) {
    sections.push({
      id: "sec-domains",
      title: "Domains",
      lines: of("domains"),
    });
  }
  if (page.symbols !== undefined) {
    sections.push({
      id: "sec-symbols",
      title: "Symbols",
      lines: of("symbols"),
    });
  }
  if (page.relatives !== undefined) {
    sections.push({
      id: "sec-relatives",
      title: "Relatives",
      lines: of("relatives"),
    });
  }
  sections.push({ id: "sec-summary", title: "Summary", lines: of("summary") });
  if (page.myths !== undefined) {
    sections.push({
      id: "sec-myths",
      title: "Main myths",
      lines: page.myths.flatMap((myth) => [
        `### ${anchor(anchorId("myth", myth.id))}${localWords(model, myth.title, lang)} (${code(myth.id)})`,
        "",
        ...of(`myth:${myth.id}`),
      ]),
    });
  }
  if (page.variants !== undefined) {
    sections.push({
      id: "sec-variants",
      title: "Variants",
      lines: page.variants.flatMap((variant) =>
        variantLines(context, page, variant, views, lang),
      ),
    });
  }
  for (const section of page.sections ?? []) {
    sections.push({
      id: anchorId("sec-section", section.kind),
      title: sectionTitle(model, section.kind, lang),
      lines: of(`section:${section.kind}`),
    });
  }
  sections.push({
    id: "sec-template",
    title: "Page template",
    lines: templateSection(context, page, lang),
  });
  return sections;
}

function plainSections(
  context: ReviewContext,
  page: LoadedPlainPage,
  views: readonly StatementView[],
  lang: string,
): Section[] {
  const lines: string[] = [];
  page.body.forEach((block, i) => {
    if (block.type === "heading") {
      lines.push(
        `### Heading: ${localWords(context.model, block.text, lang)}`,
        "",
      );
      return;
    }
    lines.push(
      `*${block.type === "list" ? "A list, one item per sentence:" : "A paragraph:"}*`,
      "",
    );
    for (const view of views) {
      if (view.citable.where === `body:${i}`) {
        lines.push(...statementLines(context, view, lang));
      }
    }
  });
  return [{ id: "sec-text", title: "Text", lines }];
}

/** What the Sources page prints: it has no statements, so the sheet shows the page. */
function sourcesSections(page: SourcesPage, lang: string): Section[] {
  const view = page.views[lang];
  if (view === undefined) return [];
  const words = (text: readonly TextPiece[]): string =>
    escapeMarkdown(plainPieces(text));
  const blocks = (list: readonly TextBlock[]): string[] =>
    list.flatMap((block) => [
      ...(block.title === null
        ? []
        : [`### Heading: ${escapeMarkdown(block.title)}`, ""]),
      ...block.paragraphs.flatMap((text) => [words(text), ""]),
    ]);
  const rows = view.groups.flatMap((group) => [
    `### Heading: ${escapeMarkdown(group.label)}`,
    "",
    ...group.sources.flatMap((source) => [
      `- **${source.rank}. ${words(source.work)}** (${code(source.id)}): ${[
        source.translator,
        source.language,
        source.published,
        source.covers,
      ]
        .filter((text) => text !== null)
        .map(escapeMarkdown)
        .join(" · ")}`,
      `  - ${words(source.basis)}`,
      ...(source.scans.length === 0
        ? []
        : [
            `  - ${source.scans.map((scan) => link(escapeMarkdown(scan.text), scan.url)).join(" · ")}: ${escapeMarkdown(source.printing ?? "")}`,
          ]),
    ]),
    "",
  ]);
  return [
    {
      id: "sec-text",
      title: "Text",
      lines: [
        "The page has no statements about mythology and no citations: the checker compares its texts with `docs/SOURCES.md` and `docs/PRD.md`, and the stamp is the verdict.",
        "",
        ...blocks(view.intro),
        ...rows,
        ...blocks(view.notes),
      ],
    },
  ];
}

// ---------------------------------------------------------------------------
// Glossary entries and the image

function glossaryEntryLines(
  context: ReviewContext,
  entry: LoadedGlossaryEntry,
  views: readonly StatementView[],
  lang: string,
  sheet: string,
  heading: string,
): string[] {
  const { model } = context;
  const kind =
    model.glossaryKinds.find((item) => item.id === entry.kind)?.label[lang] ??
    entry.kind;
  const pantheons = (entry.pantheons ?? []).map(
    (id) => model.pantheons.find((item) => item.id === id)?.name[lang] ?? id,
  );
  const lines = [
    `${heading} ${anchor(anchorId("g", entry.id))}${localWords(model, entry.term, lang)} (${code(entry.key)})`,
    "",
    `- **File:** ${link(code(entry.sourceFile), linkToFile(context, sheet, entry.sourceFile))} · ${escapeMarkdown(kind)}${pantheons.length === 0 ? "" : ` · ${pantheons.map(escapeMarkdown).join(", ")}`}`,
    `- **State:** ${statesLine(model, entry)}`,
    ...namesSection(context, entry, views, lang),
  ];
  for (const view of views) {
    if (view.citable.kind === "claim") {
      lines.push(...statementLines(context, view, lang));
    }
  }
  for (const flag of flagsFor(entry.flags, lang, model.defaultLanguage)) {
    lines.push(flagWords(flag), "");
  }
  return lines;
}

/** The record of an image, the image itself, and the passages an AI image rests on. */
export function imageLines(
  context: ReviewContext,
  image: LoadedImage,
  lang: string,
  sheet: string,
): string[] {
  const { model } = context;
  const licence = model.licences.find((item) => item.id === image.licence);
  const licenceWords = `${escapeMarkdown(licence?.label[lang] ?? image.licence)} (${code(image.licence)})`;
  const file = `${model.contentDir}/images/${image.file}`;
  const alt = localise(image.alt, lang);
  const rows: string[][] = [
    ["Title", localWords(model, image.title, lang)],
    ["Creator", localWords(model, image.creator, lang)],
    ["Date", localWords(model, image.date, lang)],
    [
      "Origin",
      image.origin === undefined
        ? image.aiGenerated
          ? "none: the image is AI-generated"
          : `${ICON.warn} **missing**`
        : link(escapeMarkdown(image.origin), image.origin),
    ],
    [
      "Institution",
      image.institution === undefined
        ? image.aiGenerated
          ? "none: the image is AI-generated"
          : `${ICON.warn} **missing**`
        : localWords(model, image.institution, lang),
    ],
    [
      "Licence",
      licence?.url === undefined
        ? licenceWords
        : `${licenceWords}, ${link("licence text", licence.url)}`,
    ],
    ["Credit", localWords(model, image.credit, lang)],
    ["Alt text", localWords(model, image.alt, lang)],
    [
      "AI-generated",
      image.aiGenerated
        ? `${ICON.warn} **yes**: the site labels the image as AI-generated, visibly, in every language`
        : "no",
    ],
  ];
  if (image.ai !== undefined) {
    rows.push(
      ["AI tool", escapeMarkdown(image.ai.tool)],
      ["Made on", escapeMarkdown(image.ai.date)],
      ["Prompt", escapeMarkdown(image.ai.prompt).replace(/\n+/g, " ")],
    );
  }
  rows.push([
    "Image file",
    image.fileSha256 === null
      ? `${ICON.fail} **missing**: ${code(file)}`
      : `${link(code(image.file), linkToFile(context, sheet, file))}, sha256 ${code(image.fileSha256)}`,
  ]);
  const lines = [
    `- **Record:** ${code(image.key)}, ${link(code(image.sourceFile), linkToFile(context, sheet, image.sourceFile))}`,
    `- **State:** ${statesLine(model, image)}`,
    "",
  ];
  if (image.fileSha256 !== null) {
    lines.push(
      `<img src="${escapeAttribute(linkToFile(context, sheet, file))}" alt="${escapeAttribute(alt ?? "")}" width="360">`,
      "",
    );
  }
  lines.push(...table(["Field", "Value"], rows), "");
  if (image.ai?.cites !== undefined) {
    lines.push(
      "Passages that describe what the image shows:",
      "",
      ...image.ai.cites.flatMap((cite) =>
        citationLines(context, citeView(context, cite), lang),
      ),
    );
  }
  for (const flag of flagsFor(image.flags, lang, model.defaultLanguage)) {
    lines.push(flagWords(flag), "");
  }
  return lines;
}

// ---------------------------------------------------------------------------
// "Needs attention"

interface Attention {
  /** Things about a file as a whole, one line each. */
  notes: string[];
  /** One row per statement: where, what it says, why it is listed. */
  rows: { order: number; cells: string[] }[];
}

function attentionOf(
  context: ReviewContext,
  docs: readonly ContentFile[],
  views: ReadonlyMap<ContentFile, StatementView[]>,
  lang: string,
): Attention {
  const { model } = context;
  const attention: Attention = { notes: [], rows: [] };
  const main = docs[0];
  for (const doc of docs) {
    const name = doc === main ? "" : ` (${code(doc.key)})`;
    const problems = formatProblems(model, doc);
    if (problems.length > 0) {
      attention.notes.push(
        `${ICON.fail} **The format check reports ${plural(problems.length, "problem")}**${name}. Correct them before the review:<br>${problems.map((problem) => code(problem)).join("<br>")}`,
      );
    }
    if (!languagesOf(model, doc).includes(lang)) {
      attention.notes.push(
        `${ICON.warn} **Not written in ${escapeMarkdown(languageName(model, lang))}**${name}: at least one text is missing.`,
      );
    }
    const fault = approvalFault(context.model, doc, lang, name);
    if (fault !== null) attention.notes.push(fault);
    for (const flag of flagsFor(doc.flags, lang, model.defaultLanguage)) {
      if (flag.status === "open") {
        attention.notes.push(`${flagWords(flag)}${name}`);
      }
    }
    const counts = verdictCounts(model, doc);
    // In a file that carries an approval a statement without a verdict is
    // an error of the content check (`verdict-missing`), not a step still
    // to come.
    const approved = Object.keys(doc.approvals ?? {}).length > 0;
    const mark = approved ? ICON.fail : ICON.unknown;
    const statement = doc.fileType === "quiz" ? "question" : "statement";
    const rule = approved
      ? ` An approved file carries a verdict on every ${statement}${doc.fileType === "quiz" ? "" : " with citations"}: the content check fails until the pre-check has given it.`
      : "";
    if (counts.total > 0 && counts.none === counts.total) {
      attention.notes.push(
        `${mark} **The pre-check has not run**${name}: ${counts.total === 1 ? `its one ${statement} has no verdict` : `none of its ${counts.total} ${statement}s has a verdict`}.${rule}`,
      );
    } else if (counts.none > 0) {
      const without = (views.get(doc) ?? [])
        .filter(
          (view) =>
            takesVerdict(view.citable) &&
            view.citable.kind !== "name" &&
            view.citable.item.check === undefined,
        )
        .map((view) => link(code(view.citable.ref), `#${view.anchor}`));
      if (doc.fileType === "quiz") {
        without.push(
          ...questionsOf(doc)
            .filter(({ item }) => item.check === undefined)
            .map(({ ref }) => link(code(ref), `#${questionAnchor(ref)}`)),
        );
      }
      attention.notes.push(
        `${mark} **No verdict yet** for ${plural(counts.none, statement)}${name}: ${without.join(", ")}.${rule}`,
      );
    }
    if (doc.fileType === "god-page") {
      const missing = templateStatus(model, doc).filter(
        (part) => part.state === "missing",
      );
      if (missing.length > 0) {
        attention.notes.push(
          `${ICON.warn} **Template parts missing**: ${missing.map((part) => escapeMarkdown(TEMPLATE_WORDS[part.field] ?? sectionTitle(model, part.field, lang))).join(", ")}. Each is filled or marked as not known from the sources (${link("page template", "#sec-template")}).`,
        );
      }
      for (const variant of doc.variants ?? []) {
        const ranks = variantRanks(context, doc, variant);
        if (ranks.fault) {
          attention.notes.push(
            `Variant ${link(code(variant.id), `#${anchorId("var", variant.id)}`)}: ${ranks.words}`,
          );
        }
      }
      if (
        doc.image !== undefined &&
        model.images.get(doc.image) === undefined
      ) {
        attention.notes.push(
          `${ICON.fail} **No image record** ${code(`image:${doc.image}`)}, which the page names as its image.`,
        );
      }
    }
    if (doc.fileType === "image") {
      if (doc.fileSha256 === null) {
        attention.notes.push(
          `${ICON.fail} **The image file is missing**${name}.`,
        );
      }
      if (doc.aiGenerated) {
        attention.notes.push(
          `${ICON.warn} **The image is AI-generated**${name}: allowed only where no public-domain image was found (${link("image", "#sec-image")}).`,
        );
      }
      for (const cite of doc.ai?.cites ?? []) {
        const view = citeView(context, cite);
        for (const quote of view.quotes) {
          const { level, words } = lookupWords(view, quote.lookup);
          if (level !== "ok") {
            attention.notes.push(
              `${ICON[level]} Passage for the image${name}: ${words}`,
            );
          }
        }
      }
    }
    if (doc.fileType === "quiz") {
      attention.rows.push(...quizAttention(context, doc, lang));
    }
    (views.get(doc) ?? []).forEach((view) => {
      const reasons = reasonsOf(context, view, lang);
      const first = reasons[0];
      if (first === undefined) return;
      attention.rows.push({
        order: first.order,
        cells: [
          `${link(code(view.citable.ref), `#${view.anchor}`)}<br>${escapeMarkdown(view.where)}`,
          statementWords(context, view, lang),
          reasons.map((reason) => reason.words).join("<br>"),
        ],
      });
    });
  }
  // Array.prototype.sort is stable: statements of one weight keep page order.
  attention.rows.sort((a, b) => a.order - b.order);
  return attention;
}

function attentionSection(attention: Attention): string[] {
  const lines = [`## ${anchor("attention")}Needs attention`, ""];
  if (attention.notes.length === 0 && attention.rows.length === 0) {
    lines.push("Nothing on this sheet is marked for attention.", "");
    return lines;
  }
  for (const note of attention.notes) lines.push(`- ${note}`);
  if (attention.notes.length > 0) lines.push("");
  if (attention.rows.length > 0) {
    lines.push(
      `${plural(attention.rows.length, "statement")} to look at, the most serious first. Each links to its entry below.`,
      "",
      ...table(
        ["Statement", "It says", "Why it is listed"],
        attention.rows.map((row) => row.cells),
      ),
      "",
    );
  }
  return lines;
}

// ---------------------------------------------------------------------------
// The sheet

function kindWords(
  context: ReviewContext,
  doc: ContentFile,
  lang: string,
): string {
  const { model } = context;
  switch (doc.fileType) {
    case "god-page":
      return `${doc.type} page · ${escapeMarkdown(model.pantheons.find((item) => item.id === doc.pantheon)?.name[lang] ?? doc.pantheon)}`;
    case "glossary":
      return "glossary entry";
    case "image":
      return "image record";
    case "plain-page":
      return `plain page · ${doc.subject === "site" ? "about the site itself" : "about mythology"}`;
    case "sources-page":
      return "the page of the sources";
    case "people":
      return "the people without a page";
    case "quiz":
      return `quiz · ${doc.pantheon === undefined ? "across mythologies" : escapeMarkdown(model.pantheons.find((item) => item.id === doc.pantheon)?.name[lang] ?? doc.pantheon)}`;
  }
}

/** The people of each pantheon, each with the relations cited for them. */
function peopleSections(
  context: ReviewContext,
  doc: LoadedPeople,
  views: readonly StatementView[],
  lang: string,
): Section[] {
  return context.model.pantheons.flatMap((pantheon): Section[] => {
    const lines = Object.entries(doc.people)
      .filter(([key]) => key.startsWith(`${pantheon.id}/`))
      .flatMap(([key, person]) => [
        `- ${code(key)} ${localWords(context.model, person.name, lang)}${person.is === undefined ? "" : ` (${person.is})`}${person.distinct === undefined ? "" : `: ${escapeMarkdown(person.distinct)}`}`,
        ...views
          .filter((view) => view.citable.where === `person:${key}`)
          .flatMap((view) => ["", ...statementLines(context, view, lang)]),
      ]);
    return lines.length === 0
      ? []
      : [
          {
            id: `sec-people-${pantheon.id}`,
            title: `People: ${pantheon.name[lang] ?? pantheon.id}`,
            lines,
          },
        ];
  });
}

function countsLines(
  context: ReviewContext,
  doc: ContentFile,
  views: readonly StatementView[],
  lang: string,
): string[] {
  const { model } = context;
  const lines: string[] = [];
  const kinds: [string, string, string][] = [
    ["claim", "sentence", "sentences"],
    ["domain", "domain", "domains"],
    ["symbol", "symbol", "symbols"],
    ["relative", "relative", "relatives"],
  ];
  const parts = kinds
    .map(([kind, one, many]): string | null => {
      const count = views.filter((view) => view.citable.kind === kind).length;
      return count === 0 ? null : plural(count, one, many);
    })
    .filter((part) => part !== null);
  const names = views.filter(
    (view) => view.citable.kind === "name" && view.cites.length > 0,
  ).length;
  if (names > 0) parts.push(plural(names, "cited name form"));
  const total = views.filter(
    (view) => view.citable.kind !== "name" || view.cites.length > 0,
  ).length;
  lines.push(
    ...(doc.fileType === "quiz" ? quizCounts(doc) : []),
    `- **Statements:** ${total}${parts.length === 0 ? "" : ` (${parts.join(", ")})`}`,
  );
  const counts = verdictCounts(model, doc);
  if (counts.total > 0) {
    lines.push(
      `- **Checker's verdicts:** ${counts.supported} supported · ${counts.partly} partly supported · ${counts.notSupported} not supported · ${counts.none} without a verdict · ${counts.stale} stale`,
    );
  }
  const flags = [
    ...flagsFor(doc.flags, lang, model.defaultLanguage),
    ...views.flatMap((view) =>
      flagsFor(statementFlags(view.citable), lang, model.defaultLanguage),
    ),
  ];
  lines.push(
    `- **Flags:** ${flags.filter((flag) => flag.status === "open").length} open · ${flags.filter((flag) => flag.status === "resolved").length} answered`,
  );
  const exempt = views.filter(
    (view) =>
      view.citable.kind === "claim" && view.citable.item.exempt !== undefined,
  ).length;
  const ours = views.filter((view) =>
    restsOnOurTranslation(model, view.citable.item.cites),
  ).length;
  const bare = views.filter((view) =>
    view.cites.some((cite) => cite.quotes.length === 0),
  ).length;
  lines.push(
    `- **Also:** ${plural(exempt, "exempt sentence")} · ${ours} resting only on our own translation · ${bare} with a citation that quotes no passage`,
  );
  const quotes = views.flatMap((view) =>
    view.cites.flatMap((cite) => cite.quotes),
  );
  const found = quotes.filter(
    (quote) =>
      quote.lookup.state === "cited-page" && quote.lookup.detail === undefined,
  ).length;
  lines.push(
    `- **Quoted passages:** ${quotes.length}; ${found} found word for word on the cited scan page${quotes.length === found ? "" : `, ${ICON.warn} **${quotes.length - found} not**`}`,
  );
  return lines;
}

/**
 * The review sheet of a file in the default language, as Markdown. The same
 * content and the same library give the same text, byte for byte.
 */
export function renderClaimSheet(
  context: ReviewContext,
  doc: ContentFile,
  lang: string,
  commandRoot: string,
): string {
  const { model } = context;
  const sheet = sheetPath(doc, lang);
  const name = languageName(model, lang);
  const entries = carriedEntries(context, doc);
  const image = doc.fileType === "image" ? undefined : imageOf(model, doc);
  const docs: ContentFile[] = [doc, ...entries];
  if (image !== undefined) docs.push(image);
  const views = new Map<ContentFile, StatementView[]>();
  for (const item of docs) views.set(item, statementViews(context, item, lang));
  const own = views.get(doc) ?? [];

  const sections: Section[] = [];
  switch (doc.fileType) {
    case "god-page":
      sections.push(...godSections(context, doc, own, lang));
      break;
    case "plain-page":
      sections.push(...plainSections(context, doc, own, lang));
      break;
    case "sources-page":
      sections.push(...sourcesSections(doc, lang));
      break;
    case "people":
      sections.push(...peopleSections(context, doc, own, lang));
      break;
    case "quiz":
      sections.push({
        id: "sec-questions",
        title: "Questions",
        lines: quizLines(context, doc, sheet, lang),
      });
      break;
    case "glossary":
      sections.push({
        id: "sec-entry",
        title: "The entry",
        lines: [
          ...namesSection(context, doc, own, lang),
          ...own
            .filter((view) => view.citable.kind === "claim")
            .flatMap((view) => statementLines(context, view, lang)),
        ],
      });
      break;
    case "image":
      sections.push({
        id: "sec-image",
        title: "Image",
        lines: imageLines(context, doc, lang, sheet),
      });
      break;
  }
  if (image !== undefined) {
    sections.push({
      id: "sec-image",
      title: "Image",
      lines: [
        "The image has a record and an approval of its own.",
        "",
        ...imageLines(context, image, lang, sheet),
      ],
    });
  }
  const elsewhere = glossaryRefs(model, doc)
    .map((id) => model.glossary.get(id))
    .filter((entry) => entry !== undefined)
    .filter((entry) => !entries.includes(entry));
  if (entries.length > 0 || elsewhere.length > 0) {
    const lines: string[] = [];
    if (entries.length > 0) {
      lines.push(
        "A glossary entry is reviewed with the page that first needs it. These entries are approved with this page; each has a file and a fingerprint of its own.",
        "",
      );
      for (const entry of entries) {
        lines.push(
          ...glossaryEntryLines(
            context,
            entry,
            views.get(entry) ?? [],
            lang,
            sheet,
            "###",
          ),
        );
      }
    }
    if (elsewhere.length > 0) {
      lines.push(
        "Entries this page links to that are reviewed on another sheet:",
        "",
      );
      for (const entry of elsewhere) {
        const home = context.glossaryHomes.get(entry.id);
        const homeDoc =
          home === undefined || home === null
            ? undefined
            : docByKey(model, home);
        const where =
          homeDoc === undefined
            ? linkToSheet(sheet, sheetPath(entry, lang))
            : linkToSheet(
                sheet,
                sheetPath(homeDoc, lang),
                anchorId("g", entry.id),
              );
        lines.push(
          `- ${link(code(entry.key), where)} ${localWords(model, entry.term, lang)}: ${stateText(model, entry, lang)}`,
        );
      }
      lines.push("");
    }
    sections.push({
      id: "sec-glossary",
      title: "Glossary entries",
      lines,
    });
  }

  // The flags on the file as a whole, the answered ones too: the top of the
  // sheet counts them, so the sheet shows them. (The record of an image and
  // an entry carried by a page print their own.)
  const fileFlags =
    doc.fileType === "image"
      ? []
      : flagsFor(doc.flags, lang, model.defaultLanguage);
  if (fileFlags.length > 0) {
    sections.push({
      id: "sec-flags",
      title: "Flags on the file as a whole",
      lines: fileFlags.flatMap((flag) => [`- ${flagWords(flag)}`, ""]),
    });
  }

  const attention = attentionOf(context, docs, views, lang);
  const out: string[] = [
    GENERATED_NOTE,
    "",
    `# ${escapeMarkdown(docTitle(doc, lang))}: claim review (${escapeMarkdown(name)})`,
    "",
    ...noticeBlock(context),
    `This sheet is the record of the check of the **${escapeMarkdown(name)}** text: every statement with the passages it rests on, a link to each scan page, and the checker's verdict. It records no approval: ${link("how a text is approved", "#approval")}.`,
    "",
    `- **File:** ${code(doc.key)}, ${link(code(doc.sourceFile), linkToFile(context, sheet, doc.sourceFile))} · ${kindWords(context, doc, lang)}`,
    `- **State:** ${statesLine(model, doc)}`,
    `- **Check of this very text:** ${stampText(doc, lang)}`,
    ...(doc.fileType === "image" ? [] : countsLines(context, doc, own, lang)),
    `- **Fingerprint of the ${escapeMarkdown(name)} text${hasCoveredEvidence(doc, lang) ? " and its evidence" : ""}:** ${code(fingerprint(doc, lang))}`,
    "",
    `## ${anchor("contents")}Contents`,
    "",
    `- ${link("Needs attention", "#attention")} (${attention.notes.length + attention.rows.length})`,
    ...sections.map(
      (section) => `- ${link(escapeMarkdown(section.title), `#${section.id}`)}`,
    ),
    `- ${link("Approval", "#approval")}`,
    `- ${link("Legend", "#legend")}`,
    "",
    ...attentionSection(attention),
  ];
  for (const section of sections) {
    out.push(
      `## ${anchor(section.id)}${escapeMarkdown(section.title)}`,
      "",
      ...section.lines,
      CONTENTS_LINK,
      "",
    );
  }
  out.push(
    ...approvalSection(context, docs, lang, commandRoot),
    ...legendSection(model, "claims", lang),
  );
  return finish(out);
}

/** Joins the lines of a sheet: no run of empty lines, one line break at the end. */
export function finish(lines: readonly string[]): string {
  const out: string[] = [];
  for (const line of lines) {
    const trimmed = line.replace(/[ \t]+$/, "");
    if (trimmed === "" && out[out.length - 1] === "") continue;
    out.push(trimmed);
  }
  while (out[out.length - 1] === "") out.pop();
  return `${out.join("\n")}\n`;
}
