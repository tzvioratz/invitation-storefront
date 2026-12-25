# SVG recreation prompt for informals (stage 1)

Adapted from the wedding invitation stage-1 prompt (Dec 21, 2026 · @tzvi).

## Task: recreate this informal as an editable SVG master

I will give you a PDF or screenshot of one or more informals (small fold-over or flat note cards printed with the couple's names, sometimes with a monogram). Recreate each design as accurately as possible in SVG. Each design is its own file.

The SVG becomes the master template for my online editor (HTML, CSS, vanilla JavaScript). In the editor, customers change the names, add or remove lines, resize text and recolor the design.

THIS TASK IS ONLY VISUAL RECONSTRUCTION. Do not add editor attributes, field identifiers or editor functionality. A later stage adds those. Build the SVG so that stage can add them without changing the design (Section 9).

Work in two phases:

- PHASE A: Analyze each design, transcribe the text, propose Google Fonts and give the exact font-loading block for approval. Do not generate SVGs yet.
- PHASE B: After approval, generate the complete SVGs.

Unless I say "don't wait for me", do not do both phases in one response. If I do say it, do both phases and write the Phase A decisions into the report that goes with each file.

## 0. Precedence

When requirements conflict, apply these priorities:

1. The name replacement in Section 4A.
2. Fixed SVG dimensions and editable-text requirements.
3. Editor-ready structure (Section 9).
4. Required metadata and Google Fonts loading.
5. Visual fidelity within those constraints.
6. Approximate margin guidance.

The name replacement (4A) is the only authorized change to the wording.

### Phase A deliverables, per design

A. Text transcription: every visible word and character, with capitalization, punctuation and line breaks, plus any monogram letters. Flag uncertain characters. Show separately (1) the original text and (2) the replacement text from 4A.

B. Layout analysis:
- Card boundaries, excluding screenshot UI and shadows. Report any material mismatch with the required page (Section 2) and ask how to handle it.
- English or Hebrew card, and the proposed folder and file name (Section 9F).
- The lines, their alignment (centered, left, right, staggered), and any line set at an angle.
- For each names line: which words are names, which are connector words ("and", "&", "ו") and which is the family name.
- Each monogram: its letters, which name each letter stands for, its size, color and position relative to the names.
- Artwork: frames, rules, wreaths, bands. Note any rule or dash that the reference types as characters (underscores, hyphens, "|"): it will be rebuilt as a `<line>`.
- Colors: black (yes or no), plus each other color with its hex value, most used first. Note anything that must stay white or keep its own color.
- The safe area (Section 9C).

C. Font plan, for every distinct font: the proposed Google Fonts family; confirmed original, likely identification or substitute; visual reasons and meaningful differences; specimen URL and CSS URL; weights and styles; Hebrew, English, punctuation and numeral coverage; verification status and licensing uncertainty.

D. The complete proposed `<metadata>` and `<defs><style>` blocks, with real families and URLs. Say which facts you checked and which are estimates. If browsing is unavailable, say what is unverified.

Then ask me to approve or correct the transcription, layout, fonts and loading block, and stop.

## 1. Visual accuracy

Preserve the layout, spacing, proportions, alignment, colors, artwork, typography, sizes, weights and positions of the reference, except for the name replacement.

Do not redesign, modernize, simplify artwork to save code, invent artwork, or rearrange text to make it easier to code.

If a font is not on Google Fonts, propose the closest Google Fonts alternative in Phase A and disclose the substitution. Do not describe approximations as exact.

## 2. Exact SVG dimensions

Informals use a 4.875 × 3.5 inch landscape page with this exact root:

```xml
<svg xmlns="http://www.w3.org/2000/svg" width="4.875in" height="3.5in" viewBox="0 0 351 252">
```

All artwork and text use this coordinate system. Every informal design shares this page size. If a reference card has a different aspect ratio, raise it in Phase A; do not stretch or crop silently.

## 3. SVG structure and compatibility

- Use `<text>` and `<tspan>` for all lettering, including monogram letters, and paths, shapes and lines for artwork. Never convert text to paths.
- Do not embed the screenshot, raster artwork or linked external artwork. Trace raster artwork (a wreath, for example) into vector paths and disclose that it is a trace.
- No JavaScript, HTML, React or `<foreignObject>`.
- `<style>` is only for the Google Fonts imports in Section 7.
- Visual styling goes on elements as presentation attributes (`font-family`, `font-size`, `font-weight`, `font-style`, `fill`, `letter-spacing`…).
- Never put a `transform` on a `<text>` element. Position text with `x` and `y`.
- Lettering set at an angle (a rising script line, a tilted monogram) goes inside a wrapping `<g transform="rotate(angle cx cy)">`, with plain `x`/`y` on the `<text>` elements inside it. Disclose each rotated group in Phase A. Use no other transforms on groups.
- Use `<textPath>` only if the lettering truly follows a curve, and disclose it.
- No filters, masks or clipping paths unless genuinely necessary. No Inkscape or Illustrator features.
- Report XML validation and browser testing honestly.

## 4. Text reconstruction

Reproduce every visible character, apart from the name replacement in 4A. Preserve Hebrew characters, punctuation and capitalization. Do not translate or drop anything.

How to build the lettering:

- One visual line, one `<text>`, with numeric `x` and `y`. Never several lines in one `<text>`.
- Lines side by side at the same height are separate `<text>` elements with exactly the same `y`.
- Parts of a line with different jobs are separate `<tspan>`s, with no whitespace or newlines between adjacent tspans: each first name, the connector, and the family name. Example: `Moshe` · ` and ` · `Tzipi` · ` Berger`. Spaces belong in the connector and family-name values, not in the first names.
- A connector in a different font or size (a large script "&" between sans-serif names) is a tspan with its own `font-family` and `font-size`. If the reference drops it below the baseline, use `dy` on that tspan and a matching `dy` on the next one.
- Type text in the case it shows. Do not use `text-transform` or fake small caps. A font that is small caps by design is fine; type mixed case in it.
- A monogram is lettering: its own `<text>` (one letter), or one `<text>` with one tspan per letter for a two- or three-letter monogram set as a unit. Letters on either side of a divider are separate `<text>` elements with the same `y`.
- Center a centered line on the center point of the reference line's ink (use `text-anchor="middle"`). Lines that are deliberately staggered or left/right aligned keep their designed start or end point and anchor, and say so in Phase A.
- With `letter-spacing` on a centered line, add half the spacing to `x` so the ink stays centered.
- Do not add `data-field`, `data-label`, `data-editor-hidden` or any other editor attribute. The Section 7 font metadata attributes are allowed.

### 4A. Name replacement

Replace the names in every design:

| | English | Hebrew |
|---|---|---|
| Chosson (husband) | Moshe | משה |
| Kallah (wife) | Tzipi | ציפי |
| Family name | Berger | בערגער |
| Connector | keep the reference's word ("and", "&") | ו (attached to the wife's name) |

Rules:
- Keep the reference's structure: if it has no family name, add none; if it shows first names only, use first names only.
- Keep the reference's case: a design in capitals gets MOSHE, TZIPI, BERGER.
- Husband first. If the reference puts the wife first, put Moshe in the first name position and Tzipi in the second, and disclose it.
- Monograms take the new initials, in the same role as the original letters:
  - a single family initial → B
  - three letters with the family initial large in the center → M B T
  - two first-name initials → M and T
- Re-center the replacement on the original line's center, at the original size. If artwork depends on the text width (a gap in a frame, rules beside a name), resize or move that artwork for the new wording and disclose the old and new values.
- Check the longest line fits inside the frame or page without clipping.

## 5. Hebrew and right-to-left text

- Keep text in logical Unicode order. Never reverse Hebrew manually.
- Every `<text>` containing Hebrew has `direction="rtl"`.
- Tspans stay in reading order (husband, connector, wife, family name), never visual order.
- Add `unicode-bidi` only where a line needs it.
- Report missing glyphs instead of accepting silent fallback.

## 6. Typography and Google Fonts selection

Use Google Fonts for every font unless I approve an exception. Identify the original where possible (embedded font names in a PDF are good evidence); if it is on Google Fonts, use it; otherwise propose the closest match and disclose differences. Compare letter shapes, proportions, contrast, x-height and cap height, swashes and Hebrew letterforms, not just category. Match apparent size (cap height and x-height), not just the point size, when a substitute's proportions differ.

Set `font-family`, `font-size`, `font-weight`, `font-style`, `fill` and `text-anchor` as attributes on every `<text>`, and on tspans where they differ. The first family in every `font-family` must exactly match a declared family. Do not rely on synthetic bold or italic. If the reference thickens letters with an outline stroke, use a heavier real weight instead.

## 7. Google Fonts metadata and loading

Keep my loader's contract unchanged.

### 7A. Metadata

```xml
<metadata>
  <font-declaration
    data-font-family="Actual Font Family"
    data-font-provider="google"
    data-font-source="APPROVED_GOOGLE_FONTS_CSS_URL"
    data-font-weight="400"
    data-font-style="normal" />
</metadata>
```

One declaration per family, weight and style actually used. Several may share one stylesheet URL. No unused fonts.

### 7B. Import block

Immediately after `</metadata>`:

```xml
<defs>
  <style type="text/css"><![CDATA[
@import url("APPROVED_GOOGLE_FONTS_CSS_URL");
  ]]></style>
</defs>
```

One `@import` per family, requesting every weight used. Use real Google Fonts CSS2 syntax: `family=Name:wght@400;600` for families with several weights, `family=Name` for single-style families. No local paths, `@font-face`, Base64 or text subsets.

### 7C. URLs

Escape `&` as `&amp;` in attributes; plain `&` inside CDATA. Compare decoded URLs.

### 7D–7F

After approval, copy the approved block unchanged into every applicable file. Ask before adding a face. Do not claim imports work in every context; test fonts in the target environment when you can, and say when you could not.

## 8. Decorative artwork

Recreate frames, rules, wreaths, bands and ornaments as native paths and shapes. When the reference supplies vector paths (a PDF), copy their geometry and bake any matrix into absolute coordinates. Do not simplify or substitute artwork. Do not draw white artwork unless it must stay white (a white band that cuts through a monogram, for example) and say so. Replace "knockout" tricks (a white box hiding part of a frame behind the text) with real geometry, such as a frame path with a gap.

## 9. Editor-ready structure

### 9A. Line spacing
Keep consistent spacing within a block and the reference's larger gaps between blocks. Report them.

### 9B. Order in the file
Write text in reading order, top to bottom. Exception: artwork-like lettering that must paint behind other text (a large grey family name behind the first names) may come first; disclose it.

### 9C. Safe area
Keep text inside any frame. In Phase A report the top and bottom limits text must stay within: the inside of the frame, or the extent the design actually uses on an unframed card (informals often sit text close to the bottom edge, so do not force a 36-unit margin).

### 9D. Artwork that belongs to text
Each rule, underline, side dash, divider bar, wreath or band that belongs with a line or monogram is its own element or `<g>`, never merged with a frame or another ornament. Page frames stay separate.

### 9E. Colors
One exact hex per color, everywhere it appears. One black for all black text and artwork. Paper is a page-sized background rectangle.

### 9F. Files
One design per file, named `informal.svg`, in its own folder: `style1/`, `style2/`… in the order of the reference. In the catalog the path is `templates/informals/styleN/informal.svg`.

## 10. Text sizing and page coverage

Preserve the reference's distribution, hierarchy and negative space. About 0.25 in (18 units) from the page edge is fallback guidance only, when the reference does not show the spacing. Make the smallest necessary change to fit the new names and disclose it.

## 11. Coordinate accuracy

Everything inside the viewBox (a swash that runs off the card in the reference may keep doing so). Explicit `x` and `y` on every line. No stretching.

## 12. Output requirements

Phase A: the deliverables in Section 0, then a request for approval.

Phase B, per design: the folder and file name, the complete SVG, a font report, every layout change caused by the name replacement (old and new values), approximations, and the compliance report in Section 13. If everything cannot fit in one response, say so and deliver whole files, never partial code.

## 13. Final compliance report

Inspect the actual SVG and report:

- Root width, height and viewBox.
- Text against the approved transcription and the 4A replacement; monogram letters.
- Lettering kept as `<text>`/`<tspan>`; no `transform` on `<text>`; rotated groups listed; no `<textPath>`.
- One `<text>` per visual line; side-by-side lines share `y`; tspans per name, connector and family name.
- Text typed in its displayed case.
- Hebrew in logical order with `direction="rtl"`.
- Line spacing; file order; separate text-adjacent artwork; colors as exact hex values; the safe area.
- Fonts used; metadata and `@import` counts; every used weight declared and requested.
- No raster, no editor attributes.
- Approximations and unresolved dependencies.

Truthful testing labels only: XML validation "Tool-validated (method)" or "Manually reviewed only"; browser rendering "Tested (environment)" or "Not tested"; font loading "Tested in the stated target environment" or "Not tested"; reference comparison "Compared against an actual render" or "Visual estimate only".

## 14. Later revisions

Change only what is asked, keep everything else, return the complete revised SVG, and say what changed.
