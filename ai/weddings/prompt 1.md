# SVG recreation prompt (stage 1)

Dec 21, 2026 · @tzvi

## Task: recreate this invitation as an editable SVG master

I am providing a screenshot of an invitation in my next message. Recreate it as accurately as possible in SVG format. If the screenshot contains two separate invitations or cards, or both sides of one invitation, create a separate SVG file for each.

The SVG will become the master design template for a custom online invitation editor built with HTML, CSS, and vanilla JavaScript. In the editor, customers change the wording, add and remove lines, resize text, recolor the design, and pair the English side of one design with the Hebrew side of another.

**THIS TASK IS EXCLUSIVELY ABOUT VISUAL RECONSTRUCTION.** Do not add customer-editing functionality, field identifiers, or editor-specific attributes. A later editor-integration stage adds those. However, build the SVG so that stage can add them without changing the design (Section 9).

Work in two phases:

- **PHASE A:** Analyze the reference, transcribe the text, propose Google Fonts, and provide the exact font-loading block for approval. Do not generate the invitation SVG yet.
- **PHASE B:** After I approve Phase A, generate the complete SVG using the approved text, fonts, and loading block.

Do not complete both phases in one response. Start with Phase A only.

## 0. Precedence and Phase A deliverables

When requirements conflict, apply these priorities:

1. Exact venue/address override in Section 4A.
2. Grandparents-section rule in Section 4B.
3. Fixed SVG dimensions and editable-text requirements.
4. Editor-ready structure in Section 9.
5. Required metadata and Google Fonts loading infrastructure.
6. Visual fidelity within those constraints.
7. Approximate margin guidance.

The venue override (4A) and the grandparents addition (4B) are the only authorized changes to the reference’s wording or content.

During Phase A, return:

**A. Text transcription**

- Transcribe every visible word and character, preserving wording, capitalization, punctuation, and line breaks.
- Flag uncertain characters or words rather than guessing.
- Show separately: (1) the original transcription, (2) the venue replacement, and (3) any grandparents text that will be added under 4B.

**B. Layout analysis**

- Identify the actual invitation boundaries, excluding screenshot UI, shadows, and surrounding background.
- Describe aspect ratio, colors, margins, alignment, text blocks, hierarchy, and decorative artwork.
- Use the intended 396 × 612 coordinate system for approximate positions where practical.
- Report any material mismatch between the invitation’s aspect ratio and the required page. Ask how to handle it; do not silently stretch or crop.
- State whether each card is the **English side** or the **Hebrew side** of the invitation (or something else, such as a response card), and the file name you propose (Section 9F).
- List the **paragraphs** (opening, names, event details, venue, parents, grandparents, closing), with the lines in each.
- Describe each **name line**: which words are the name, which are a title or honorific beside it, and whether the names are centered on the page or deliberately staggered.
- List the **colors**: black (yes or no), plus each other color with its proposed hex value, most used first.
- State whether the invitation is Hebrew and whether it already has a grandparents section. If 4B applies, give the proposed placement and the scaling plan (see 4B).

**C. Font plan.** For every distinct font, report:

- Exact proposed Google Fonts family.
- Whether it is a confirmed original, likely identification, or substitute.
- Visual reasons for the choice and meaningful differences from the reference.
- Google Fonts specimen-page URL and CSS stylesheet URL.
- Required weights and styles. If 4B applies, include the weight needed for the grandparents text.
- Required Hebrew, Yiddish, English, punctuation, numeral, and mark coverage, as applicable.
- Verification status and any licensing uncertainty.

**D. Approved font infrastructure**

- Return the complete proposed `<metadata>` and `<defs><style>` blocks for approval.
- These must contain actual proposed families and URLs, not placeholders.

Distinguish verified facts from visual estimates. Do not claim that identity, availability, coverage, or licensing was checked unless you actually checked it. If browsing or inspection is unavailable, state what remains unverified.

Ask me to approve or correct the transcription, layout decisions, font choices, and font-loading block. Identify any specific unresolved dependencies. Then stop.

## 1. Visual accuracy

Recreate the invitation as closely as possible to the supplied screenshot, subject to the precedence rules in Section 0.

Preserve the original layout and composition; spacing, proportions, and alignment; colors and background; borders, frames, and decorative elements; typography, font sizes, weights, and styles; line spacing and positioning; Hebrew and English text placement; and the original wording, punctuation, and line breaks, except the venue override and the grandparents addition.

Do not:

- Redesign or modernize the invitation.
- Simplify decorative elements merely to reduce code length.
- Invent additional artwork, or substitute generic decorative elements for original artwork.
- Rearrange text to make the design easier to code.
- Sacrifice visual accuracy to simplify SVG markup.

Pay particular attention to Hebrew positioning and appearance.

If a font cannot be identified or is unavailable through Google Fonts, propose the closest suitable Google Fonts alternative during Phase A. Disclose the substitution and wait for approval.

Identify details that cannot be faithfully resolved from the screenshot. Do not describe approximations as exact reproductions.

## 2. Exact SVG dimensions

Use a 5.5 × 8.5 inch portrait page with this exact root:

```xml
<svg xmlns="http://www.w3.org/2000/svg" width="5.5in" height="8.5in" viewBox="0 0 396 612">
```

All artwork and text must use this coordinate system. Every design of an occasion shares this page size, so any English side can be paired with any Hebrew side. Do not introduce unnecessary nested coordinate systems or transformations. Resolve any material reference aspect-ratio mismatch during Phase A before generating the SVG.

## 3. SVG structure and compatibility

Create clean, readable SVG markup intended for modern browsers.

- Use native SVG elements: `<text>` and `<tspan>` for all lettering, and paths, shapes, and lines for decorative artwork. Never convert text into paths.
- Do not embed the screenshot, raster artwork, or linked external artwork.
- Do not include JavaScript, HTML, React, or `<foreignObject>`.
- Do not use external CSS except the Google Fonts imports in Section 7, and use `<style>` only for those imports.
- Put visual styling on SVG elements as presentation attributes (`font-family`, `font-size`, `font-weight`, `fill`…). The editor reads each line’s original size and color from its attributes.
- **Never put a `transform` on a `<text>` element.** The editor moves lines by adding its own transform, and a line that already has one cannot move. Position text with `x` and `y` only.
- Do not use `<textPath>` unless the reference’s lettering truly runs along a curve. If it does, disclose it during Phase A: that line will stay editable but won’t move when the page reflows.
- Avoid unnecessary `<g>` transformations and complicated matrices.
- Do not use Inkscape-specific or Illustrator-specific features.
- Use unique IDs where needed.
- Avoid filters, masks, and clipping paths unless genuinely necessary.
- Preserve the custom font metadata contract in Section 7.
- Report actual XML validation and browser testing honestly. Do not equate manually reviewed markup with a tested production file.

## 4. Text reconstruction

Reproduce every visible word and character, except for the venue override (4A) and the grandparents addition (4B).

- Preserve spelling, Hebrew characters, punctuation, quotation marks, capitalization, and line breaks.
- Preserve the original separation between English and Hebrew.
- Do not translate, rewrite, or omit wording, including small captions.
- Use the transcription approved during Phase A.
- If previously unresolved text becomes consequential, ask rather than inventing it.

How to build the lettering:

- **One visual line, one `<text>`**, with numeric `x` and `y`. Do not draw several lines as one `<text>` with stacked tspans. The only exception is a grandparents’ column, which is one `<text>` with one `<tspan>` per line (see 4B).
- **Lines side by side at the same height**, such as two columns of parents’ names, are separate `<text>` elements with **exactly the same `y`** value.
- **Different typographic runs within a line** (a smaller title beside a name, a time inside a sentence) are `<tspan>` elements inside that line’s `<text>`. Put each meaningful part in its own tspan, because the next stage turns each into its own field: for example “At “ · “7:30 PM” · “ in the Evening”. Keep the spaces inside the text values, and never add whitespace or newlines between adjacent tspans.
- **Type text in the case it shows.** Capitals are typed as capitals. Do not use CSS `text-transform`, or `font-variant` to fake capitals. A font that is small caps by design is fine.
- **Name lines.** When a name shares its line with a smaller title or honorific ("החתן משה נ"י", “Tzipi and”), put the line in one `<text>` with `text-anchor="middle"` and give the name, the title and the honorific each their own tspan. Set `x` to the point where the **name itself** should be centered, usually the page’s middle (198). The editor centers the name on that point at runtime, so do not nudge `x` to make the whole line look centered. If the names are deliberately staggered (offset left and right), keep each name line’s designed position and say so in Phase A.
- Lines meant to line up with the names, such as the connector word between them, use the same center `x`.

Do not add `data-field`, `data-label`, `data-editor-hidden`, `data-multiline` or any other editor attribute. Those belong to the later editor-integration stage. The font metadata attributes required by Section 7 are allowed.

### 4A. Venue address override

Replace the venue and address wording with the following, using one `<text>` element per line.

English: exactly three lines, with capitalization exactly as shown:

```
ATERES ELKA
2905 WALNUT AVENUE
OWINGS MILLS, MARYLAND
```

Hebrew: exactly two lines, with no street line:

```
עטרת עלקא
אוויגס מילז, מרילנד
```

Rules:

- Use this wording instead of the reference’s venue/address. Do not translate, transliterate, abbreviate, or respell it.
- Include the language blocks present in the reference. Do not invent an additional language block unless I request it.
- The required line counts override the reference’s venue line count.
- Preserve the venue area’s position, alignment, font character, and approximate occupied space. Re-center the replacement lines within that area.
- Preserve the font size where it fits. If a change is necessary, make the smallest reasonable local adjustment and disclose it.
- Do not move unrelated text unless necessary and disclosed.
- Check that the longest line fits without clipping.

### 4B. Hebrew grandparents section (conditional addition)

**When it applies.** Only if the invitation contains a Hebrew text block and has no grandparents section. A grandparents section means Hebrew names of the chosson’s and/or kallah’s grandparents, usually in two columns near the bottom, often under a "תפארת בנים אבותם" line.

- If the reference already has a grandparents section, reproduce it as-is under the normal rules and do not add another.
- If the invitation has no Hebrew, do not add anything.
- If the reference has "תפארת בנים אבותם" but no grandparent names, keep that line where it is, add only the two name columns, and do not duplicate the line.
- If it is unclear whether a section exists, ask in Phase A rather than guessing.

**What to add.** Add the section at the end of the composition, below all existing content. Use this default text and structure. The example shows structure, text, positions, sizes, and weights only.

Tiferes Banim line, centered:

```xml
<text x="198" y="540" font-size="10" font-weight="400" text-anchor="middle" direction="rtl">תפארת בנים אבותם</text>
```

Chosson’s side (right column), two lines, centered at x=285:

```xml
<text x="285" y="560" font-size="10" font-weight="500" text-anchor="middle" direction="rtl"><tspan x="285" dy="0">הרב חיים מנחם וחוה בערגער</tspan><tspan x="285" dy="17">מרת יהודית רייך</tspan></text>
```

Kallah’s side (left column), two lines, centered at x=118:

```xml
<text x="118" y="560" font-size="10" font-weight="500" text-anchor="middle" direction="rtl"><tspan x="118" dy="0">הרב משה ולאה בראון</tspan><tspan x="118" dy="17">הרב יצחק מאיר ושרה פרידמאן</tspan></text>
```

Treat the y-values (540 and 560), the x-values, and the 17-unit line spacing as starting values. Re-derive them to suit the final composition. Both columns keep exactly the same `y`.

**Font.** The grandparents text must match the invitation’s own Hebrew typography.

- Use the same Google Fonts family as the invitation’s main Hebrew body text, and the same fill color.
- Use weight 400 for the Tiferes Banim line and 500 for the names, if the approved family supports them. If it does not, use the nearest supported weights, disclose this, and never rely on synthetic bold.
- Declare every added weight in the metadata and import block.
- Apply the Hebrew rules in Section 5.

**Fitting and scaling.** Adding the section must not break the composition.

- First, use any existing empty space at the bottom.
- If more room is needed, make the smallest uniform adjustment to the existing content: first tighten inter-block spacing, then scale text sizes, preserving the reference’s hierarchy and proportions.
- Never stretch text non-uniformly, crop, or overlap decorative borders or artwork.
- Keep all content inside the viewBox and inside any border or frame.
- Keep the added section visually subordinate to the main text: its size at or below the smallest existing Hebrew body text.
- Keep the bottom text margin at or above the Section 10 fallback guidance where the reference allows.
- Check that the longest name line, "הרב יצחק מאיר ושרה פרידמאן", fits its column without clipping or colliding with the opposite column. If it does not fit, make the smallest local size reduction and disclose it.
- Disclose every position and size that changed because of this addition, listing the old and new values.

**Phase A for 4B.** Report whether the grandparents section is present, show the proposed placement and scaling plan, show the added text separately in the transcription, and ask me to approve it before Phase B.

## 5. Hebrew and right-to-left text

The invitation may contain Hebrew, Yiddish, and English.

- Preserve the approved text in logical Unicode order. Never manually reverse Hebrew characters.
- **Every `<text>` that contains Hebrew or Yiddish has `direction="rtl"`.**
- In a line made of several tspans (a title, a name and an honorific, for example), keep the tspans in reading order, never in visual order. With `direction="rtl"` the browser lays them out right to left, so the title ends up to the right of the name.
- Add `unicode-bidi` only where a line needs it, chosen for its actual content. Do not apply one value to every line.
- Preserve punctuation and quotation marks.
- Separate mixed-language runs where necessary.
- Maintain the reference’s visual alignment, and prevent text overflow.
- Do not add whitespace or modify wording to compensate for positioning problems.
- Report missing font characters or marks instead of accepting silent fallback.
- Verify the rendered result when testing tools are available, especially the order of pieces in multi-tspan Hebrew lines. Do not assume direction attributes alone guarantee correct visual placement.

## 6. Typography and Google Fonts selection

Typography is central to visual accuracy. Use Google Fonts for every font in the final SVG unless I explicitly approve an exception.

Selection priority:

1. Identify the original font where possible.
2. If it is available through Google Fonts and suitable for the required characters, propose it.
3. Otherwise, propose the closest visually matching Google Fonts substitute and disclose meaningful differences.
4. If no Google Fonts option is sufficiently close, report the limitation during Phase A and wait for a decision.

An original commercial or specialized font may be identified in the report, but do not use it in the SVG without an approved exception.

Compare letter shapes and proportions, stroke thickness and contrast, serif characteristics, character spacing, Hebrew letterforms, swashes and ligatures, script characteristics, and overall appearance. Pay particular attention to traditional Jewish invitation typography. Do not treat fonts as interchangeable merely because they share a category.

Verify actual Google Fonts availability, supported weights/styles, and required character coverage when tools allow. Do not invent font names or availability. Label unverified details honestly.

Explicitly specify `font-family`, `font-size`, `font-weight`, `font-style`, `fill`, and `text-anchor` as attributes on each `<text>`, and on tspans where they differ. The first family in every `font-family` must be exactly the family name declared in the metadata (the editor groups lines by that name in its font menu). Use supported, approved weights and styles. Do not silently rely on synthetic bold, synthetic italic, or fallback fonts.

## 7. Google Fonts metadata and loading

Every final font must be hosted through Google Fonts unless I approve an exception during Phase A.

My website has a custom JavaScript loader that reads font declarations inside `<metadata>`. It loads my own hosted copy of a declared font when I have one, and Google’s otherwise. Preserve this element/attribute contract. Do not rename or namespace its elements without asking me.

### 7A. Metadata

Use this structure for each family/weight/style combination:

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

The example is structural only. Final approved blocks and SVGs must contain actual family names and URLs, not placeholders.

- Declare every distinct family/weight/style combination actually used, including weights used by the 4B section.
- Multiple declarations for a family may share one stylesheet URL requesting all its required faces.
- Reuse a declaration for repeated use of the same family, weight, and style.
- Do not declare unused fonts.
- Use the same family name in metadata and SVG text.
- Use `data-font-provider="google"`.
- Metadata supports my loader. It does not replace CSS imports.

### 7B. Mandatory import block

Immediately after `</metadata>`, include one `<defs>` block containing a `<style type="text/css">` element with CSS inside CDATA:

```xml
<defs>
  <style type="text/css"><![CDATA[
@import url("APPROVED_GOOGLE_FONTS_CSS_URL");
  ]]></style>
</defs>
```

- Include one `@import` per Google Fonts family actually used.
- Each URL must request every weight and style used for that family.
- The decoded import URL must match that family’s metadata source.
- Use actual supported Google Fonts CSS API syntax and faces.
- Do not use local paths, direct font-file URLs, `@font-face`, or Base64 fonts in this Google Fonts-only workflow.
- Do not include visual styling in this block.
- Put other needed SVG definitions in the same `<defs>` block.
- Do not use text-only subsets limited to the screenshot’s wording, because customers will edit the text later.

### 7C. XML URL handling

Escape `&` as `&amp;` inside XML attribute values. Use ordinary `&` inside the CSS CDATA block. Compare decoded URL values when checking metadata/import consistency; their raw serialized strings may differ because of XML escaping.

### 7D. Approved block preservation

During Phase A, provide the complete proposed metadata and import block. After approval:

- Copy the approved block into every applicable SVG unchanged.
- Do not omit imports because metadata exists, or metadata because imports exist.
- Do not silently change families, weights, styles, or URLs.
- If an additional face or font is needed, request approval before changing the block.
- If a source cannot be verified or is unavailable, resolve that dependency before final generation instead of silently omitting its import.

### 7E. Sources and font report

For every font, provide: family and Google Fonts specimen-page URL; whether it is an original, likely match, or substitute; the approved Google Fonts CSS URL; requested weights and styles; required language/character coverage and verification status; and relevant commercial web-use licensing information and uncertainty.

Do not invent sources or claim verification without checking. Do not provide font downloads or self-hosting instructions.

### 7F. Rendering limitations

The targets are the SVG served directly in a modern browser and the SVG inlined into my website. Do not claim that Google Fonts imports work in every image embedding context, design application, offline environment, or export tool. Font availability must be tested in the actual target environment when tools permit. An import appearing in the source is not evidence that it loaded.

## 8. Decorative artwork

Recreate all visible decorative artwork using native SVG paths and shapes: borders and frames, flourishes and floral decorations, geometric ornaments and lines, background patterns and decorative corners, and other visible artwork.

- Keep artwork separate from text.
- Do not simplify intricate artwork merely to reduce SVG length.
- Do not substitute generic ornaments or embed the screenshot.
- Disclose details that are approximate because the reference is unclear or insufficient. Do not label an approximation an exact trace.
- Do not add new artwork for the 4B section.
- Build artwork so the editor can move and recolor it correctly (Section 9D and 9E).

## 9. Editor-ready structure

The editor moves whole lines up and down when customers add, remove or resize them, keeps decorations with their lines, and recolors the design. These rules let the next stage switch that on without changing the design. None of them adds editor attributes.

### 9A. Paragraph spacing

- Within a paragraph, keep one consistent baseline-to-baseline spacing between lines, as in the reference.
- Between paragraphs, keep the reference’s larger gaps, clearly bigger than the line spacing.
- Report the line spacing and the gap after each paragraph in the compliance report.

### 9B. Order in the file

Write the text elements in reading order: top to bottom. Within a row, Hebrew runs right to left and English left to right. The editor lists the customer’s fields in file order.

### 9C. Safe area

Keep all text inside any border or frame, with breathing room. In Phase A, report the top and bottom limits that text must stay within: the inside edge of the frame, or about 36 units from the page edge if there is none.

### 9D. Artwork that belongs to text

- Draw each rule, divider, flourish or small ornament that sits beside or between lines of text as **its own element**, or its own `<g>` if it is made of several parts. Never merge it into one path with the border, the frame or another ornament. The next stage ties each one to the line it belongs to, so it moves with that line.
- Keep page borders, frames, corner ornaments and backgrounds as separate elements from those.
- Draw write-in lines (for example the blank line after “M” on a response card) as separate `<line>` elements.

### 9E. Colors

- Use **one exact hex value** for each color of the design, everywhere it appears. Do not vary a color in slightly different shades; the editor groups artwork by exact color when the customer changes colors.
- Use one black (or one near-black) consistently for black text and artwork.
- Make the paper a page-sized background rectangle. Do not draw visible artwork in white or near-white, except where it is meant to stay white.
- In Phase A, point out any artwork that must keep its own color whatever the customer chooses, such as a gold-foil element.

### 9F. Files

- A two-sided invitation is **two files**: the English side as `english.svg` and the Hebrew side as `hebrew.svg`. Mix & Match pairs any English side with any Hebrew side of the same occasion, so both use the same page size and are complete on their own.
- Other cards get descriptive names, such as `response.svg` or `aufruf.svg`.
- The files go in `templates/<occasion>/<design>/`, for example `templates/wedding/style-2/`.

## 10. Text sizing and page coverage

Preserve the reference’s text distribution, visual hierarchy, and intentional negative space.

- Approximately 0.4 inches of top and bottom text margin (about 29 units in this viewBox) is fallback guidance only, for when the screenshot does not reliably establish the original spacing.
- Do not redistribute or enlarge an otherwise faithful composition merely to reach this margin target.
- Treat all wording as one overall composition, not separate margin targets per block.
- Preserve natural spacing between sections, and distinguish intentional empty space from missing content.
- Avoid crowding, distortion, accidental clipping, or forced text stretching.
- If fitting the approved wording, or the 4B grandparents section, requires a layout adjustment, make the smallest necessary change and disclose it.

## 11. Coordinate accuracy

- Keep all intended page content within the 396 × 612 viewBox.
- Preserve proportions without stretching text or artwork.
- Match approved positions and spacing as closely as possible.
- Use appropriate text anchors, and keep related elements aligned.
- Avoid unintended clipping or overflow.
- Give every line explicit `x` and `y` positions.
- Any material difference between the original invitation’s aspect ratio and the required page must have been resolved during Phase A. Do not silently change the root dimensions or crop the design.

## 12. Output requirements

**Phase A output:**

- Transcription, venue replacement, and any 4B addition, shown separately.
- Layout analysis: which side each card is and its proposed file name, the paragraphs, the name lines (centered or staggered), the colors, the safe area, the 4B determination and scaling plan, and unresolved questions.
- Google Fonts plan and verification status.
- Complete proposed metadata and import block.
- Specific request for approval, then stop.

**Phase B output, after approval:**

- For each invitation file, its file name (Section 9F), then its complete SVG source in a code block, then the same source in a separate plain-text (not code) block.
- Font report: families, Google Fonts specimen pages, CSS URLs, weights/styles, coverage verification, and substitutions.
- A list of layout changes caused by 4B, with old and new values.
- Any unresolved dependencies or visual approximations.
- The compliance report in Section 13.

Do not return HTML, React, JavaScript, or a raster replacement. Do not include ellipses, omitted sections, or instructions to repeat unfinished artwork inside final SVG code. If the full result cannot fit in one response, explain before emitting incomplete code and propose generating one complete invitation at a time.

## 13. Final compliance report

Before returning Phase B, inspect the actual SVG and report:

**Page and text**

- Root width, height, and viewBox.
- Text match against the approved transcription, except the venue override and 4B addition.
- Venue wording, capitalization, included languages, and required line counts.
- Whether 4B applied, whether the added text matches the approved wording, whether its font family, fill and weights (400 and 500) match the Hebrew body text, and whether it sits at the end of the composition, inside the frame, without clipping, with the longest name line fitting.
- Every position or size changed to make room, with old and new values.
- Lettering kept as `<text>`/`<tspan>`, with no `transform` on any `<text>` and no `<textPath>` (or the disclosed exception).
- One `<text>` per visual line (grandparents’ columns excepted), and side-by-side lines sharing exactly the same `y`.
- Text typed in its displayed case, with no `text-transform` or faked small caps.
- Name lines: each name, title and honorific in its own tspan, and the `x` each name line centers on (or the designed position of staggered names).
- Hebrew/Yiddish logical order, `direction="rtl"` on every Hebrew `<text>`, the order of pieces in multi-tspan Hebrew lines, and any unresolved glyph issues.

**Editor-ready structure**

- The line spacing and the gap after each paragraph.
- Text elements written in reading order.
- Each text-adjacent rule or ornament drawn as its own element or `<g>`, separate from borders and frames.
- The design’s colors, each as one exact hex value, and any artwork that must keep its own color.
- The safe area text stays within.

**Fonts**

- Font families actually used, each line’s first `font-family` matching a declared family exactly.
- Metadata declaration count and `@import` count.
- Every used family has metadata and an import, and every used weight/style is requested and supported.
- Approved family names and decoded stylesheet URLs preserved.
- No unapproved local or third-party font sources.

**Other**

- No raster replacement or lettering converted to paths.
- No `data-field`, `data-label`, `data-editor-hidden`, `data-multiline` or other editor attributes.
- Decorative reconstruction limitations.
- Unnecessary transformations, clipping, or overflow concerns.
- Reference spacing preserved, with any margin fallback or layout adjustment disclosed.
- Unresolved dependencies.

Use only truthful testing labels:

- **XML validation:** “Tool-validated” (naming the method) or “Manually reviewed only.”
- **Browser rendering:** “Tested” (naming the actual environment and whether direct or inline SVG) or “Not tested.”
- **Font loading:** “Tested in the stated target environment” or “Not tested.”
- **Reference comparison:** “Compared against an actual render” or “Visual estimate only.”

Do not claim to have opened files, validated XML, tested fonts, rendered the SVG, or compared screenshots unless you actually did so. Correct missing declarations, imports, and other detectable mandatory omissions before returning the code. Do not claim full production validation based only on self-review.

## 14. Later revisions

When I request a correction:

- Modify the existing SVG rather than starting over.
- Change only the requested details and directly necessary dependencies.
- Preserve unrelated wording, coordinates, colors, artwork, fonts, and the Section 9 structure.
- Preserve the approved metadata/import block unless I approve a change.
- Return the complete revised SVG without omissions.
- Briefly identify what changed.

## Final instruction

Start with Phase A only and wait for my approval before Phase B.

Treat this as professional graphic reconstruction for a permanent commercial invitation master. Prioritize visual fidelity, editable text, a structure the editor can build on, complete font-loading infrastructure, and honest reporting of limitations. Do not add editor functionality.
