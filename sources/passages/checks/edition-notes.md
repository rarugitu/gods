# `edition-notes`: sample check

What the editions add to the works: introductions, arguments, notes and essays, cited by volume and printed page, or by volume and part where the pages carry no printed number. Checked on 2026-12-23, on the Polona volumes (`iliada-1`, `iliada-2`, `iliada-3`, `odyseja`, `eneida`, `przemiany-1`).

The check was first written down in [`sources/PASSAGES.md`](../../PASSAGES.md), section "Sample check", when the Polona volumes were indexed. The table below is that record, row for row; it is kept here so that every `confirmed` scheme has its check on file in this folder, where `passages.ts verify` looks for it.

## Scheme

Volume and printed page: `iliada-3 p. 159`; a part without printed page numbers by its id in the index: `iliada-1 preface`.

## Samples

**Six samples, not ten.** They were not drawn by the `sample` command: `sources/PASSAGES.md` says of them and of the three samples of `originals` in the same table, "Not asked for by the task, and fewer than ten each; done to see that the two derived sources resolve as well", and that they "were chosen or drawn for the purpose". The image of each scan page was fetched from Polona and looked at; "right" means that the page shows what the address names. The "Address" column leaves out the name of the source, which the first record puts before each address.

| Address | Volume | Scan page | Printed | Verdict | Note |
| --- | --- | --- | --- | --- | --- |
| `iliada-1 preface` | iliada-1 | 8 | – | right | "PRZEDMOWA." opens on the page |
| `iliada-2 argument-13` | iliada-2 | 9 | – | right | "TREŚĆ XIĘGI XIII." |
| `iliada-3 p. 114` | iliada-3 | 129 | 114 | right | head "114 O TŁUMACZACH" |
| `odyseja p. 478` | odyseja | 491 | 478 | right | the argument of book 20; no number printed on the page |
| `eneida p. 125` | eneida | 160 | 125 | right | "125", "Treść Xięgi V." |
| `przemiany-1 p. 152` | przemiany-1 | 203 | 152 | right | head "152 PRZYPISY." |

6 of 6 right. The rule for a scheme is ten samples (`sources/PASSAGES.md`, "Indexing a new volume", step 8); this scheme was set to `confirmed` on these six. `passages.ts verify` says so each time it runs ("fewer than ten samples").

The front and back matter of the Internet Archive volumes is cited the same way; the check files of those sources say which pages it is (for example `bulfinch.md`, `saxo.md`, `prose-edda.md`).
