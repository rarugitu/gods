# Fonts

The font files of the site. A page loads them from the site itself, never from another server. All are under the SIL Open Font License 1.1; the licence of each family is the `OFL.txt` beside its files, taken from `github.com/google/fonts` (`ofl/<family>/OFL.txt`) on 2026-12-24. The licence asks that its text goes with every copy, so `public/fonts/<family>/OFL.txt` holds it again and the site publishes it.

| Folder                | Family                                                | Used for            | Taken from                                          |
| --------------------- | ----------------------------------------------------- | ------------------- | --------------------------------------------------- |
| `noto-serif-display/` | Noto Serif Display, upright, weights 400 to 600       | Headings and quotes | npm `@fontsource-variable/noto-serif-display` 5.3.1 |
| `source-sans-3/`      | Source Sans 3, upright and italic, weights 200 to 900 | Text                | npm `@fontsource-variable/source-sans-3` 5.3.2      |

| `numina-letters/` | Numina Letters, upright and italic, weights 200 to 900 | Polish, Latin, Old Norse and Egyptian letters of the text | cut out of `source-sans-3/latin-ext-*.woff2` |

The files are the package's `files/<family>-<set>-wght-<style>.woff2`, renamed to `<set>-<style>.woff2`. What was changed, with `subset-font` 2.10.0 (BSD-3-Clause; run once, not a dependency), target `woff2`:

- **`latin-ext` of Noto Serif Display is cut down** to the letters the site's languages need: from 174 to 23 kB, keeping U+0100-017F, 01E2-01E3, 01EA-01ED, 01FC-01FF, 0218-021B, 0232-0233, 0304, 0308, 1E0C-1E0D, 1E16-1E17, 1E52-1E53, 1E9E.
- **Noto Serif Display holds the weights 400 to 600 only**, those the design uses. This halves every file: `latin` from 41 to 22 kB. No character was lost but U+0000.
- **The small files "letters"** hold the letters outside Latin-1 that Polish, Latin with macrons, Old Norse and the Egyptian names need: `ĄąĆćĘęŁłŃńŚśŹźŻżĀāĒēĪīŌōŪūȲȳǢǣǪǫǬǭǼǽǾǿȦȧḤḥṬṭ`, 6 to 8 kB each. Source Sans 3 has no `ȲȳǬǭ`, so Numina Letters lacks them. The Egyptian letters were added on 2026-12-25 by cutting the three files again from the packages' own files. `fonts.css` takes these letters out of the range of `latin-ext`, so that a Polish page no longer loads the large files.
- **The files of Source Sans 3 are not changed.** Its licence reserves the name "Source" for the original, so the letters cut out of it are a family with another name, Numina Letters, in the names inside the files (records 1, 3, 4 and 6) and in the styles. They stay under the same licence, with its text and its copyright line in `numina-letters/OFL.txt`. The licence of Noto Serif Display reserves no name.

`tests/unit/fonts.test.ts` checks that the files show every character of the names, the content and the interface texts.
