// How the content rules see the source library: which volumes there are,
// which sources each serves, which have recognised text, and the stored text
// of those that are fetched. `libraryFromRoot` reads the real files;
// `memoryLibrary` builds one from values, for tests.

import { join } from "node:path";

import { existsSync } from "node:fs";

import { listVolumes, loadVolume } from "./library.ts";
import type { Page, Volume, VolumeMeta } from "./library.ts";
import { loadPlan, planVolumes } from "./plan.ts";

export interface VolumeInfo {
  id: string;
  /** The source ids of docs/SOURCES.md that the volume serves. */
  sources: readonly string[];
  /** The languages the volume holds, as tags of the library. */
  languages: readonly string[];
  /** False for a scan without recognised text: its quotes cannot be checked by script. */
  hasText: boolean;
  /** True when the text of the volume is in the library. */
  stored: boolean;
}

export interface LibraryAccess {
  /** Every volume of the fetch plan and of the library. */
  list(): readonly VolumeInfo[];
  volume(id: string): VolumeInfo | undefined;
  /** The stored text of a volume. Throws when it is not stored or cannot be read. */
  load(id: string): Volume;
}

/**
 * The library of a project root: the volumes of `sources/fetch-plan.json`
 * (where the root has one) and of `sources/library/volumes.json`. A root
 * with neither has an empty library.
 */
export function libraryFromRoot(root: string): LibraryAccess {
  const planPath = join(root, "sources", "fetch-plan.json");
  const libraryRoot = join(root, "sources", "library");
  const stored = listVolumes({ root: libraryRoot });
  const storedIds = new Set(stored.map((volume) => volume.id));
  const volumes = new Map<string, VolumeInfo>();
  if (existsSync(planPath)) {
    for (const planned of planVolumes(loadPlan(planPath))) {
      volumes.set(planned.id, {
        id: planned.id,
        sources: planned.sources,
        languages: planned.languages,
        hasText: planned.text === "recognised",
        stored: storedIds.has(planned.id),
      });
    }
  }
  for (const meta of stored) {
    if (volumes.has(meta.id)) continue;
    volumes.set(meta.id, {
      id: meta.id,
      sources: meta.sources,
      languages: meta.languages,
      hasText: true,
      stored: true,
    });
  }
  return {
    list: () => [...volumes.values()],
    volume: (id) => volumes.get(id),
    load: (id) => loadVolume(id, { root: libraryRoot }),
  };
}

export interface MemoryVolume {
  id: string;
  sources: string[];
  languages: string[];
  /** Default: true. */
  hasText?: boolean;
  /** The stored pages. Left out: the volume is planned but not fetched. */
  pages?: { index: number; lang: string; text: string; printed?: string }[];
}

/** A library made of values, for tests. */
export function memoryLibrary(volumes: readonly MemoryVolume[]): LibraryAccess {
  const infos = volumes.map((volume) => ({
    id: volume.id,
    sources: volume.sources,
    languages: volume.languages,
    hasText: volume.hasText ?? true,
    stored: volume.pages !== undefined,
  }));
  const loaded = new Map<string, Volume>();
  return {
    list: () => infos,
    volume: (id) => infos.find((info) => info.id === id),
    load: (id) => {
      const cached = loaded.get(id);
      if (cached !== undefined) return cached;
      const volume = volumes.find((item) => item.id === id);
      if (volume?.pages === undefined) {
        throw new Error(`volume "${id}" is not stored`);
      }
      const pages: Page[] = volume.pages.map((page) => ({
        index: page.index,
        printed: page.printed ?? null,
        lang: page.lang,
        text: page.text,
      }));
      const meta: VolumeMeta = {
        id,
        sources: volume.sources,
        label: id,
        printing: "",
        languages: volume.languages,
        origin: {
          provider: "archive.org",
          id,
          scanUrl: "",
          textFormat: "memory",
          fetched: [],
          record: {},
        },
        fetchedOn: "",
        pageCount: pages.length,
        pagesWithText: pages.filter((page) => page.text !== "").length,
        pagesWithPrintedNumber: pages.filter((page) => page.printed !== null)
          .length,
        printedNumberBreaks: [],
        pagesByLanguage: {},
        pagesReordered: 0,
        removed: [],
        files: {},
      };
      const built = { meta, pages };
      loaded.set(id, built);
      return built;
    },
  };
}
