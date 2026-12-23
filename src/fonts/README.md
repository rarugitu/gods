# Fonts

The font files of the two proposed designs. A page loads them from the site itself, never from another server. All are under the SIL Open Font License 1.1; the licence of each family is the `OFL.txt` beside its files, taken from `github.com/google/fonts` (`ofl/<family>/OFL.txt`) on 2026-12-24.

| Folder                | Family                                                | Design                 | Taken from                                          |
| --------------------- | ----------------------------------------------------- | ---------------------- | --------------------------------------------------- |
| `eb-garamond/`        | EB Garamond, upright and italic, weights 400 to 800   | A                      | npm `@fontsource-variable/eb-garamond` 5.3.1        |
| `noto-serif-display/` | Noto Serif Display, upright, weights 100 to 900       | B, headings and quotes | npm `@fontsource-variable/noto-serif-display` 5.3.1 |
| `source-sans-3/`      | Source Sans 3, upright and italic, weights 200 to 900 | B, text                | npm `@fontsource-variable/source-sans-3` 5.3.2      |

The files are the package's `files/<family>-<set>-wght-<style>.woff2`, renamed to `<set>-<style>.woff2`, unchanged except for one set:

- **`latin-ext` of EB Garamond and Noto Serif Display is cut down** to the letters the site's languages need: from 114, 89 and 174 kB to 21, 22 and 23 kB. Made with `subset-font` 2.10.0 (BSD-3-Clause; run once, not a dependency), target `woff2`, keeping U+0100-017F, 01E2-01E3, 01EA-01ED, 01FC-01FF, 0218-021B, 0232-0233, 0304, 0308, 1E0C-1E0D, 1E16-1E17, 1E52-1E53, 1E9E.
- **Source Sans 3 is not cut.** Its licence reserves the name "Source", so a changed file would need another name. The other two licences reserve no name.

`tests/unit/fonts.test.ts` checks that the files show every character of the names, the content and the interface texts.
