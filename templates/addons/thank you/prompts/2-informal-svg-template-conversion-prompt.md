# SVG template conversion prompt for informals (stage 2)

Adapted from the wedding invitation stage-2 prompt (Dec 20, 2026 · @tzvi).

## Task: convert an approved informal SVG into an editable template

I am giving you an informal SVG that has already been reconstructed and approved (stage 1). Convert it into a production template for my online editor. Add editing infrastructure (attributes and ids). Do not change how the card looks.

The editor:
- Finds editable fields by `data-field` and shows customers each field's `data-label`.
- Loads fonts declared in `<metadata>` (Section 9).
- Hides less common fields behind "Show all fields" (`data-editor-hidden`).
- Lets customers add, remove, resize and space lines, then reflows the card; decorations can move with their lines (Section 11).
- Lets customers change letter case per line and capitalizes English names (Section 12).
- Recolors artwork and text (Section 13).

Informals are sold alongside the invitation, so **their field names must never collide with invitation field names**. Every informal field uses the `informal_` card identifier after the language prefix (Section 4).

CRITICAL: THIS IS AN EDITOR-INTEGRATION TASK, NOT A DESIGN TASK.

## 1. Preserve the existing design

Do not change dimensions, `viewBox`, coordinates, fonts, sizes, weights, colors, anchors, artwork or text. The result must render identically to the supplied SVG.

Authorized adjustments (report each one):
1. **Hebrew direction**: add `direction="rtl"` to any Hebrew `<text>` missing it.
2. **Real capitals**: replace CSS `text-transform` or faked small caps with typed characters.
3. **Styling as attributes**: copy class-only `font-family`, `font-size`, `font-weight`, `fill` onto the `<text>` as attributes.
4. **Line structure for reflow**: only the changes Section 11 allows.

Informals have no single-name lines with a title or honorific, so `data-center` is not used and the center `x` of names lines is not changed.

## 2. Editable text fields

Every visible piece of text, including monogram letters, is a field with `data-field` and `data-label`. Text stays `<text>`/`<tspan>`.

Optional attributes, only where they apply: `data-required="true"` (on both first names), `data-maxlength="N"`, `data-placeholder="…"`, `data-advanced="false"` (only for lettering that is part of the artwork and must never be restyled).

## 3. Field visibility

Normal fields (no `data-editor-hidden`): first names, family name, monogram letters.
Hidden fields (`data-editor-hidden="true"`): connector words ("and", "&", "ו"), and any fixed wording.

## 4. Field names and ids

### A. Prefix
English cards `eng_informal_`, Hebrew cards `heb_informal_`. The `informal_` part is the card identifier (it is what keeps these names apart from the invitation's `eng_chosson`, `heb_kallah`, …).

### B. Canonical informal names

| Content | English card | Hebrew card | Label |
|---|---|---|---|
| Husband's first name | `eng_informal_chosson` | `heb_informal_chosson` | Chosson's Name |
| Wife's first name | `eng_informal_kallah` | `heb_informal_kallah` | Kallah's Name |
| Word between the names ("and", "&", " ו") | `eng_informal_names_connector` | `heb_informal_names_connector` | Names Connector |
| Family name | `eng_informal_surname` | `heb_informal_surname` | Family Name |
| Single monogram letter | `eng_informal_monogram` | `heb_informal_monogram` | Monogram Letter |
| Monogram, left letter | `eng_informal_monogram_left` | `heb_informal_monogram_left` | Monogram Left Initial |
| Monogram, center letter | `eng_informal_monogram_center` | `heb_informal_monogram_center` | Monogram Center Initial |
| Monogram, right letter | `eng_informal_monogram_right` | `heb_informal_monogram_right` | Monogram Right Initial |

Use "chosson" and "kallah" in identifiers, never husband, wife, chassan, kalah. For anything else use the same prefix and a clear lowercase name, and list it in the Naming Report.

### C. Ids
Each field owner's `id` equals its `data-field`. For a one-part line the `<text>` owns the field; for a multi-part line each `<tspan>` owns its own field and the `<text>` has none. Duplicates: the second occurrence gets `2` appended (`eng_informal_surname2`), and so on; report every suffix. Do not rename artwork ids.

### D. Labels
Readable labels, no underscores or prefixes. Both first names' labels contain "Name". The family name's label contains "Name", so "Just the names" coloring includes it.

## 5. Partial-line editing

Keep each visual line as one `<text>`. Give each part its own tspan field: first name, connector, first name, family name. Keep spaces inside the connector and family-name values; never add whitespace between adjacent tspans; keep any `dx`/`dy` and per-tspan font overrides already present. Use `xml:space="preserve"` on multi-part lines.

## 6. (Not used for informals)

There are no grandparents' blocks or multiline fields on informals. Do not use `data-multiline`.

## 7. Centered names

Names lines on informals hold two equally important names, so do not add `data-center`. Report this in the "Centered names" section.

## 8. Multiple designs

One design per file. Never merge designs.

## 9. Fonts

Keep every `<font-declaration>` intact. Do not change families or URLs or add unused declarations. If a used weight lacks a declaration, add it only if needed and report it. Each line's first `font-family` must match a declared family.

## 10. Files and catalog

- File: `informal.svg` in its own folder, `style1/`, `style2/`… Catalog path `templates/informals/styleN/informal.svg`.
- Informals are single-card designs and are not used in Mix & Match.
- Catalog `pages` entry:

```json
[{"label":"Informal","file":"templates/informals/style1/informal.svg","type":"svg"}]
```

## 11. Line layout and reflow

### A. One line, one `<text>`
Numeric `x` and `y`; side-by-side lines share exactly the same `y`. No `transform` on an editable `<text>`. Rotated lettering lives in a wrapping `<g transform="rotate(…)">`, which is allowed; flag those lines (they reflow along the rotated axis).

### B. `data-block`
Add to every `<text>`:

| Paragraph | `data-block` |
|---|---|
| First names, connector, family name (on one line or several) | `names` |
| Monogram letters | `monogram` |

### C. Fixed panels
Informals have no fixed panels: do not add `data-flow-remove` or `data-block-align`.

### D. Safe area
Informals are small and often place text near the edges, so always set `data-flow-top` and `data-flow-bottom` on `<svg>`: just inside the frame on framed designs, otherwise about 18 units from the edges, never cutting into space the design already uses. Report the values and why.

### E. `data-move-with`
Add to every decoration that belongs to text: underlines and side rules (tie to the names line's `…_chosson` field, or to `…_surname` for rules beside the family name), monogram bars, wreaths and bands (tie to the monogram letter field). Wrap multi-element ornaments in a `<g>`. Never on page frames, backgrounds or corner ornaments.

### F–G
No write-in lines. No monogram anchor needed unless background artwork follows the first text.

## 12. Names and letter case

Text is typed in its displayed case. English name fields are capitalized automatically by id/label; add `data-capitalize` only where that rule would be wrong. Add `data-name="false"` to the connector (its id contains "names"). Do not tag Hebrew lines.

## 13. Color

Report the colors (black yes/no, then other hex values, most used first). Add `data-recolor="false"` only for artwork that must keep its own color. White artwork that must stay white (a cutting band) needs no attribute; report it. Report any embedded `<image>` (there should be none).

## 14. Autofill

Informals carry no dates or times. Do not add `data-autofill`.

## 15. Final quality check

- [ ] Renders identically to the supplied SVG; authorized adjustments reported.
- [ ] Every visible piece of text (monograms included) is a field with a unique `data-field` and `data-label`.
- [ ] All names use the `eng_informal_` / `heb_informal_` names in Section 4, so none collides with an invitation field.
- [ ] `id` equals `data-field` on every field owner; no child shares its parent's id.
- [ ] Connectors hidden and `data-name="false"`; first names `data-required="true"`.
- [ ] One `<text>` per line; no `transform` on `<text>`; rotated groups flagged.
- [ ] Every `<text>` has `data-block`; `data-flow-top`/`data-flow-bottom` set with reasons.
- [ ] Every text-adjacent decoration has `data-move-with` pointing at an existing field; frames do not.
- [ ] Hebrew `<text>` has `direction="rtl"`, tspans in reading order.
- [ ] Fonts intact and matching.
- [ ] No `data-autofill`, `data-multiline` or `data-center`.
- [ ] Valid XML; `viewBox` unchanged.

## 16. Output requirements

In order: the complete SVG and its file name; the catalog entry; field inventory (field, id, label, visible/hidden, block); Naming Report; authorized adjustments; centered names; reflow (blocks, `data-move-with`, flow values, flagged lines); case and color; compatibility concerns. No HTML, React or JavaScript.
