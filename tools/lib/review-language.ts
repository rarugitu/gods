// The review sheet of a file in a language other than the default one: the
// language review. It is of language and name forms only, so every
// row sets the text of the default language beside its translation. A text
// that is not there is shown as a gap, never skipped.

import {
  approvalState,
  fingerprint,
  languagesOf,
  localise,
  pathText,
  textSites,
} from "./content.ts";
import type {
  ContentFile,
  ContentModel,
  LangMap,
  LocalText,
} from "./content.ts";
import { finish } from "./review-claims.ts";
import {
  anchor,
  anchorId,
  blockQuote,
  code,
  diffCell,
  diffWords,
  escapeAttribute,
  escapeMarkdown,
  link,
  table,
} from "./review-markdown.ts";
import { questionsOf, quizTexts } from "./review-quiz.ts";
import {
  GENERATED_NOTE,
  ICON,
  approvalFault,
  approvalSection,
  stampText,
  approvalText,
  carriedEntries,
  citationFacts,
  citationWords,
  citeView,
  docTitle,
  domainLabel,
  flagWords,
  flagsFor,
  formatProblems,
  gap,
  homePantheon,
  imageOf,
  languageName,
  legendSection,
  linkToFile,
  linkToSheet,
  lookupWords,
  marksOf,
  nameForm,
  noticeBlock,
  printedCitation,
  relationLabel,
  sectionTitle,
  sentence,
  sheetPath,
  statementFlags,
  statementViews,
  statesLine,
} from "./review-parts.ts";
import type {
  CiteView,
  QuoteView,
  ReviewContext,
  StatementView,
} from "./review-parts.ts";

interface Tally {
  /** Texts of the language that are not there. */
  gaps: number;
  /** One line per thing to look at, with a link to its row. */
  notes: string[];
}

function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** A plain text in a language for a table cell, or the gap mark; counts gaps. */
function plainCell(
  model: ContentModel,
  value: LangMap | LocalText | undefined,
  lang: string,
  tally: Tally | null,
): string {
  const text = localise(value, lang);
  if (text === undefined) {
    if (tally !== null) tally.gaps += 1;
    return gap(languageName(model, lang));
  }
  return escapeMarkdown(text);
}

// ---------------------------------------------------------------------------
// Names, titles and sentences side by side

function nameRows(
  context: ReviewContext,
  doc: ContentFile,
  base: string,
  lang: string,
  tally: Tally,
): string[][] {
  const { model } = context;
  const row = (
    what: string,
    value: LangMap | LocalText | undefined,
  ): string[] => [
    what,
    plainCell(model, value, base, null),
    plainCell(model, value, lang, tally),
  ];
  const rows: string[][] = [];
  switch (doc.fileType) {
    case "god-page":
      rows.push(row("Main name", doc.name));
      for (const symbol of doc.symbols ?? []) {
        rows.push(row(`Symbol ${code(symbol.id)}`, symbol.name));
      }
      for (const relative of doc.relatives ?? []) {
        rows.push(row(`Relative ${code(relative.id)}`, relative.name));
      }
      for (const myth of doc.myths ?? []) {
        rows.push(row(`Title of the myth ${code(myth.id)}`, myth.title));
      }
      for (const variant of doc.variants ?? []) {
        if (variant.title !== undefined) {
          rows.push(
            row(`Title of the variant ${code(variant.id)}`, variant.title),
          );
        }
      }
      break;
    case "glossary":
      rows.push(row("Term", doc.term));
      break;
    case "plain-page":
      rows.push(row("Title", doc.title));
      doc.body.forEach((block, i) => {
        if (block.type === "heading") {
          rows.push(row(`Heading (block ${i + 1})`, block.text));
        }
      });
      break;
    case "sources-page":
      for (const site of textSites(doc)) {
        rows.push(row(code(pathText(site.path)), site.value));
      }
      break;
    case "people":
      for (const [key, person] of Object.entries(doc.people)) {
        rows.push(row(`Person ${code(key)}`, person.name));
        for (const relative of person.relatives ?? []) {
          rows.push(row(`Relative ${code(relative.id)}`, relative.name));
        }
      }
      break;
    case "quiz":
      for (const { what, value, rich } of quizTexts(doc)) {
        if (!rich) {
          rows.push(row(what, value));
          continue;
        }
        const [ours, theirs] = [value[base], value[lang]];
        rows.push([
          what,
          ours === undefined
            ? gap(languageName(model, base))
            : sentence(context, doc, ours, base),
          theirs === undefined
            ? plainCell(model, value, lang, tally)
            : sentence(context, doc, theirs, lang),
        ]);
        if (
          ours !== undefined &&
          theirs !== undefined &&
          marksOf(ours, null).join("\n") !== marksOf(theirs, null).join("\n")
        ) {
          tally.notes.push(
            `${ICON.warn} ${what}: links and marks differ between the two texts`,
          );
        }
      }
      break;
    case "image":
      break;
  }
  return rows;
}

/** The labels a page takes from the data files: shared by all pages, not part of its approval. */
function dataLabelRows(
  model: ContentModel,
  doc: ContentFile,
  base: string,
  lang: string,
): string[][] {
  if (doc.fileType !== "god-page") return [];
  const rows: string[][] = [];
  const both = (
    what: string,
    label: (language: string) => string,
  ): string[] => [
    what,
    escapeMarkdown(label(base)),
    escapeMarkdown(label(lang)),
  ];
  for (const entry of doc.domains ?? []) {
    rows.push(
      both(`Domain ${code(entry.domain)}`, (language) =>
        domainLabel(model, entry.domain, language),
      ),
    );
  }
  const kinds = [...new Set((doc.relatives ?? []).map((item) => item.kind))];
  for (const kind of kinds) {
    rows.push(
      both(`Heading over relatives of kind ${code(kind)}`, (language) =>
        relationLabel(model, kind, language),
      ),
    );
  }
  for (const section of doc.sections ?? []) {
    rows.push(
      both(`Heading of the section ${code(section.kind)}`, (language) =>
        sectionTitle(model, section.kind, language),
      ),
    );
  }
  return rows;
}

/** The sentence of a claim in both languages, with what the language check noted. */
function sentenceRow(
  context: ReviewContext,
  view: StatementView,
  base: string,
  lang: string,
  tally: Tally,
): string[] | null {
  const { model } = context;
  const citable = view.citable;
  if (citable.kind !== "claim") return null;
  const here = link(code(citable.ref), `#${view.anchor}`);
  const original = citable.item.text[base];
  const translated = citable.item.text[lang];
  const left =
    original === undefined
      ? gap(languageName(model, base))
      : sentence(context, view.doc, original, base);
  const notes: string[] = [];
  let right: string;
  if (translated === undefined) {
    tally.gaps += 1;
    tally.notes.push(
      `${ICON.warn} ${here}: no ${escapeMarkdown(languageName(model, lang))} text`,
    );
    right = gap(languageName(model, lang));
  } else {
    right = sentence(context, view.doc, translated, lang);
    if (original !== undefined) {
      const pantheon = homePantheon(view.doc);
      const marksBase = marksOf(original, pantheon);
      const marksLang = marksOf(translated, pantheon);
      if (marksBase.join("\n") !== marksLang.join("\n")) {
        const list = (marks: string[]): string =>
          marks.length === 0 ? "none" : escapeMarkdown(marks.join("; "));
        notes.push(
          `${ICON.warn} Links and marks differ. ${escapeMarkdown(languageName(model, base))}: ${list(marksBase)}. ${escapeMarkdown(languageName(model, lang))}: ${list(marksLang)}.`,
        );
        tally.notes.push(
          `${ICON.warn} ${here}: links and marks differ between the two sentences`,
        );
      }
    }
  }
  for (const flag of flagsFor(
    statementFlags(citable),
    lang,
    model.defaultLanguage,
  )) {
    notes.push(flagWords(flag));
    if (flag.status === "open") {
      tally.notes.push(`${here}: ${flagWords(flag)}`);
    }
  }
  return [
    `${anchor(view.anchor)}${code(citable.ref)}`,
    left,
    notes.length === 0 ? right : `${right}<br><br>${notes.join("<br>")}`,
  ];
}

/**
 * The notes of the language check on what has no sentence row: a domain, a
 * symbol, a relative, and the file as a whole. Every one is printed, and the
 * open ones are listed at the top of the sheet.
 */
function otherNoteLines(
  views: readonly StatementView[],
  item: ContentFile,
  base: string,
  lang: string,
  tally: Tally,
): string[] {
  const lines: string[] = [];
  for (const view of views) {
    if (view.citable.kind === "claim") continue;
    const what = `${code(view.citable.ref)} (${escapeMarkdown(view.where)})`;
    const here = link(code(view.citable.ref), `#${view.anchor}`);
    flagsFor(statementFlags(view.citable), lang, base).forEach((flag, i) => {
      lines.push(
        `- ${i === 0 ? anchor(view.anchor) : ""}${what}: ${flagWords(flag)}`,
      );
      if (flag.status === "open") {
        tally.notes.push(`${here}: ${flagWords(flag)}`);
      }
    });
  }
  if (item.fileType === "quiz") {
    for (const question of questionsOf(item)) {
      for (const flag of flagsFor(question.item.flags, lang, base)) {
        const note = `Question ${code(question.ref)}: ${flagWords(flag)}`;
        lines.push(`- ${note}`);
        if (flag.status === "open") tally.notes.push(note);
      }
    }
  }
  // The record of an image prints its notes in the section of the image.
  if (item.fileType !== "image") {
    for (const flag of flagsFor(item.flags, lang, base)) {
      lines.push(`- The file as a whole: ${flagWords(flag)}`);
    }
  }
  return lines;
}

function sentenceTables(
  context: ReviewContext,
  views: readonly StatementView[],
  base: string,
  lang: string,
  tally: Tally,
  heading: string | null,
): string[] {
  const { model } = context;
  const header = [
    "",
    escapeMarkdown(languageName(model, base)),
    escapeMarkdown(languageName(model, lang)),
  ];
  const lines: string[] = [];
  const groups: { where: string; rows: string[][] }[] = [];
  for (const view of views) {
    const row = sentenceRow(context, view, base, lang, tally);
    if (row === null) continue;
    const last = groups[groups.length - 1];
    if (last !== undefined && last.where === view.where) last.rows.push(row);
    else groups.push({ where: view.where, rows: [row] });
  }
  for (const group of groups) {
    if (heading !== null) {
      lines.push(`${heading} ${escapeMarkdown(group.where)}`, "");
    }
    lines.push(...table(header, group.rows), "");
  }
  return lines;
}

// ---------------------------------------------------------------------------
// Citations and quotes

function citationRows(
  model: ContentModel,
  views: readonly StatementView[],
  extra: readonly CiteView[],
  base: string,
  lang: string,
  tally: Tally,
): string[][] {
  const seen = new Set<string>();
  const rows: string[][] = [];
  const cites = [...views.flatMap((view) => view.cites), ...extra];
  for (const view of cites) {
    const left = printedCitation(model, view.cite, base);
    const right = printedCitation(model, view.cite, lang);
    const key = `${left}\n${right}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (localise(view.cite.passage, lang) === undefined) tally.gaps += 1;
    rows.push([left, right]);
  }
  return rows;
}

interface ShownQuote {
  /** The statement the quote belongs to; null for the citation of an AI image. */
  statement: StatementView | null;
  cite: CiteView;
  quote: QuoteView;
}

function shownQuoteLines(
  context: ReviewContext,
  item: ShownQuote,
  lang: string,
  index: number,
  tally: Tally,
): string[] {
  const { model } = context;
  const name = escapeMarkdown(languageName(model, lang));
  const shown = item.quote.quote.shown?.[lang];
  if (shown === undefined) return [];
  const id = anchorId("quote", String(index));
  const owner =
    item.statement === null
      ? "the image"
      : link(code(item.statement.citable.ref), `#${item.statement.anchor}`);
  const { level, words } = lookupWords(item.cite, item.quote.lookup);
  if (level !== "ok") {
    tally.notes.push(
      `${ICON[level]} ${link(`quote ${index}`, `#${id}`)}: ${words}`,
    );
  }
  const stored = item.quote.quote.text;
  const lines = [
    `#### ${anchor(id)}Quote ${index}, on ${owner}`,
    "",
    `${printedCitation(model, item.cite.cite, lang)}<br>${citationFacts(item.cite)}`,
    "",
  ];
  if (shown.ours === true) {
    lines.push(
      `**Our own translation**, marked as ours on the page. The passage as the library has it:`,
      "",
      ...blockQuote(stored),
      "",
      `Shown on the ${name} page:`,
      "",
      ...blockQuote(shown.text ?? stored),
      "",
    );
  } else if (shown.text === undefined || shown.text === stored) {
    lines.push(
      `Shown on the ${name} page **as it stands** in the library's text:`,
      "",
      ...blockQuote(stored),
      "",
    );
  } else {
    const diff = diffWords(stored, shown.text);
    lines.push(
      `Shown **in other words than the library's text has**: modern spelling, a changed name in square brackets, or a recognition error corrected against the page image. The words that differ are bold.`,
      "",
      ...table(
        ["Form", "Text"],
        [
          ["Stored, as the scan's text has it", diffCell(diff.a)],
          [`Shown on the ${name} page`, diffCell(diff.b)],
        ],
      ),
      "",
    );
  }
  lines.push(`${ICON[level]} The stored passage: ${words}`, "");
  return lines;
}

// ---------------------------------------------------------------------------
// The sheet

/**
 * The review sheet of a file in a language other than the default one, as
 * Markdown. The same content and the same library give the same text.
 */
export function renderLanguageSheet(
  context: ReviewContext,
  doc: ContentFile,
  lang: string,
  commandRoot: string,
): string {
  const { model } = context;
  const base = model.defaultLanguage;
  const sheet = sheetPath(doc, lang);
  const name = languageName(model, lang);
  const baseName = languageName(model, base);
  const entries = carriedEntries(context, doc);
  const image = imageOf(model, doc);
  const docs: ContentFile[] = [doc, ...entries];
  if (image !== undefined && image !== doc) docs.push(image);
  const tally: Tally = { gaps: 0, notes: [] };
  const header = ["", escapeMarkdown(baseName), escapeMarkdown(name)];

  // The body first: it counts the gaps and collects the notes for the top.
  const body: string[] = [];
  const sections: { id: string; title: string }[] = [];
  const open = (id: string, title: string): void => {
    sections.push({ id, title });
    body.push(`## ${anchor(id)}${escapeMarkdown(title)}`, "");
  };
  const allViews: StatementView[] = [];
  /** The names, labels and sentences of one file, side by side. */
  const textsOf = (item: ContentFile, isMain: boolean): void => {
    const views = statementViews(context, item, base);
    allViews.push(...views);
    const names = nameRows(context, item, base, lang, tally);
    if (isMain && item.fileType !== "image") {
      open(
        "sec-names",
        item.fileType === "quiz" ? "Questions" : "Names and titles",
      );
    }
    if (names.length > 0) body.push(...table(header, names), "");
    if (item.fileType === "god-page" || item.fileType === "glossary") {
      const forms = [
        ...(item.original === undefined ? [] : [item.original]),
        ...(item.otherNames ?? []),
      ];
      if (forms.length > 0) {
        body.push(
          `The same in every language: ${forms.map((form) => nameForm(model, form)).join("; ")}.`,
          "",
        );
      }
    }
    const labels = dataLabelRows(model, item, base, lang);
    if (labels.length > 0) {
      body.push(
        "Labels the page takes from the data files. They are shared by all pages and are not part of this page's approval:",
        "",
        ...table(header, labels),
        "",
      );
    }
    const others = otherNoteLines(views, item, base, lang, tally);
    if (others.length > 0) {
      body.push(
        "Notes of the language check on names, labels and the file:",
        "",
        ...others,
        "",
      );
    }
    if (isMain && views.some((view) => view.citable.kind === "claim")) {
      open("sec-sentences", "Sentences");
    }
    body.push(
      ...sentenceTables(
        context,
        views,
        base,
        lang,
        tally,
        isMain ? "###" : null,
      ),
    );
  };
  textsOf(doc, true);
  // The entries are read now, so that their citations and quotes are in the
  // lists below; their rows are printed after the image.
  const ownLength = body.length;
  for (const entry of entries) {
    body.push(
      `### ${anchor(anchorId("g", entry.id))}${escapeMarkdown(docTitle(entry, base))} (${code(entry.key)})`,
      "",
      `- **State:** ${statesLine(model, entry)}`,
      "",
    );
    textsOf(entry, false);
  }
  const glossaryBody = body.splice(ownLength);

  const imageCites = (image?.ai?.cites ?? []).map((cite) =>
    citeView(context, cite),
  );
  const citations = citationRows(
    model,
    allViews,
    imageCites,
    base,
    lang,
    tally,
  );
  if (citations.length > 0) {
    open("sec-citations", "Citations");
    body.push(
      `Each citation of the page once, as the ${escapeMarkdown(baseName)} and the ${escapeMarkdown(name)} page print it.`,
      "",
      ...table([escapeMarkdown(baseName), escapeMarkdown(name)], citations),
      "",
    );
  }

  const quotes: ShownQuote[] = [
    ...allViews.flatMap((statement) =>
      statement.cites.flatMap((cite) =>
        cite.quotes.map((quote) => ({ statement, cite, quote })),
      ),
    ),
    ...imageCites.flatMap((cite) =>
      cite.quotes.map((quote) => ({ statement: null, cite, quote })),
    ),
  ];
  const shownHere = quotes.filter(
    (item) => item.quote.quote.shown?.[lang] !== undefined,
  );
  const onlyBase = quotes.filter(
    (item) =>
      item.quote.quote.shown?.[base] !== undefined &&
      item.quote.quote.shown[lang] === undefined,
  );
  if (shownHere.length > 0 || onlyBase.length > 0) {
    open("sec-quotes", `Quotes shown on the ${name} page`);
    shownHere.forEach((item, i) => {
      body.push(...shownQuoteLines(context, item, lang, i + 1, tally));
    });
    if (onlyBase.length > 0) {
      body.push(
        `Shown on the ${escapeMarkdown(baseName)} page and not on the ${escapeMarkdown(name)} page: ${onlyBase
          .map((item) =>
            item.statement === null
              ? "a quote on the image"
              : `a quote on ${link(code(item.statement.citable.ref), `#${item.statement.anchor}`)}`,
          )
          .join(", ")}.`,
        "",
      );
    }
  }

  if (image !== undefined) {
    open("sec-image", "Image");
    const file = `${model.contentDir}/images/${image.file}`;
    body.push(
      `- **Record:** ${code(image.key)}, ${link(code(image.sourceFile), linkToFile(context, sheet, image.sourceFile))}`,
      `- **State:** ${statesLine(model, image)}`,
      "",
    );
    if (image.fileSha256 !== null) {
      body.push(
        `<img src="${escapeAttribute(linkToFile(context, sheet, file))}" alt="${escapeAttribute(localise(image.alt, lang) ?? "")}" width="360">`,
        "",
      );
    }
    const both = (
      what: string,
      value: LangMap | LocalText | undefined,
    ): string[] => [
      what,
      plainCell(model, value, base, null),
      plainCell(model, value, lang, tally),
    ];
    const rows = [
      both("Title", image.title),
      both("Creator", image.creator),
      both("Date", image.date),
    ];
    if (image.institution !== undefined) {
      rows.push(both("Institution", image.institution));
    }
    rows.push(both("Credit", image.credit), both("Alt text", image.alt));
    body.push(...table(header, rows), "");
    if (image.aiGenerated) {
      body.push(
        `${ICON.warn} The image is **AI-generated**: the site labels it visibly in every language.`,
        "",
      );
    }
    for (const flag of flagsFor(image.flags, lang, base)) {
      body.push(flagWords(flag), "");
      if (flag.status === "open") tally.notes.push(flagWords(flag));
    }
    if (doc.fileType === "image") {
      body.push(
        `The full record is on the ${link(`${escapeMarkdown(baseName)} sheet`, linkToSheet(sheet, sheetPath(doc, base)))}.`,
        "",
      );
    }
  }

  if (entries.length > 0) {
    open("sec-glossary", "Glossary entries");
    body.push(
      "A glossary entry is reviewed with the page that first needs it. These entries are approved with this page; each has a file and a fingerprint of its own.",
      "",
      ...glossaryBody,
    );
  }

  // The top of the sheet.
  const notes: string[] = [];
  for (const item of docs) {
    const which = item === doc ? "" : ` (${code(item.key)})`;
    const problems = formatProblems(model, item);
    if (problems.length > 0) {
      notes.push(
        `${ICON.fail} **The format check reports ${plural(problems.length, "problem")}**${which}. Correct them before the review:<br>${problems.map((problem) => code(problem)).join("<br>")}`,
      );
    }
    if (!languagesOf(model, item).includes(lang)) {
      notes.push(
        `${ICON.warn} **Not written in ${escapeMarkdown(name)} yet**${which}: at least one text is missing, and nothing can be approved.`,
      );
    }
    const baseState = approvalState(model, item, base);
    if (baseState !== "approved") {
      notes.push(
        `${ICON.warn} **The ${escapeMarkdown(baseName)} text is not approved**${which}${baseState !== "none" ? `: ${approvalText(model, item, base).replace(`${ICON.warn} `, "")}` : ""}. The ${escapeMarkdown(name)} text is translated from the approved ${escapeMarkdown(baseName)} text, so that one comes first.`,
      );
    }
    const fault = approvalFault(model, item, lang, which);
    if (fault !== null) notes.push(fault);
    for (const flag of flagsFor(item.flags, lang, base)) {
      if (flag.status === "open") notes.push(`${flagWords(flag)}${which}`);
    }
  }
  if (tally.gaps > 0) {
    notes.push(
      `${ICON.warn} **${plural(tally.gaps, "text")} without a ${escapeMarkdown(name)} form**: each is marked "no ${escapeMarkdown(name)} text" below.`,
    );
  }
  if (citations.length > 0 && citationWords(model, lang).from !== lang) {
    notes.push(
      `${ICON.warn} **The site has no interface texts in ${escapeMarkdown(name)} yet**: the citations below print the words for "translated by" and "our translation" in another language. They are not part of this file.`,
    );
  }
  notes.push(...tally.notes);
  const baseApproved = approvalState(model, doc, base) === "approved";
  const flags = [
    ...flagsFor(doc.flags, lang, base),
    ...allViews.flatMap((view) =>
      flagsFor(statementFlags(view.citable), lang, base),
    ),
  ];
  const sentences = allViews.filter(
    (view) => view.citable.kind === "claim",
  ).length;

  const out: string[] = [
    GENERATED_NOTE,
    "",
    `# ${escapeMarkdown(docTitle(doc, base))}: language review (${escapeMarkdown(name)})`,
    "",
    ...noticeBlock(context),
    `This sheet is the record of the language check of the **${escapeMarkdown(name)}** text. That check covers **language and name forms only**: the claims and their passages are on the ${link(`${escapeMarkdown(baseName)} sheet`, linkToSheet(sheet, sheetPath(doc, base)))}. Each row sets the ${escapeMarkdown(baseName)} text beside its translation. The sheet records no approval: ${link("how a text is approved", "#approval")}.`,
    "",
    `- **File:** ${code(doc.key)}, ${link(code(doc.sourceFile), linkToFile(context, sheet, doc.sourceFile))}`,
    `- **${escapeMarkdown(baseName)} text, which must be approved first:** ${baseApproved ? ICON.ok : ICON.warn} ${approvalText(model, doc, base).replace(`${ICON.warn} `, "")}`,
    `- **State:** ${statesLine(model, doc)}`,
    `- **Language check of this very text:** ${stampText(doc, lang)}`,
    `- **Sentences:** ${sentences} · **texts without a ${escapeMarkdown(name)} form:** ${tally.gaps}`,
    `- **Notes of the language check:** ${flags.filter((flag) => flag.status === "open").length} open · ${flags.filter((flag) => flag.status === "resolved").length} answered`,
    `- **Quotes shown on the ${escapeMarkdown(name)} page:** ${shownHere.length}`,
    `- **Fingerprint of the ${escapeMarkdown(name)} text:** ${languagesOf(model, doc).includes(lang) ? code(fingerprint(doc, lang)) : "none: the file is not written in this language yet"}`,
    "",
    `## ${anchor("contents")}Contents`,
    "",
    `- ${link("Needs attention", "#attention")} (${notes.length})`,
    ...sections.map(
      (section) => `- ${link(escapeMarkdown(section.title), `#${section.id}`)}`,
    ),
    `- ${link("Approval", "#approval")}`,
    `- ${link("Legend", "#legend")}`,
    "",
    `## ${anchor("attention")}Needs attention`,
    "",
  ];
  if (notes.length === 0) {
    out.push("Nothing on this sheet is marked for attention.", "");
  } else {
    out.push(...notes.map((note) => `- ${note}`), "");
  }
  out.push(
    ...body,
    ...approvalSection(context, docs, lang, commandRoot),
    ...legendSection(model, "language", lang),
  );
  return finish(out);
}
