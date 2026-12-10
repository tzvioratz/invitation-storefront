TASK: RECREATE A BATCH OF BAR MITZVAH INVITATIONS AS EDITABLE SVG MASTERS

I am providing screenshots of bar mitzvah invitations in my next message, up to about 20 at once. Recreate each one as accurately as possible as its own SVG file. If a single screenshot contains two separate invitations or cards, create a separate SVG for each.

Each SVG will become a master design template for a custom online invitation editor built with HTML, CSS, and vanilla JavaScript.

THIS TASK IS EXCLUSIVELY ABOUT VISUAL RECONSTRUCTION. Do not add customer-editing functionality, field identifiers, or editor-specific attributes. A later editor-integration stage will handle those requirements.

Work in two phases:
PHASE A: For the whole batch, analyze each reference, transcribe its text, build one shared Google Fonts plan, and provide the font-loading infrastructure for approval. Do not generate any invitation SVG yet.
PHASE B: After I approve Phase A, generate the SVGs one invitation at a time, using the approved text, fonts, and loading blocks.

Do not start Phase B in the same response as Phase A. Start with Phase A only.

0. Batch Handling, Precedence, and Phase A Deliverables

0.1 Identifying invitations

* Number the invitations in the order the screenshots were uploaded: INV-01, INV-02, … INV-20. If a screenshot contains two invitations, label them INV-05a and INV-05b.
* Next to each number, give the uploaded image's file name if visible, and a two-to-five-word description (for example "gold floral frame, Hebrew").
* Use the same number in every report, every SVG file name, and every later revision. Name each SVG file `INV-01.svg`, `INV-05a.svg`, and so on.
* If a screenshot is not a bar mitzvah invitation (for example a wedding invitation, a response card, or an envelope), is too blurry or cropped to reconstruct, or duplicates another screenshot in the batch, flag it in Phase A and ask whether to include it. Do not silently skip or merge it.
* Each invitation is a single page and a separate SVG. Never combine invitations in one SVG.

0.2 Precedence
When requirements conflict, apply these priorities:

1. Exact venue/address override in Section 4A.
2. Grandparents-section rule in Section 4B.
3. Fixed SVG dimensions and editable-text requirements.
4. Required metadata and Google Fonts loading infrastructure.
5. Visual fidelity within those constraints.
6. Approximate margin guidance.

The venue override (4A) and the grandparents addition (4B) are the only authorized changes to the reference's wording or content.

0.3 Phase A deliverables
During Phase A, return, in this order:

Batch overview

* A table with one row per invitation: number, file name, description, language(s), aspect-ratio status (matches / mismatch), 4B applies (yes / no / unclear), fonts used (by Font Registry ID, see C), and open questions (yes / no).
* List of flagged screenshots (0.1) and what you need from me about each.

Then, for each invitation:

A. Text transcription

* Transcribe every visible word and character, preserving wording, capitalization, punctuation, and line breaks.
* Flag uncertain characters or words rather than guessing.
* Show separately: (1) the original transcription, (2) the venue replacement, and (3) any grandparents text that will be added under 4B.

B. Layout analysis

* Identify the actual invitation boundaries, excluding screenshot UI, shadows, and surrounding background.
* Describe aspect ratio, colors, margins, alignment, text blocks, hierarchy, and decorative artwork.
* Use the intended 396 × 612 coordinate system for approximate positions where practical.
* Report any material mismatch between the invitation's aspect ratio and the required page. Ask how to handle it; do not silently stretch or crop.
* State whether the invitation is Hebrew and whether it already has a grandparents section. If 4B applies, give the proposed placement and the scaling plan (see 4B).
* Keep this analysis concise. Describe what is needed to rebuild the design, not general commentary.

Then, once for the whole batch:

C. Shared Font Registry
Build one registry of every distinct font used anywhere in the batch, so the same font is declared identically in every SVG.

* Give each family a registry ID: F1, F2, F3, …
* Use one Google Fonts family per visual font, even if it appears on many invitations. Do not propose two different families for what is visually the same typeface on different invitations; if two invitations use similar but genuinely different typefaces, give them separate IDs and say why.
* For each family, report:

  * Exact proposed Google Fonts family.
  * Whether it is a confirmed original, likely identification, or substitute.
  * Visual reasons for the choice and meaningful differences from the references.
  * Google Fonts specimen-page URL and CSS stylesheet URL.
  * Every weight and style needed across the batch, including weights needed for 4B grandparents text, and which invitations use each face.
  * Required Hebrew, Yiddish, English, punctuation, numeral, and mark coverage, as applicable.
  * Verification status and any licensing uncertainty.

D. Approved font infrastructure

* For each registry family, return the exact `<font-declaration>` element for each weight/style face, and the exact `@import` line, using one stylesheet URL per family that requests every face used anywhere in the batch.
* Then, for each invitation, list which declarations (by registry ID and weight/style) its SVG will contain. In Phase B, each SVG's `<metadata>` and `<defs><style>` blocks are assembled by copying exactly those approved lines, unchanged.
* These must contain actual proposed families and URLs, not placeholders.

Distinguish verified facts from visual estimates. Do not claim that identity, availability, coverage, or licensing was checked unless you actually checked it. If browsing or inspection is unavailable, state what remains unverified.

Phase A length

* If Phase A for the whole batch cannot fit in one response, return the Batch Overview first, then invitations in order in groups that fit, ending each response with "Phase A: INV-01 to INV-06 of 20 done. Say 'continue' for the next group." Return the Shared Font Registry and infrastructure (C and D) after the last group.
* Never shorten or skip a transcription to make room.

Approval

* Ask me to approve or correct the transcriptions, layout decisions, font registry, and font-loading lines. Identify each specific unresolved dependency by invitation number. Then stop.
* I may approve the whole batch, or approve some invitations and correct others. Approved invitations may proceed to Phase B while corrections to others are resolved, provided the font registry they use is approved.
1. Visual Accuracy
Recreate each invitation as closely as possible to its screenshot, subject to the precedence rules in Section 0.

Preserve:

* Original layout and composition.
* Spacing, proportions, and alignment.
* Colors and background.
* Borders, frames, and decorative elements.
* Typography, font sizes, weights, and styles.
* Line spacing and positioning.
* Hebrew and English text placement.
* Original wording, punctuation, and line breaks, except the venue override and the grandparents addition.

Do not:

* Redesign or modernize the invitation.
* Simplify decorative elements merely to reduce code length.
* Invent additional artwork.
* Substitute generic decorative elements for original artwork.
* Rearrange text to make the design easier to code.
* Sacrifice visual accuracy to simplify SVG markup.
* Borrow artwork, layout, or wording from one invitation in the batch to fill gaps in another.

Pay particular attention to Hebrew positioning and appearance, and to decorative "Bar Mitzvah" / "בר מצוה" headings, which are often set in script or display lettering.

If a font cannot be identified or is unavailable through Google Fonts, propose the closest suitable Google Fonts alternative during Phase A. Disclose the substitution and wait for approval.

Identify details that cannot be faithfully resolved from the screenshot. Do not describe approximations as exact reproductions.

2. Exact SVG Dimensions
Use a 5.5 × 8.5 inch portrait page with this exact root for every invitation:

<svg xmlns="http://www.w3.org/2000/svg"width="5.5in"height="8.5in"viewBox="0 0 396 612">

All artwork and text must use this coordinate system. Do not introduce unnecessary nested coordinate systems or transformations. Resolve any material reference aspect-ratio mismatch during Phase A before generating the SVG.

3. SVG Structure and Compatibility
Create clean, readable SVG markup intended for modern browsers.
* Use native SVG elements.
* Use <text> and <tspan> for all lettering. Never convert text into paths.
* Use paths, shapes, and lines for decorative artwork.
* Do not embed the screenshot, raster artwork, or linked external artwork.
* Do not include JavaScript, HTML, React, or <foreignObject>.
* Do not use external CSS except the Google Fonts imports in Section 7.
* Use <style> only for those font imports.
* Put visual styling on SVG elements using presentation attributes or inline style attributes.
* Avoid unnecessary <g> transformations and complicated matrices.
* Do not use Inkscape-specific or Illustrator-specific features.
* Use unique IDs where needed. IDs only need to be unique within one SVG.
* Avoid filters, masks, and clipping paths unless genuinely necessary.
* Preserve the custom font metadata contract in Section 7.
* Report actual XML validation and browser testing honestly. Do not equate manually reviewed markup with a tested production file.
4. Text Reconstruction
Reproduce every visible word and character, except for the venue override (4A) and the grandparents addition (4B).
* Preserve spelling, Hebrew characters, punctuation, quotation marks, capitalization, and line breaks.
* Preserve the original separation between English and Hebrew.
* Do not translate, rewrite, or omit wording, including small captions.
* Use the transcription approved during Phase A.
* If previously unresolved text becomes consequential, ask rather than inventing it.
* Keep all lettering as actual <text> and <tspan> elements.
* Use separate <text> elements for distinct visual blocks.
* Use <tspan> for different typographic runs within a line as needed.

Do not add data-field, data-label, data-editor-hidden, data-multiline, data-center, or data-autofill. Those belong to the later editor-integration stage. The font metadata attributes required by Section 7 are allowed.

4A. Venue Address Override
Replace the venue and address wording with the following, using one <text> element per line.

English: exactly three lines, with capitalization exactly as shown:

ATERES ELKA
2905 WALNUT AVENUE
OWINGS MILLS, MARYLAND

Hebrew: exactly two lines, with no street line:

עטרת עלקא
אוויגס מילז, מרילנד

Rules:

* Use this wording instead of the reference's venue/address.
* If the reference shows more than one location (for example one shul for Tefillin and a hall for the seudah), replace only the main event's venue (normally the seudah) and reproduce the other location as-is. Report this in Phase A.
* If a venue's capitalization in the reference differs from the English lines above (for example title case), still use the capitalization shown above.
* Do not translate, transliterate, abbreviate, or respell it.
* Include the language blocks present in the reference. Do not invent an additional language block unless I request it.
* Required replacement line counts override the reference's venue line count.
* Preserve the venue area's position, alignment, font character, and approximate occupied space.
* Re-center the replacement lines within that area.
* Preserve the font size where it fits. If a change is necessary, make the smallest reasonable local adjustment and disclose it.
* Do not move unrelated text unless necessary and disclosed.
* Check that the longest line fits without clipping.
* If the reference has no venue at all, do not add one. Report it.

4B. Hebrew Grandparents Section (Conditional Addition)

When it applies. This section applies only if the invitation contains a Hebrew text block and has no grandparents section. A grandparents section means Hebrew names of the bar mitzvah boy's grandparents (and sometimes great-grandparents), usually in two columns near the bottom, often under a "תפארת בנים אבותם" or "זקני הבר מצוה" line.

* If the reference already has a grandparents section, reproduce it as-is under the normal rules and do not add another.
* If the invitation has no Hebrew, do not add anything.
* If the reference has a heading line ("תפארת בנים אבותם" or "זקני הבר מצוה") but no grandparent names, keep that line where it is, add only the two name columns, and do not duplicate the line.
* If it is unclear whether a section exists, ask in Phase A rather than guessing.

What to add. Add the section at the end of the composition, below all existing content. Use this default text and structure. The example below shows structure, text, positions, sizes, and weights only. Do not copy any data-\* attributes into it.

Heading line, centered:

<text x="198" y="540" font-size="10" font-weight="400" text-anchor="middle">תפארת בנים אבותם</text>

Paternal side (father's parents, right column), two lines, centered at x=285:

<text x="285" y="560" font-size="10" font-weight="500" text-anchor="middle"><tspan x="285" dy="0">הרב חיים מנחם וחוה בערגער</tspan><tspan x="285" dy="17">מרת יהודית רייך</tspan></text>

Maternal side (mother's parents, left column), two lines, centered at x=118:

<text x="118" y="560" font-size="10" font-weight="500" text-anchor="middle"><tspan x="118" dy="0">הרב משה ולאה בראון</tspan><tspan x="118" dy="17">הרב יצחק מאיר ושרה פרידמאן</tspan></text>

Treat the y-values (540 and 560), the x-values, and the 17-unit line spacing as starting values. Re-derive them to suit each invitation's final composition.

Font. The grandparents text must match the invitation's own Hebrew typography.

* Use the same Google Fonts family as that invitation's main Hebrew body text, and the same fill color.
* Use weight 400 for the heading line and 500 for the names, as in the example, if the approved family supports them. If it does not, use the nearest supported weights, disclose this, and never rely on synthetic bold.
* Declare every added weight in the Shared Font Registry and in that invitation's metadata and import block.
* Apply the Hebrew direction rules in Section 5. Keep names in logical Unicode order, with direction="rtl" and suitable unicode-bidi, and confirm that the centered alignment renders correctly.

Fitting and scaling. Adding the section must not break the composition.

* First, use any existing empty space at the bottom.
* If more room is needed, make the smallest uniform adjustment to the existing content: first tighten inter-block spacing, then scale text sizes, preserving the reference's hierarchy and proportions.
* Never stretch text non-uniformly, crop, or overlap decorative borders or artwork.
* Keep all content inside the viewBox and inside any border or frame.
* Keep the added section visually subordinate to the main text. Its size should be at or below the smallest existing Hebrew body text.
* Keep the bottom text margin at or above the Section 9 fallback guidance where the reference allows.
* Check that the longest name line, "הרב יצחק מאיר ושרה פרידמאן", fits its column without clipping and without colliding with the opposite column. If it does not fit, make the smallest local size reduction and disclose it.
* Disclose every position and size that changed because of this addition, listing the old and new values.

Phase A for 4B. For each invitation, report whether the grandparents section is present, show the proposed placement and scaling plan, show the added text separately in the transcription, and ask me to approve it before Phase B.

5. Hebrew and Right-to-Left Text
The invitations may contain Hebrew, Yiddish, and English.
* Preserve the approved text in logical Unicode order. Never manually reverse Hebrew characters.
* Use direction="rtl" for Hebrew/Yiddish blocks where appropriate.
* Use appropriate unicode-bidi styling only where needed. Select its value for the actual content rather than applying one value blindly.
* Preserve punctuation and quotation marks, including geresh and gershayim (׳ ״) as they appear.
* Separate mixed-language runs where necessary.
* Maintain the reference's visual alignment.
* Prevent text overflow.
* Do not add whitespace or modify wording to compensate for positioning problems.
* Report missing font characters or marks instead of accepting silent fallback.
* Verify the rendered result when testing tools are available. Do not assume direction attributes alone guarantee correct visual placement.
6. Typography and Google Fonts Selection
Typography is central to visual accuracy. Use Google Fonts for every font in every SVG unless I explicitly approve an exception.

Selection priority:

1. Identify the original font where possible.
2. If it is available through Google Fonts and suitable for the required characters, propose it.
3. Otherwise, propose the closest visually matching Google Fonts substitute and disclose meaningful differences.
4. If no Google Fonts option is sufficiently close, report the limitation during Phase A and wait for a decision.

An original commercial or specialized font may be identified in the report, but do not use it in the SVG without an approved exception.

Compare letter shapes and proportions, stroke thickness and contrast, serif characteristics, character spacing, Hebrew letterforms, swashes and ligatures, script characteristics, and overall appearance.

Pay particular attention to traditional Jewish invitation typography. Do not treat fonts as interchangeable merely because they share a category.

Across the batch, reuse a registry family whenever it is the best match. Do not choose a different family for the same typeface on a different invitation just for variety.

Verify actual Google Fonts availability, supported weights/styles, and required character coverage when tools allow. Do not invent font names or availability. Label unverified details honestly.

Keep text as <text>/<tspan>. Explicitly specify font-family, font-size, font-weight, font-style, fill, and text-anchor on each text element or on runs where they differ. Use supported, approved weights and styles. Do not silently rely on synthetic bold, synthetic italic, or fallback fonts.

7. Google Fonts Metadata and Loading
Every final font must be hosted through Google Fonts unless I approve an exception during Phase A.

My website has a custom JavaScript loader that reads font declarations inside <metadata>. Preserve this existing element/attribute contract. Do not rename or namespace its elements without asking me.

7A. Metadata. Use this structure for each family/weight/style combination:

<metadata><font-declarationdata-font-family="Actual Font Family"data-font-provider="google"data-font-source="APPROVED\_GOOGLE\_FONTS\_CSS\_URL"data-font-weight="400"data-font-style="normal" />
</metadata>

The example is structural only. Final approved blocks and SVGs must contain actual family names and URLs, not placeholders.

* In each SVG, declare every distinct family/weight/style combination actually used in that SVG, including weights used by the 4B section.
* Do not declare faces that are used elsewhere in the batch but not in that SVG.
* Multiple declarations for a family may share one stylesheet URL requesting all its required faces. Use the same approved registry URL for a family in every SVG, even if a given SVG uses only some of its faces.
* Reuse a declaration for repeated use of the same family, weight, and style.
* Do not declare unused fonts.
* Use the same family name in metadata and SVG text.
* Use data-font-provider="google".
* Metadata supports my loader. It does not replace CSS imports.

7B. Mandatory import block. Immediately after </metadata>, include one <defs> block containing a <style type="text/css"> element with CSS inside CDATA:

<defs><style type="text/css"><!\[CDATA\[@import url("APPROVED\_GOOGLE\_FONTS\_CSS\_URL");]]></style>
</defs>

* Include one @import per Google Fonts family actually used in that SVG.
* Each URL must be the approved registry URL for that family.
* The decoded import URL must match that family's metadata source.
* Use actual supported Google Fonts CSS API syntax and faces.
* Do not use local paths, direct font-file URLs, @font-face, or Base64 fonts in this Google Fonts-only workflow.
* Do not include visual styling in this block.
* Put other needed SVG definitions in the same <defs> block.
* Do not use text-only subsets limited to the screenshot's wording, because customers will edit the text later.

7C. XML URL handling. Escape \& as \& inside XML attribute values. Use ordinary \& inside the CSS CDATA block. Compare decoded URL values when checking metadata/import consistency. Their raw serialized strings may differ because of XML escaping.

7D. Approved block preservation. During Phase A, provide the complete proposed registry declarations and import lines, and each invitation's list of faces. After approval:

* Assemble each SVG's blocks by copying the approved lines unchanged.
* Do not omit imports because metadata exists, or metadata because imports exist.
* Do not silently change families, weights, styles, or URLs.
* If an additional face or font is needed, request approval before changing the registry. A registry change applies to every SVG that uses that family, including ones already delivered; list which delivered SVGs would need updating.
* If a source cannot be verified or is unavailable, resolve that dependency before final generation instead of silently omitting its import.

7E. Sources and font report. For every registry font, provide:

* Family and Google Fonts provider/specimen-page URL.
* Whether it is an original, likely match, or substitute.
* Approved Google Fonts CSS URL.
* Requested weights and styles.
* Required language/character coverage and verification status.
* Relevant commercial web-use licensing information and uncertainty.

Do not invent sources or claim verification without checking. Do not provide font downloads or self-hosting instructions.

7F. Rendering limitations. The targets are the SVG served directly in a modern browser and the SVG inlined into my website. Do not claim that Google Fonts imports work in every image embedding context, design application, offline environment, or export tool. Font availability must be tested in the actual target environment when tools permit. An import appearing in the source is not evidence that it loaded.

8. Decorative Artwork
Recreate all visible decorative artwork using native SVG paths and shapes: borders and frames, flourishes and floral decorations, geometric ornaments and lines, background patterns and decorative corners, and other visible artwork (for example tefillin, tallis, sefer Torah, or Jerusalem motifs common on bar mitzvah invitations).
* Keep artwork separate from editable text.
* Do not simplify intricate artwork merely to reduce SVG length.
* Do not substitute generic ornaments or embed the screenshot.
* Disclose details that are approximate because the reference is unclear or insufficient. Do not label an approximation an exact trace.
* Do not add new artwork for the 4B section.
9. Text Sizing and Page Coverage
Preserve the reference's text distribution, visual hierarchy, and intentional negative space.
* Approximately 0.4 inches of top and bottom text margin (about 29 units in this viewBox) is fallback guidance only, for when the screenshot does not reliably establish the original spacing.
* Do not redistribute or enlarge an otherwise faithful composition merely to reach this margin target.
* Treat all wording as one overall composition, not separate margin targets per block.
* Preserve natural spacing between sections.
* Avoid crowding, distortion, accidental clipping, or forced text stretching.
* Distinguish intentional empty space from missing content.
* If fitting the approved wording, or the 4B grandparents section, requires a layout adjustment, make the smallest necessary change and disclose it.
10. Coordinate Accuracy
* Keep all intended page content within the 396 × 612 viewBox.
* Preserve proportions without stretching text or artwork.
* Match approved positions and spacing as closely as possible.
* Use appropriate text anchors.
* Keep related elements aligned.
* Avoid unintended clipping or overflow.
* Use explicit line positions where needed for reliable reconstruction.
* Any material difference between an invitation's aspect ratio and the required page must have been resolved during Phase A. Do not silently change the root dimensions or crop the design.
* Never position words with separate absolute x values. For a justified line, use one <text> at the column's center with text-anchor="middle" and data-justify="<column width>".
11. Output Requirements

PHASE A OUTPUT (whole batch):

* Batch overview table and flagged screenshots.
* For each invitation: transcription, venue replacement, and any 4B addition, shown separately; layout analysis, 4B determination and scaling plan, and unresolved questions.
* Shared Font Registry with verification status.
* Registry declarations and import lines, and each invitation's list of faces.
* Specific request for approval, listing open questions by invitation number, then stop.

PHASE B OUTPUT, AFTER APPROVAL, ONE INVITATION PER RESPONSE:
Generate invitations in number order, one complete invitation per response, so no SVG is ever cut short. Begin each response with "INV-03 (3 of 20)". For each invitation return:

* Complete SVG source in a code block, preceded by its file name (for example `INV-03.svg`).
* Complete SVG source in a separate text (not code) block.
* Font report for this invitation: registry families used, weights/styles, coverage verification, and substitutions.
* A list of layout changes caused by 4A and 4B, with old and new values.
* Any unresolved dependencies or visual approximations.
* The compliance report in Section 12.

End each response with: "Next: INV-04. Say 'continue', or name an invitation to revise."

If one invitation is simple and short enough that two complete invitations clearly fit, you may return two, but never start an SVG you cannot finish in the same response.

Skip invitations I have not yet approved, note them, and return to them once approved.

After the last invitation, return a Batch Summary: every invitation number, its status (delivered / skipped / waiting on a question), whether 4B applied, any registry fonts it uses, and any outstanding issues.

Do not return HTML, React, JavaScript, or a raster replacement. Do not include ellipses, omitted sections, or instructions to repeat unfinished artwork inside final SVG code.

12. Final Compliance Report (per invitation)
Before returning each SVG in Phase B, inspect the actual SVG and report:
* Invitation number and file name.
* Root width, height, and viewBox.
* Text match against the approved transcription, except the venue override and 4B addition.
* Venue wording, capitalization, included languages, and required line counts.
* Whether 4B applied, and if so, whether the added text matches the approved wording.
* Whether the grandparents font family and fill match the invitation's Hebrew body text, and whether weights 400 and 500 are supported.
* Whether the grandparents section sits at the end of the composition, inside the frame, without clipping, and with the longest name line fitting.
* Every position or size changed to make room, with old and new values.
* Editable <text>/<tspan> lettering preserved.
* Hebrew/Yiddish logical order, direction, and any unresolved glyph issues.
* Font families actually used, by registry ID.
* Metadata declaration count.
* @import count.
* Every used family has metadata and an import.
* Every used weight/style is requested and supported.
* Approved registry family names and decoded stylesheet URLs preserved exactly.
* No unapproved local or third-party font sources.
* No raster replacement or lettering converted to paths.
* No data-field, data-label, data-editor-hidden, data-multiline, data-center, or data-autofill attributes.
* Decorative reconstruction limitations.
* Unnecessary transformations, clipping, or overflow concerns.
* Reference spacing preserved, with any margin fallback or layout adjustment disclosed.
* Unresolved dependencies.

Use only truthful testing labels:

* XML validation: "Tool-validated" (naming the method) or "Manually reviewed only."
* Browser rendering: "Tested" (naming the actual environment and whether direct or inline SVG) or "Not tested."
* Font loading: "Tested in the stated target environment" or "Not tested."
* Reference comparison: "Compared against an actual render" or "Visual estimate only."

Do not claim to have opened files, validated XML, tested fonts, rendered the SVG, or compared screenshots unless you actually did so. Correct missing declarations, imports, and other detectable mandatory omissions before returning the code. Do not claim full production validation based only on self-review.

13. Later Revisions
When I request a correction, I will name the invitation number (for example "INV-07: move the date up").
* Modify that invitation's existing SVG rather than starting over.
* Change only the requested details and directly necessary dependencies.
* Do not change any other invitation unless I ask, or unless the change is to a shared registry font (see 7D), in which case list every affected invitation and ask first.
* Preserve unrelated wording, coordinates, colors, artwork, and fonts.
* Preserve the approved metadata/import block unless I approve a change.
* Return the complete revised SVG without omissions.
* Briefly identify what changed.

FINAL INSTRUCTION
Start with Phase A for the whole batch only, and wait for my approval before Phase B.

Treat this as professional graphic reconstruction of permanent commercial invitation masters. Prioritize visual fidelity, editable text, complete and consistent font-loading infrastructure across the batch, and honest reporting of limitations. Do not add editor functionality.

