// What a page shows, worked out from the content before any template runs:
// the sentences with their links resolved, the source notes numbered in the
// order of the page, the quotes with their citations, and what keeps the
// page off the public site.
//
// The templates only print these values. So the rules that matter are here
// and can be tested without a build (tests/unit/site-views.test.ts):
//
//   - every reference goes through the loader's `resolveInline` or
//     `resolveRef` with the visibility of the build, so a page that may not
//     be shown is never linked to: its name stays plain text;
//   - every citation of every statement is in a numbered note;
//   - a released build never prints a file that is not ready (`showable`).

import {
  citationParts,
  citationTitles,
  formatCitation,
  isOurTranslation,
  languagesOf,
  parseInline,
  pathOf,
  resolveInline,
  resolveRef,
  restsOnOurTranslation,
  shownQuotes,
  templateStatus,
  textSites,
} from "../../tools/lib/content.ts";
import type {
  Citation,
  CitationParts,
  CitationWords,
  Claim,
  ContentFile,
  ContentModel,
  LoadedGlossaryEntry,
  LoadedGodPage,
  LoadedImage,
  LoadedPlainPage,
  NameForm,
  RefTarget,
  ResolvedNode,
} from "../../tools/lib/content.ts";
import type { ServedImage } from "../../tools/lib/images.ts";
import type { SiteState } from "../../tools/lib/site.ts";
import { fillIn } from "../../tools/lib/sources-page.ts";
import type { SourcesPage } from "../../tools/lib/sources-page.ts";
import type { SourcesView } from "../../tools/lib/sources-view.ts";
import { imageOf, isReady, shortfalls, visibility } from "./visibility.ts";
import type { Shortfall, Visibility } from "./visibility.ts";

// ---------------------------------------------------------------------------
// Citations, notes, quotes

/** A piece of a printed citation; `title` marks the title of a work. */
export interface CitationSegment {
  readonly text: string;
  readonly title: boolean;
  /** The language of the words, when it is not the one of the page. */
  readonly lang?: string;
  /**
   * The words `text` begins with that are in `lang`, when the rest of it is in
   * the language of the page: "The Gods of the Egyptians" of "…, t. 1".
   */
  readonly words?: string;
}

/** The languages of the names in a citation that are not in the page's own. */
export interface TitleLanguages {
  readonly title?: string;
  readonly work?: string;
  /** The first words of the work, when they alone are in its language. */
  readonly workWords?: string;
}

/**
 * In which language a page prints the title of a source and the name of the
 * work in it, where that is not its own: a screen reader then says "The
 * Fooling of Gylfe" on a Polish page with an English voice.
 *
 * - A title has the language that the page of the sources marks it with.
 * - A name of a work that the data gives in the same words for every language
 *   of the site was not translated: it is in the language of the book.
 * - A name that is such a title with a volume or a translator after it ("The
 *   Gods of the Egyptians, t. 1") has the language in the words of the title.
 *
 * What neither rule knows stays unmarked.
 */
export function titleLanguages(
  model: ContentModel,
  parts: CitationParts,
  lang: string,
): TitleLanguages {
  const page = model.sourcesPage;
  if (page === null) return {};
  const sources =
    page.views[lang]?.groups.flatMap((group) => group.sources) ?? [];
  const marked = sources
    .find((source) => source.id === parts.source)
    ?.work.find((piece) => piece.title && piece.text === parts.title)?.lang;
  const names = Object.values(
    model.sourceLabels.find((item) => item.id === parts.source)?.works ?? {},
  ).map((work) => new Set(Object.values(work.title)));
  const untranslated =
    parts.title !== undefined &&
    parts.work !== undefined &&
    names.some((all) => all.size === 1 && all.has(parts.work ?? ""));
  const written = page.tables.sources.find((item) => item.id === parts.source);
  // Of a book in two languages it cannot be told which one a name is in.
  const own = untranslated
    ? page.languages[written?.language ?? ""]?.tag
    : undefined;
  // The introduction of one book can be cited under the name of another
  // source, so the titles of all are looked at.
  const { work } = parts;
  const begins =
    own !== undefined || work === undefined
      ? undefined
      : sources
          .flatMap((source) => source.work)
          .find(
            ({ title, text, lang: tag }) =>
              title &&
              tag !== undefined &&
              tag !== lang &&
              (work === text ||
                work.startsWith(`${text}, `) ||
                work.startsWith(`${text} (`)),
          );
  if (begins?.lang !== undefined) {
    return {
      ...(marked === undefined || marked === lang ? {} : { title: marked }),
      work: begins.lang,
      ...(begins.text === work ? {} : { workWords: begins.text }),
    };
  }
  return {
    ...(marked === undefined || marked === lang ? {} : { title: marked }),
    ...(own === undefined || own === lang ? {} : { work: own }),
  };
}

/**
 * A citation in pieces, so that a template can mark the titles of works. It
 * is the loader's `formatCitation` read back: a test proves that the pieces,
 * with `*` around the titles, are that function's line, whatever the parts.
 * The name of a part of a book is no title of a work and stays plain text.
 */
export function citationSegments(
  parts: CitationParts,
  words: CitationWords,
  languages: TitleLanguages = {},
  remark?: string,
): CitationSegment[] {
  const line = formatCitation(parts, words, remark);
  const titles = citationTitles(parts)
    .map((title, index) =>
      index === 0 && parts.title !== undefined
        ? { ...title, lang: languages.title, words: undefined }
        : { ...title, lang: languages.work, words: languages.workWords },
    )
    .filter((title) => title.marked || title.lang !== undefined);
  const segments: CitationSegment[] = [];
  let rest = line;
  for (const { text: title, marked: isTitle, lang, words: own } of titles) {
    const marked = isTitle ? `*${title}*` : title;
    const at = rest.indexOf(marked);
    if (at < 0) {
      throw new Error(
        `The citation "${line}" does not hold the title "${title}" as expected`,
      );
    }
    if (at > 0) segments.push({ text: rest.slice(0, at), title: false });
    segments.push({
      text: title,
      title: isTitle,
      ...(lang === undefined ? {} : { lang }),
      ...(own === undefined ? {} : { words: own }),
    });
    rest = rest.slice(at + marked.length);
  }
  if (rest !== "") segments.push({ text: rest, title: false });
  return segments;
}

/** A quote that the page prints, with the passage it is from. */
export interface QuoteView {
  readonly text: string;
  /**
   * The lines of the quote: several for verse, one for prose. Only the words
   * a file writes for the page (`shown.<language>.text`) have lines; the line
   * breaks of a stored passage are those of the scan and mean nothing.
   */
  readonly lines: readonly string[];
  /** True for our own translation, which the citation marks as ours. */
  readonly ours: boolean;
  readonly citation: readonly CitationSegment[];
}

/** The lines of a text written for the page; a text of one line stays as it is. */
export function verseLines(text: string): string[] {
  const lines = text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "");
  return lines.length > 1 ? lines : [text];
}

/** A numbered note: the citations of one statement. */
export interface NoteView {
  readonly number: number;
  /** The id of the note in the page. */
  readonly id: string;
  /** The id of the mark in the text that leads to the note. */
  readonly markId: string;
  readonly citations: readonly (readonly CitationSegment[])[];
  /** True when the statement rests only on sources we translate ourselves. */
  readonly ourTranslation: boolean;
  /** Shown quotes of a statement that is not a sentence (a domain, a symbol, a relative, a name). */
  readonly quotes: readonly QuoteView[];
}

export interface SentenceView {
  /** The id of the claim in its file. */
  readonly id: string;
  readonly nodes: readonly ResolvedNode[];
  readonly note: NoteView | null;
}

/** The sentences of one list of claims, and the quotes they show. */
export interface ClaimsView {
  readonly sentences: readonly SentenceView[];
  readonly quotes: readonly QuoteView[];
}

/** A file on a page that is not ready for the public site, and why. */
export interface DraftNotice {
  readonly key: string;
  /** The name of the file in the language of the page. */
  readonly title: string;
  readonly shortfalls: readonly Shortfall[];
}

/** The words the notes and the quotes of a page are printed with. */
export interface NoteWords extends CitationWords {
  /** The mark of what rests on sources we translate ourselves. */
  readonly ourTranslation: string;
  /** The mark of a quote we translated, though its source is a translation. */
  readonly ourQuote: string;
}

export interface ViewOptions {
  readonly model: ContentModel;
  readonly state: SiteState;
  readonly lang: string;
  /** The words around citations, in the language of the page. */
  readonly words: NoteWords;
  /** The files the build has of every image it shows, by the id of the image. */
  readonly images: ReadonlyMap<string, ServedImage>;
}

/** Works through one page: resolves references and numbers the notes. */
export class PageBuilder {
  readonly model: ContentModel;
  readonly state: SiteState;
  readonly lang: string;
  readonly images: ViewOptions["images"];
  readonly isVisible: Visibility;
  readonly notes: NoteView[] = [];
  readonly drafts: DraftNotice[] = [];
  private readonly words: NoteWords;

  constructor(options: ViewOptions) {
    this.model = options.model;
    this.state = options.state;
    this.lang = options.lang;
    this.images = options.images;
    this.words = options.words;
    this.isVisible = visibility(options.model, options.state);
  }

  /**
   * Every file a page prints passes here. A build may print only what it may
   * show; the draft build then records what keeps the file off the public
   * site, for the banner.
   */
  showable(doc: ContentFile, title: string): void {
    const lacking = shortfalls(this.model, doc);
    if (this.state !== "draft") {
      if (this.state !== "released" || !isReady(this.model, doc)) {
        throw new Error(
          `${doc.key} is not ready for the public site, and the ${this.state} build would print it`,
        );
      }
      return;
    }
    if (lacking.length > 0) {
      this.drafts.push({ key: doc.key, title, shortfalls: lacking });
    }
  }

  private citation(cite: Citation, remark?: string): CitationSegment[] {
    const parts = citationParts(this.model, cite, this.lang);
    return citationSegments(
      parts,
      this.words,
      titleLanguages(this.model, parts, this.lang),
      remark,
    );
  }

  /**
   * The citations in one line, for a place where they stand in the text: as in
   * the notes, but without the translators, and the passages of one book after
   * its title.
   */
  shortCitations(cites: readonly Citation[]): CitationSegment[] {
    const line: CitationSegment[] = [];
    let before = "";
    for (const cite of cites) {
      const parts = citationParts(this.model, cite, this.lang);
      delete parts.translator;
      delete parts.language;
      const book = JSON.stringify([parts.source, parts.work]);
      if (book === before) {
        line.push({ text: `, ${parts.passage}`, title: false });
        continue;
      }
      if (before !== "") line.push({ text: "; ", title: false });
      before = book;
      line.push(
        ...citationSegments(
          parts,
          this.words,
          titleLanguages(this.model, parts, this.lang),
        ),
      );
    }
    return line;
  }

  /** How a quote in our own translation is marked, beside its citation. */
  private markOfOurs(cite: Citation): string {
    return isOurTranslation(this.model, cite.source)
      ? this.words.ourTranslation
      : this.words.ourQuote;
  }

  private quotesOf(cites: readonly Citation[] | undefined): QuoteView[] {
    const quotes: QuoteView[] = [];
    for (const cite of cites ?? []) {
      const written = (cite.quotes ?? [])
        .map((quote) => quote.shown?.[this.lang])
        .filter((shown) => shown !== undefined);
      shownQuotes(cite, this.lang).forEach((quote, i) => {
        quotes.push({
          ...quote,
          lines:
            written[i]?.text === undefined
              ? [quote.text]
              : verseLines(quote.text),
          citation: this.citation(
            cite,
            quote.ours ? this.markOfOurs(cite) : undefined,
          ),
        });
      });
    }
    return quotes;
  }

  /** The note of a statement; null when it has no citation. */
  note(
    cites: readonly Citation[] | undefined,
    withQuotes: boolean,
  ): NoteView | null {
    if (cites === undefined || cites.length === 0) return null;
    const number = this.notes.length + 1;
    const note: NoteView = {
      number,
      // With a "_", so that no id of the content (a glossary entry is the
      // fragment of its address) can be the same.
      id: `note_${number}`,
      markId: `note_mark_${number}`,
      citations: cites.map((cite) => this.citation(cite)),
      ourTranslation: restsOnOurTranslation(this.model, cites),
      quotes: withQuotes ? this.quotesOf(cites) : [],
    };
    this.notes.push(note);
    return note;
  }

  inline(text: string, pantheon: string | null): ResolvedNode[] {
    return resolveInline(this.model, text, {
      lang: this.lang,
      pantheon,
      isVisible: this.isVisible,
    });
  }

  /** The site path a reference leads to; null when its words stay plain. */
  link(target: string, pantheon: string | null): string | null {
    const link = resolveRef(this.model, target, {
      lang: this.lang,
      pantheon,
      isVisible: this.isVisible,
    });
    return link === null ? null : link.href;
  }

  claims(claims: readonly Claim[], pantheon: string | null): ClaimsView {
    const sentences: SentenceView[] = [];
    const quotes: QuoteView[] = [];
    for (const claim of claims) {
      sentences.push({
        id: claim.id,
        nodes: this.inline(this.text(claim.text), pantheon),
        note: this.note(claim.cites, false),
      });
      quotes.push(...this.quotesOf(claim.cites));
    }
    return { sentences, quotes };
  }

  /** A text in the language of the page. The format check has made sure it is there. */
  text(value: Readonly<Record<string, string>> | string): string {
    const text = typeof value === "string" ? value : value[this.lang];
    if (text === undefined) {
      throw new Error(`A text has no "${this.lang}" version`);
    }
    return text;
  }

  name(form: NameForm): NameView {
    const label =
      this.model.foreignLanguages.find((item) => item.id === form.lang)?.label[
        this.lang
      ] ??
      // A language of the site: "Polish" on an English page, not "Polski".
      (this.model.languages.some((item) => item.code === form.lang)
        ? new Intl.DisplayNames([this.lang], { type: "language" }).of(form.lang)
        : undefined);
    return {
      text: form.text,
      lang: form.lang,
      ...(label === undefined ? {} : { language: label }),
      note: this.note(form.cites, true),
    };
  }
}

// ---------------------------------------------------------------------------
// God page and group page

/** A part of the page template: filled, marked as not known from the sources, or still missing. */
export type Part<T> =
  | { readonly state: "filled"; readonly value: T }
  | { readonly state: "not-known" }
  | { readonly state: "missing" };

export interface NameView {
  readonly text: string;
  /** The language tag of the form, for the `lang` attribute. */
  readonly lang: string;
  /** The name of that language in the language of the page, when the data has it. */
  readonly language?: string;
  readonly note: NoteView | null;
}

export interface LabelledView {
  readonly id: string;
  readonly label: string;
  /** The site path of the glossary entry of a symbol; null for a plain label. */
  readonly link: string | null;
  readonly note: NoteView | null;
}

export interface RelativeView {
  readonly id: string;
  readonly name: string;
  /** The site path of the relative's page or entry; null for a plain name. */
  readonly link: string | null;
  /** The variant this relation belongs to; null for the main version. */
  readonly variant: {
    readonly id: string;
    readonly title: string | null;
  } | null;
  readonly note: NoteView | null;
}

export interface RelativeGroupView {
  readonly kind: string;
  readonly label: string;
  readonly relatives: readonly RelativeView[];
}

export interface TitledClaimsView {
  readonly id: string;
  readonly title: string | null;
  readonly claims: ClaimsView;
}

export interface SectionView {
  readonly kind: string;
  readonly title: string;
  readonly part: Part<ClaimsView>;
}

export interface ImageView {
  /** The site path of the largest file of the image. */
  readonly src: string;
  /** Every file of the image with its width in pixels; empty when there is one only. */
  readonly versions: readonly {
    readonly path: string;
    readonly width: number;
  }[];
  /** The size the page gives the image where it has the room, in CSS pixels. */
  readonly width: number;
  readonly height: number;
  /** How wide the image is shown, for the `sizes` attribute. */
  readonly sizes: string;
  readonly alt: string;
  readonly title: string;
  readonly creator: string;
  readonly date: string;
  readonly credit: string;
  readonly institution: string | null;
  /** The page of the holding institution; null for an AI-generated image. */
  readonly origin: string | null;
  readonly licence: { readonly label: string; readonly url: string | null };
  readonly aiGenerated: boolean;
  /** The passages an AI-generated image was made from. */
  readonly note: NoteView | null;
}

export interface GodView {
  readonly name: string;
  /** The first sentence of the summary, without links and marks, for the head of the page. */
  readonly description: string | undefined;
  /** True when the name needs a smaller size to fit (`isLongName`). */
  readonly longName: boolean;
  readonly group: boolean;
  readonly pantheon: {
    readonly id: string;
    readonly name: string;
    readonly path: string | null;
  };
  readonly original: Part<NameView>;
  readonly otherNames: Part<readonly NameView[]>;
  readonly domains: Part<readonly LabelledView[]>;
  readonly symbols: Part<readonly LabelledView[]>;
  readonly relatives: Part<readonly RelativeGroupView[]>;
  readonly summary: ClaimsView;
  readonly myths: Part<readonly TitledClaimsView[]>;
  readonly variants: Part<readonly TitledClaimsView[]>;
  readonly sections: readonly SectionView[];
  readonly image: Part<ImageView>;
  readonly notes: readonly NoteView[];
  readonly drafts: readonly DraftNotice[];
}

/**
 * True for a name with a word of more than six letters. Set in the largest
 * size such a word is wider than a phone, so the styles give it a size that
 * follows the room there is (`.long-name`).
 */
export function isLongName(name: string): boolean {
  return name.split(/[\s-]+/u).some((word) => [...word].length > 6);
}

/** The site path of an image file. Image files have one address for every language. */
export function imagePath(name: string): string {
  return `/images/${name}`;
}

/** The height of the tallest artwork: 40rem in design.css, in CSS pixels. */
const TALLEST = 640;

/**
 * The size of an artwork on the page before the width of its column limits
 * it: its own, or smaller if it would be taller than the design allows. The
 * browser gets it as `width` and `height`, so it keeps the right place free
 * while the file loads.
 */
export function shownSize(size: { width: number; height: number }): {
  width: number;
  height: number;
} {
  const scale = Math.min(1, TALLEST / size.height);
  return {
    width: Math.max(1, Math.round(size.width * scale)),
    height: Math.max(1, Math.round(size.height * scale)),
  };
}

/**
 * How wide design.css shows an artwork, from which the browser picks a file:
 * on a desktop the column of 27rem, below that 28rem or the width of the
 * window without the margins of the page (3rem), each without the white
 * mount (1.5rem). Never wider than `shownSize`. A test in
 * tests/browser/design/ compares it with the width on the page.
 */
export function imageSizes(width: number): string {
  return [
    `(min-width: 60rem) min(25.5rem, ${width}px)`,
    `(min-width: 31rem) min(26.5rem, ${width}px)`,
    `min(100vw - 4.5rem, ${width}px)`,
  ].join(", ");
}

function imageView(builder: PageBuilder, image: LoadedImage): ImageView {
  const licence = builder.model.licences.find(
    (item) => item.id === image.licence,
  );
  const served = builder.images.get(image.id);
  const largest = served?.files.at(-1);
  if (served === undefined || largest === undefined) {
    throw new Error(`${image.key}: the build has no file of this image`);
  }
  const size = shownSize(served);
  return {
    src: imagePath(largest.name),
    versions:
      served.files.length < 2
        ? []
        : served.files.map((file) => ({
            path: imagePath(file.name),
            width: file.width,
          })),
    ...size,
    sizes: imageSizes(size.width),
    alt: builder.text(image.alt),
    title: builder.text(image.title),
    creator: builder.text(image.creator),
    date: builder.text(image.date),
    credit: builder.text(image.credit),
    institution:
      image.institution === undefined ? null : builder.text(image.institution),
    origin: image.origin ?? null,
    licence: {
      label:
        licence === undefined ? image.licence : builder.text(licence.label),
      url: licence?.url ?? null,
    },
    aiGenerated: image.aiGenerated,
    note: builder.note(image.ai?.cites, true),
  };
}

export function godView(doc: LoadedGodPage, options: ViewOptions): GodView {
  const builder = new PageBuilder(options);
  const { model, lang } = options;
  const name = builder.text(doc.name);
  // The page prints its image too, so the image must be showable with it;
  // `shortfalls` of the page already lists what the image lacks.
  builder.showable(doc, name);

  const status = new Map(
    templateStatus(model, doc).map((item) => [item.field, item.state]),
  );
  const part = <T>(field: string, value: () => T): Part<T> => {
    const state = status.get(field) ?? "filled";
    return state === "filled" ? { state, value: value() } : { state };
  };

  const pantheon = model.pantheons.find((item) => item.id === doc.pantheon);
  const variantTitle = (id: string): string | null => {
    const title = (doc.variants ?? []).find((item) => item.id === id)?.title;
    return title === undefined ? null : builder.text(title);
  };

  // In the order of the page, which is the order of the notes.
  const original = part("original", () =>
    builder.name(doc.original as NameForm),
  );

  const record = imageOf(model, doc);
  const image: Part<ImageView> =
    record === undefined
      ? { state: status.get("image") === "not-known" ? "not-known" : "missing" }
      : { state: "filled", value: imageView(builder, record) };

  const summary = builder.claims(doc.summary, doc.pantheon);

  const domains = part("domains", () =>
    (doc.domains ?? []).map((entry) => {
      const domain = model.domains.find((item) => item.id === entry.domain);
      return {
        id: entry.domain,
        label: domain === undefined ? entry.domain : builder.text(domain.label),
        link: null,
        note: builder.note(entry.cites, true),
      };
    }),
  );
  const symbols = part("symbols", () =>
    (doc.symbols ?? []).map((entry) => ({
      id: entry.id,
      label: builder.text(entry.name),
      link:
        entry.ref === undefined ? null : builder.link(entry.ref, doc.pantheon),
      note: builder.note(entry.cites, true),
    })),
  );
  const otherNames = part("otherNames", () =>
    (doc.otherNames ?? []).map((form) => builder.name(form)),
  );
  const relatives = part("relatives", () => {
    const groups: {
      kind: string;
      label: string;
      relatives: RelativeView[];
    }[] = [];
    for (const kind of model.relations) {
      const members = (doc.relatives ?? []).filter(
        (entry) => entry.kind === kind.id,
      );
      if (members.length === 0) continue;
      groups.push({
        kind: kind.id,
        label: builder.text(kind.label),
        relatives: members.map((entry) => ({
          id: entry.id,
          name: builder.text(entry.name),
          link:
            entry.ref === undefined
              ? null
              : builder.link(entry.ref, doc.pantheon),
          variant:
            entry.variant === undefined
              ? null
              : { id: entry.variant, title: variantTitle(entry.variant) },
          note: builder.note(entry.cites, true),
        })),
      });
    }
    return groups;
  });
  const myths = part("myths", () =>
    (doc.myths ?? []).map((myth) => ({
      id: myth.id,
      title: builder.text(myth.title),
      claims: builder.claims(myth.claims, doc.pantheon),
    })),
  );
  const variants = part("variants", () =>
    (doc.variants ?? []).map((variant) => ({
      id: variant.id,
      title: variantTitle(variant.id),
      claims: builder.claims(variant.claims, doc.pantheon),
    })),
  );

  // The sections of the pantheon's template first, then any other the page has.
  const kinds = [
    ...(pantheon?.sections ?? []),
    ...(doc.sections ?? [])
      .map((section) => section.kind)
      .filter((kind) => !(pantheon?.sections ?? []).includes(kind)),
  ];
  const sections = kinds.map((kind): SectionView => {
    const title = model.sectionKinds.find((item) => item.id === kind)?.title;
    return {
      kind,
      title: title === undefined ? kind : builder.text(title),
      part: part(kind, () =>
        builder.claims(
          (doc.sections ?? []).find((section) => section.kind === kind)
            ?.claims ?? [],
          doc.pantheon,
        ),
      ),
    };
  });

  const opening = summary.sentences[0]?.nodes.map((node) => node.text).join("");

  return {
    name,
    description: opening?.replace(/\s+/gu, " ").trim(),
    longName: isLongName(name),
    group: doc.type === "group",
    pantheon: {
      id: doc.pantheon,
      name:
        pantheon === undefined
          ? doc.pantheon
          : builder.text(pantheon.mythology),
      path: `/${lang}/${doc.pantheon}/`,
    },
    original,
    otherNames,
    domains,
    symbols,
    relatives,
    summary,
    myths,
    variants,
    sections,
    image,
    notes: builder.notes,
    drafts: builder.drafts,
  };
}

// ---------------------------------------------------------------------------
// Plain pages

export type BlockView =
  | { readonly type: "heading"; readonly text: string }
  | { readonly type: "paragraph"; readonly claims: ClaimsView }
  | { readonly type: "list"; readonly claims: ClaimsView };

export interface PlainView {
  readonly title: string;
  readonly blocks: readonly BlockView[];
  readonly notes: readonly NoteView[];
  readonly drafts: readonly DraftNotice[];
}

function blocksOf(builder: PageBuilder, doc: LoadedPlainPage): BlockView[] {
  const pantheon = doc.pantheon ?? null;
  return doc.body.map((block): BlockView => {
    if (block.type === "heading") {
      return { type: "heading", text: builder.text(block.text ?? {}) };
    }
    return {
      type: block.type,
      claims: builder.claims(block.claims ?? [], pantheon),
    };
  });
}

/** A plain page, or the page that introduces a pantheon, or the home page of the content. */
export function plainView(
  doc: LoadedPlainPage | null,
  options: ViewOptions,
): PlainView | null {
  if (doc === null) return null;
  const builder = new PageBuilder(options);
  const title = builder.text(doc.title);
  builder.showable(doc, title);
  return {
    title,
    blocks: blocksOf(builder, doc),
    notes: builder.notes,
    drafts: builder.drafts,
  };
}

// ---------------------------------------------------------------------------
// The page of the sources

export interface SourcesPageView extends SourcesView {
  readonly title: string;
  readonly drafts: readonly DraftNotice[];
}

/** `died` is the interface text that says when a person died: "died {year}". */
export function sourcesPageView(
  doc: SourcesPage,
  options: ViewOptions,
  words: { readonly died: string },
): SourcesPageView {
  const builder = new PageBuilder(options);
  const title = builder.text(doc.title);
  builder.showable(doc, title);
  const view = doc.views[options.lang];
  if (view === undefined) {
    throw new Error(`${doc.key} has no "${options.lang}" version`);
  }
  return {
    ...view,
    title,
    groups: view.groups.map((group) => ({
      ...group,
      sources: group.sources.map((source) => ({
        ...source,
        translator: source.translator.replace(
          /\((\d{4})\)/g,
          (_, year: string) => `(${fillIn(words.died, { year })})`,
        ),
      })),
    })),
    drafts: builder.drafts,
  };
}

// ---------------------------------------------------------------------------
// Lists

export interface ListedPage {
  readonly name: string;
  readonly path: string;
  readonly group: boolean;
  /** True when the page is not ready for the public site (draft build only). */
  readonly draft: boolean;
  /** The id of its pantheon. */
  readonly pantheon: string;
  readonly original: { readonly text: string; readonly lang: string } | null;
  /** Its domains; their sources are on its page. */
  readonly domains: readonly { readonly id: string; readonly label: string }[];
  /** The smallest file of its artwork; null when it has none. */
  readonly image: {
    readonly src: string;
    readonly width: number;
    readonly height: number;
    readonly aiGenerated: boolean;
  } | null;
}

/** The artwork of a page in a list: the smallest file, whole. */
export function listedImage(
  builder: PageBuilder,
  doc: LoadedGodPage,
): ListedPage["image"] {
  const image = imageOf(builder.model, doc);
  if (image === undefined) return null;
  const served = builder.images.get(image.id);
  const smallest = served?.files[0];
  if (served === undefined || smallest === undefined) {
    throw new Error(`${image.key}: the build has no file of this image`);
  }
  return {
    src: imagePath(smallest.name),
    width: smallest.width,
    height: Math.round((served.height * smallest.width) / served.width),
    aiGenerated: image.aiGenerated,
  };
}

/** The pages of a list, each with its address and what a list shows of it. */
export function listedPages(
  pages: readonly LoadedGodPage[],
  options: ViewOptions,
): ListedPage[] {
  const builder = new PageBuilder(options);
  return pages.map((doc) => {
    const name = builder.text(doc.name);
    builder.showable(doc, name);
    return {
      name,
      path: `/${options.lang}/${doc.pantheon}/${doc.id}/`,
      group: doc.type === "group",
      draft: !isReady(options.model, doc),
      pantheon: doc.pantheon,
      original:
        doc.original === undefined
          ? null
          : { text: doc.original.text, lang: doc.original.lang },
      domains: (doc.domains ?? []).map(({ domain }) => {
        const label = options.model.domains.find(
          (item) => item.id === domain,
        )?.label;
        return {
          id: domain,
          label: label === undefined ? domain : builder.text(label),
        };
      }),
      image: listedImage(builder, doc),
    };
  });
}

// ---------------------------------------------------------------------------
// Glossary

export interface GlossaryEntryView {
  /** The id of the entry: the fragment of its address. */
  readonly id: string;
  readonly term: string;
  /** The kind of thing it is, in the language of the page. */
  readonly kind: string;
  readonly original: NameView | null;
  readonly otherNames: readonly NameView[];
  /** The mythologies whose stories mention it, by name. */
  readonly pantheons: readonly string[];
  readonly claims: ClaimsView;
  /** The pages of this build that lead to the entry, and the entries that do. */
  readonly usedOn: readonly UseView[];
  readonly usedIn: readonly UseView[];
  /** What keeps the entry off the public site; null when it is ready. */
  readonly draft: DraftNotice | null;
}

/** A page or an entry that leads to an entry. */
export interface UseView {
  readonly title: string;
  /** Site path of the page; for an entry, with its fragment. */
  readonly path: string;
}

/** The references of a file in one language: in its sentences, symbols and relatives. */
function refsOf(doc: ContentFile, lang: string): (RefTarget | string)[] {
  const refs: (RefTarget | string)[] = textSites(doc)
    .filter((site) => site.rich)
    .flatMap(({ value }) => {
      const text = typeof value === "string" ? value : value[lang];
      return text === undefined ? [] : parseInline(text).nodes;
    })
    .flatMap((node) => (node.type === "ref" ? [node.target] : []));
  if (doc.fileType === "god-page") {
    for (const { ref } of [...(doc.symbols ?? []), ...(doc.relatives ?? [])]) {
      if (ref !== undefined) refs.push(ref);
    }
  }
  return refs;
}

/**
 * What leads to each entry of the glossary, by the key of the entry. Every
 * reference is resolved as the page that holds it resolves it, so a page
 * stands here exactly when it is in the build and shows the link. Pages come
 * in the order of the pantheons, then by title; then the plain pages; the
 * entries by their term.
 */
function glossaryUses(
  options: ViewOptions,
): Map<string, { usedOn: UseView[]; usedIn: UseView[] }> {
  const { model, lang } = options;
  const isVisible = visibility(model, options.state);
  const compare = new Intl.Collator(lang).compare;
  const orderOf = (doc: ContentFile): number =>
    doc.fileType === "god-page"
      ? (model.pantheons.find((item) => item.id === doc.pantheon)?.order ?? 0)
      : Number.POSITIVE_INFINITY;
  const docs = [
    ...model.gods.values(),
    ...model.plainPages.values(),
    ...model.glossary.values(),
  ]
    .filter(
      (doc) => languagesOf(model, doc).includes(lang) && isVisible(doc, lang),
    )
    .map((doc) => ({
      doc,
      order: orderOf(doc),
      title: titleOf(model, doc, lang),
      path: pathOf(doc, lang),
    }))
    .sort(
      (a, b) =>
        (a.order === b.order ? 0 : a.order - b.order) ||
        compare(a.title, b.title),
    );
  const uses = new Map<string, { usedOn: UseView[]; usedIn: UseView[] }>();
  for (const { doc, title, path } of docs) {
    // A page without an address ("not found") cannot be led to.
    if (path === null) continue;
    const targets = new Set(
      refsOf(doc, lang).map(
        (ref) =>
          resolveRef(model, ref, {
            lang,
            isVisible,
            ...(doc.fileType === "god-page" ? { pantheon: doc.pantheon } : {}),
          })?.key,
      ),
    );
    // Two pantheons can have a god of the same name.
    const mythology =
      doc.fileType === "god-page" &&
      docs.some((other) => other.doc !== doc && other.title === title)
        ? model.pantheons.find((item) => item.id === doc.pantheon)?.mythology[
            lang
          ]
        : undefined;
    const view: UseView = {
      title: mythology === undefined ? title : `${title} · ${mythology}`,
      path,
    };
    for (const key of targets) {
      if (key === undefined || key === null || key === doc.key) continue;
      if (![...model.glossary.values()].some((entry) => entry.key === key))
        continue;
      const found = uses.get(key) ?? { usedOn: [], usedIn: [] };
      uses.set(key, found);
      found[doc.fileType === "glossary" ? "usedIn" : "usedOn"].push(view);
    }
  }
  return uses;
}

export interface GlossaryView {
  readonly entries: readonly GlossaryEntryView[];
  readonly notes: readonly NoteView[];
  readonly drafts: readonly DraftNotice[];
}

export function glossaryView(
  entries: readonly LoadedGlossaryEntry[],
  options: ViewOptions,
): GlossaryView {
  const builder = new PageBuilder(options);
  const { model } = options;
  const uses = glossaryUses(options);
  const views = entries.map((doc): GlossaryEntryView => {
    const term = builder.text(doc.term);
    builder.showable(doc, term);
    const kind = model.glossaryKinds.find((item) => item.id === doc.kind);
    return {
      id: doc.id,
      term,
      kind: kind === undefined ? doc.kind : builder.text(kind.label),
      original: doc.original === undefined ? null : builder.name(doc.original),
      otherNames: (doc.otherNames ?? []).map((form) => builder.name(form)),
      pantheons: (doc.pantheons ?? []).map((id) => {
        const pantheon = model.pantheons.find((item) => item.id === id);
        return pantheon === undefined ? id : builder.text(pantheon.mythology);
      }),
      // An entry belongs to no pantheon: its references name theirs.
      claims: builder.claims(doc.claims, null),
      ...(uses.get(doc.key) ?? { usedOn: [], usedIn: [] }),
      draft: builder.drafts.find((notice) => notice.key === doc.key) ?? null,
    };
  });
  return { entries: views, notes: builder.notes, drafts: builder.drafts };
}

// ---------------------------------------------------------------------------
// The table of the draft preview

export type FileState = "approved" | Shortfall["state"];

export interface StatusRow {
  readonly key: string;
  readonly fileType: ContentFile["fileType"];
  /** The name of the file in the language of the table, or in the first language it has. */
  readonly title: string;
  /** The page of the file in the language of the table, when the preview has one. */
  readonly path: string | null;
  /** The state in each language of the site, in their order. */
  readonly states: readonly {
    readonly lang: string;
    readonly state: FileState;
  }[];
  /** True when the file is on the public site after the release. */
  readonly ready: boolean;
}

function titleOf(model: ContentModel, doc: ContentFile, lang: string): string {
  // The list of the people has no title: the table says what it is. A quiz
  // has the name of its mythology.
  if (doc.fileType === "people") return doc.id;
  if (doc.fileType === "quiz") {
    const pantheon = model.pantheons.find((item) => item.id === doc.pantheon);
    return pantheon?.mythology[lang] ?? doc.id;
  }
  const value =
    doc.fileType === "god-page"
      ? doc.name
      : doc.fileType === "glossary"
        ? doc.term
        : doc.title;
  if (typeof value === "string") return value;
  const first = model.languages.find(({ code }) => value[code] !== undefined);
  return (
    value[lang] ??
    (first === undefined ? doc.id : (value[first.code] ?? doc.id))
  );
}

/**
 * Every content file with its state in each language, for the table of the
 * draft preview. `pathOf` gives the page of a file in the preview.
 */
export function statusRows(
  model: ContentModel,
  lang: string,
  docs: readonly ContentFile[],
  pathOf: (doc: ContentFile) => string | null,
): StatusRow[] {
  return docs.map((doc) => {
    const lacking = shortfalls(model, doc).filter(
      (item) => item.key === doc.key,
    );
    return {
      key: doc.key,
      fileType: doc.fileType,
      title: titleOf(model, doc, lang),
      path: pathOf(doc),
      states: model.languages.map(({ code }) => ({
        lang: code,
        state: lacking.find((item) => item.lang === code)?.state ?? "approved",
      })),
      ready: isReady(model, doc),
    };
  });
}
