# Informals — Moshe & Tzipi

31 designs from `wedding_informals_3.pdf`, one per folder, in PDF page order.

Each folder holds:

- `informal-master.svg`: stage 1, the visual rebuild (no editor attributes).
- `informal.svg`: stage 2, the editor template (fields, blocks, reflow attributes). It renders pixel-identical to the master (checked in headless Chrome).
- `REPORT.md`: Phase A decisions, font report, field inventory and compliance report.

Names used everywhere: **Moshe** (chosson), **Tzipi** (kallah), family name **Berger** / **בערגער** (Berger was my choice, taken from the chosson's grandparents in the invitation prompt; change it in the editor). Monogram letters follow the new names: B for the family initial, M B T for three-letter monograms, M | T for the two-initial monogram.

Page: 4.875 × 3.5 in landscape, `viewBox="0 0 351 252"` (the PDF's own card size).

Field names all start `eng_informal_` or `heb_informal_`, so none overlaps an invitation field.

## Index

| Folder | Language | New wording | Fonts |
|---|---|---|---|
| style1 | English | Moshe and Tzipi Berger | Cormorant SC |
| style2 | English | MOSHE & TZIPI BERGER | Pinyon Script, Poiret One |
| style3 | English | B / MOSHE AND TZIPI BERGER | Monsieur La Doulaise, Montserrat |
| style4 | English | Moshe & Tzipi / BERGER | Italianno, Mukta |
| style5 | English | Berger / MOSHE & TZIPI | Crimson Text, Pinyon Script |
| style6 | English | Moshe / & / Tzipi | Pinyon Script |
| style7 | English | B / Moshe and Tzipi Berger | Alex Brush, Pinyon Script |
| style8 | English | Moshe & Tzipi Berger | Great Vibes |
| style9 | English | MOSHE AND TZIPI BERGER | Cormorant Garamond |
| style10 | English | B / Moshe and Tzipi Berger | Alegreya Sans SC, Pinyon Script |
| style11 | English | Moshe and Tzipi Berger | Pinyon Script |
| style12 | English | Moshe & Tzipi / BERGER | Crimson Text, Italianno |
| style13 | Hebrew | משה וציפי בערגער | Playpen Sans Hebrew |
| style14 | Hebrew | משה וציפי בערגער | Frank Ruhl Libre |
| style15 | English | MBT | Pinyon Script |
| style16 | English | Moshe and Tzipi Berger | Sofia |
| style17 | English | Moshe and Tzipi / BERGER | Cinzel, Pinyon Script |
| style18 | English | Moshe and Tzipi Berger | Sofia |
| style19 | English | Moshe / and / Tzipi / Berger | Corinthia |
| style20 | English | Moshe and Tzipi Berger | Mrs Saint Delafield |
| style21 | English | MOSHE AND TZIPI BERGER | Oswald |
| style22 | Hebrew | משה וציפי בערגער | David Libre |
| style23 | English | Moshe / & Tzipi | Pinyon Script |
| style24 | English | B / Moshe & Tzipi / Berger | Anton, Pinyon Script |
| style25 | English | B / Moshe and Tzipi Berger | Pinyon Script |
| style26 | English | MOSHE AND TZIPI BERGER | Montserrat |
| style27 | English | B / Moshe and Tzipi Berger | Alegreya Sans SC, Pinyon Script |
| style28 | English | B / Moshe and Tzipi Berger | EB Garamond, Questrial |
| style29 | English | B / MOSHE AND TZIPI BERGER | Monsieur La Doulaise, Poppins |
| style30 | English | M / T / MOSHE AND TZIPI BERGER | Cormorant Garamond |
| style31 | English | Moshe & Tzipi Berger | Josefin Sans, Pinyon Script |

## Prompts

`prompts/1-informal-svg-recreation-prompt.md` and `prompts/2-informal-svg-template-conversion-prompt.md` are your invitation prompts adapted for informals (page size, name replacement instead of venue/grandparents, monograms, `informal_` field names, no autofill).

## What could not be checked here

- Google Fonts are blocked from this workspace, so script and display fonts were placed by measured positions and estimated proportions. Open the files in a browser with internet access and check sizes, especially on the script designs.
- Frame gaps and side rules that depend on text width (styles 1, 17, 21, 22) were sized from estimated widths.
- Style 13's Hebrew handwriting has no close Google match; Playpen Sans Hebrew is a stand-in.
- Style 25's wreath was traced from a raster image in the PDF.
