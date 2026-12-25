import assert from "node:assert/strict";
import {
  cpSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import {
  loadAllInterfaceTexts,
  loadInterfaceTexts,
} from "../../src/lib/i18n.ts";
import {
  defaultLanguage,
  joinBase,
  loadLanguages,
  loadSiteConfig,
} from "../../tools/lib/site.ts";

const FIXTURES = join(import.meta.dirname, "fixtures", "site");

test("the repository lists English (default) and Polish, in that order", () => {
  const languages = loadLanguages();
  assert.deepEqual(
    languages.filter((language) => ["en", "pl"].includes(language.code)),
    [
      { code: "en", name: "English", default: true },
      { code: "pl", name: "Polski", default: false },
    ],
  );
  assert.equal(defaultLanguage(languages).code, "en");
});

test("every language of the repository has all interface texts", () => {
  const languages = loadLanguages();
  const texts = loadAllInterfaceTexts(languages);
  assert.deepEqual(
    [...texts.keys()],
    languages.map((language) => language.code),
  );
  assert.equal(texts.get("en")?.comingSoon.title, "Numina – coming soon");
  assert.equal(texts.get("pl")?.comingSoon.title, "Numina – wkrótce");
  assert.match(
    texts.get("pl")?.comingSoon.tagline ?? "",
    /^Bogowie mitologii greckiej, rzymskiej, nordyckiej i egipskiej/,
  );
});

test("a third language takes one entry in languages.yaml and one texts file", () => {
  const root = join(FIXTURES, "three-languages");
  const languages = loadLanguages(root);
  assert.deepEqual(
    languages.map((language) => language.code),
    ["en", "pl", "de"],
  );
  assert.equal(languages[2]?.name, "Deutsch");
  assert.equal(defaultLanguage(languages).code, "en");

  // The same calls the templates make give the third language its texts and
  // its address, with no code that names a language.
  const texts = loadAllInterfaceTexts(languages, root);
  assert.equal(texts.get("de")?.comingSoon.title, "title (de)");
  const { base } = loadSiteConfig(root);
  assert.deepEqual(
    languages.map((language) => joinBase(base, `/${language.code}/`)),
    ["/gods/en/", "/gods/pl/", "/gods/de/"],
  );
});

test("a language needs a short word for every other language of the site", () => {
  const root = mkdtempSync(join(tmpdir(), "languages-"));
  try {
    cpSync(join(FIXTURES, "three-languages"), root, { recursive: true });
    const file = join(root, "src/i18n/pl.yaml");
    const texts = readFileSync(file, "utf8");
    assert.ok(texts.includes("    de: de (pl)\n"));
    writeFileSync(file, texts.replace("    de: de (pl)\n", ""));
    assert.throws(() => loadAllInterfaceTexts(loadLanguages(root), root), {
      name: "InterfaceTextsError",
      message: /pl\.yaml: notes\.languages: no word for "de"/,
    });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("the list must have exactly one default language", () => {
  assert.throws(() => loadLanguages(join(FIXTURES, "no-default")), {
    name: "SiteConfigError",
    message: /exactly one language must have `default: true`, found 0/,
  });
  assert.throws(() => loadLanguages(join(FIXTURES, "two-defaults")), {
    name: "SiteConfigError",
    message: /found 2/,
  });
});

test("a key that is not a language code is refused", () => {
  assert.throws(() => loadLanguages(join(FIXTURES, "bad-code")), {
    name: "SiteConfigError",
    message: /"Polish language" is not a BCP 47 language code/,
  });
});

test("a missing languages file is reported by its path", () => {
  assert.throws(() => loadLanguages(join(FIXTURES, "base-root")), {
    name: "SiteConfigError",
    message: /Cannot read .*languages\.yaml/,
  });
});

test("a language without interface texts stops the build with a clear message", () => {
  const root = join(FIXTURES, "missing-texts");
  assert.equal(loadInterfaceTexts("en", root).siteName, "Numina");
  assert.throws(() => loadInterfaceTexts("de", root), {
    name: "InterfaceTextsError",
    message: /Language "de" has no interface texts: cannot read .*de\.yaml/,
  });
  assert.throws(() => loadInterfaceTexts("pl", root), {
    name: "InterfaceTextsError",
    message: /pl\.yaml: notFound\.home: /,
  });
  assert.throws(() => loadAllInterfaceTexts(loadLanguages(root), root), {
    name: "InterfaceTextsError",
  });
});
