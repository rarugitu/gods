# `homeric-hymns`: sample check

*Hesiod, the Homeric Hymns and Homerica*, with an English translation by Hugh G. Evelyn-White, Loeb Classical Library (volume `hesiod-hymns`, scan pages 342–519). Checked on 2026-12-23.

## Scheme

Number of the hymn and line of the Greek text: `2.1–3`. No work id or name was changed.

- **The volume has 33 hymns, numbered I to XXXIII without a gap.** The numerals stand above the Greek title of each hymn on the Greek page and above the English title on the English page; I–IV and VI–XXXIII were seen on the page images, V in the head "V.—TO APHRODITE, 1-23". Addresses write them in arabic.
- Last line of each hymn, as the Greek pages number them: 1: 21, 2: 495, 3: 546, 4: 580, 5: 293, 6: 21, 7: 59, 8: 17, 9: 9, 10: 6, 11: 5, 12: 5, 13: 3, 14: 6, 15: 9, 16: 5, 17: 5, 18: 12, 19: 49, 20: 8, 21: 5, 22: 7, 23: 4, 24: 5, 25: 7, 26: 13, 27: 22, 28: 18, 29: 14, 30: 19, 31: 19, 32: 20, 33: 19.
- **Hymn 3 is one hymn of 546 lines.** The Greek title is "ΕΙΣ ΑΠΟΛΛΩΝΑ [ΔΗΛΙΟΝ]"; the English heads read "III.—TO DELIAN APOLLO" up to line 161 and "III.—TO PYTHIAN APOLLO" from 162, and the lines run on.
- The Greek stands on the left-hand page (even scan page, head "THE HOMERIC HYMNS"), the English prose on the right (odd scan page). The head of an English page of a long hymn gives numeral, title and the lines of the two facing pages: "IV.—TO HERMES, 89-114". A page that holds several short hymns names one of them in its head, without lines.
- **The English page takes the hymns and lines of the Greek page it faces**, on all ten samples.
- **How exact an address is.** As for the Iliad: exact to the page on the English side, to the line on the Greek side. On a page with several hymns the hymn is found under its numeral.
- **The numbering is not always in step with the lines**:
  - Hymn 1 is two fragments (lines 1–9 and 10–21, with rows of asterisks).
  - Lines numbered with a letter have addresses of their own since 2026-12-24 (`3.539a–539b`, `4.526a`, `4.568a–568b`, `31.15a`): hymn 3 prints two as 539a and 539b (scan pages 418 and 419), hymn 4 one as 526a (456 and 457) and two as 568a and 568b (460 and 461), hymn 31 one as 15a (514 and 515). All were read on the page images of the Greek pages. `3.539` is still line 539 alone.
  - Hymn 29: the edition prints the line numbered 10 before line 9. Lines 1–8 and 10 are on scan pages 510 and 511, lines 9 and 11–14 on 512 and 513. The index gives the first pair 1–10 and the second 9–14 and records the step back, so `29.9` and `29.10` resolve to both pairs.
  - Hymn 5 marks 141 and 156 where 140 and 155 would be expected (scan page 472): the count of the edition is not the count of the lines on the page there.

## How the hymns are indexed

Layout `loeb-verse`, numbers `head-range`, one part per hymn and side (`hymn-<n>`, `hymn-<n>-original`): the lines come from the heads of the English pages, each end stated by two heads.

- A head names one hymn, so every page that two or three hymns share, or whose head names another hymn, has an override with the lines of each hymn on it: 21 pages (scan pages 343, 345, 381, 419, 483, 485, 489–519 without 501). Each was read from the whole image of the Greek page (numerals, the numbers at every fifth line, lines counted to the end of the hymn).
- Hymn 4: three heads that the recognition misread or did not read (scan pages 427, 431, 457: "80-114" for 89-114, "133-164" for 138-164), the last head of the hymn (461), and one first line that the Greek margin seemed to contradict (425); all five looked at.
- Two English pages are `counted` (scan page 407 in hymn 3, head misread "361-337"; 443 in hymn 4, head not read): their lines follow from the heads before and after. Both heads were looked at: "361-387" and "305-332", as the index has them.
- Nothing is estimated. The Greek of this volume was recognised as noise in Latin letters: quotes must be read from the page image.

## Samples

`node tools/sources/passages.ts sample homeric-hymns --seed 20261223`, ten samples on nine pairs of pages. For each, the whole Greek page and the whole English page (or its head and foot, for a long hymn) were looked at (width 600).

| Address | Volume | Scan page | Printed | Verdict | Note |
| --- | --- | --- | --- | --- | --- |
| 3.502 | hesiod-hymns | 417 | 361 | right | head "III.—TO PYTHIAN APOLLO, 502-527"; Greek page: 505 on its 4th line of verse, two lines after 525 |
| 20.7 | hesiod-hymns | 503 | 447 | right | both pages: the last four lines of XIX, XX (eight lines), XXI; the head names XXI |
| 27.11 | hesiod-hymns | 509 | 453 | right | both pages: XXVII whole (22 lines), then the first two lines of XXVIII; the head names XXVIII |
| 5.156 | hesiod-hymns | 473 | 417 | right | head "V.—TO APHRODITE, 139-169"; the Greek page prints 156 beside the line |
| 32.1 | hesiod-hymns | 515 | 459 | right | both pages: XXXI whole, then the first two lines of XXXII ("tell of the long-winged Moon") |
| 2.6 | hesiod-hymns | 345 | 289 | right | head "II.—TO DEMETER, 1-16"; both pages: the last six lines of I, then II 1–16 |
| 21.1 | hesiod-hymns | 503 | 447 | right | same pair as 20.7 |
| 30.11 | hesiod-hymns | 513 | 457 | right | both pages: the end of XXIX, then XXX whole (19 lines) |
| 13.1 | hesiod-hymns | 493 | 437 | right | both pages: XI, XII, XIII |
| 19.29 | hesiod-hymns | 501 | 445 | right | head "XIX.—TO PAN, 20-45"; Greek page: 20 on its first line, 45 on its last |

10 of 10 right. No sample fell on a counted page.

The text that the `sample` command prints beside each sample was not used.
