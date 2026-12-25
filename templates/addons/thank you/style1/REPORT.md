# style1 — informal (page 1 of the reference PDF)

**Card:** English informal · **File:** `style1/informal.svg` (master: `style1/informal-master.svg`) · **Catalog:** `templates/informals/style1/informal.svg`

## Phase A decisions (made without waiting, as asked)

### Transcription

| Original (reference) | Replacement |
|---|---|
| Yaakov and Miriam Bracha Kirzner | Moshe and Tzipi Berger |

### Layout

- `Moshe` · ` and ` · `Tzipi` · ` Berger` — Cormorant SC 600 12.7, anchor `middle` at x=175.98, y=227.98, letter-spacing 0.96, fill #231F20
- Artwork: page frame with gap (page artwork)
- Safe area for text: y 30 to 238.
- Colors: #231F20 (black) ×2

### Notes and approximations

- Original draws a full rectangle and hides part of the bottom rule under a white box. Rebuilt as one open path with a gap, so no white artwork is needed. The gap was re-sized for the shorter wording (85.5–265.5, was 50.6–300.4).
- Minion Pro small caps → Cormorant SC SemiBold (substitute).

## Font report

Original fonts (from the PDF's embedded font names): Minion Pro (small caps)

| Google family | Weights | Status | Specimen | CSS URL |
|---|---|---|---|---|
| Cormorant SC | 600 | substitute | https://fonts.google.com/specimen/Cormorant+SC | https://fonts.googleapis.com/css2?family=Cormorant+SC:wght@600&display=swap |

Character coverage needed: Basic Latin letters and & only. Availability, weights, coverage and licences come from my knowledge of Google Fonts (all are OFL or Apache families); they were **not verified online** in this session because fonts.googleapis.com is blocked here.

## Field inventory (stage 2)

| data-field / id | data-label | Visible | data-block |
|---|---|---|---|
| `eng_informal_chosson` | Chosson's Name | visible | `names` |
| `eng_informal_names_connector` | Names Connector | hidden | `names` |
| `eng_informal_kallah` | Kallah's Name | visible | `names` |
| `eng_informal_surname` | Family Name | visible | `names` |

Non-canonical names (informal set, not in the invitation tables): all of the above use the `informal_` card identifier so they never collide with invitation fields. `monogram` is a new `data-block` name.

Catalog entry:

```json
[{"label":"Informal","file":"templates/informals/style1/informal.svg","type":"svg"}]
```

## Compliance report

- Root: `width="4.875in" height="3.5in" viewBox="0 0 351 252"`.
- 1 `<text>` elements, one per visual line; no `transform` on any `<text>`; no rotated lettering; no `<textPath>`.
- Text typed in displayed case; no `text-transform`. Small-caps fonts (where used) are small caps by design.
- Names lines: first names, connector and family name in separate tspans; spaces inside the connector/family-name values; no whitespace between tspans.
- Hebrew: not applicable.
- Text-adjacent artwork drawn as separate elements; page frames separate.
- Fonts: 1 families, 1 metadata declarations, 1 `@import`s; each line's first `font-family` matches a declaration.
- No raster images, no lettering converted to paths. Master has no editor attributes; template adds them.
- Stage 2: `id` = `data-field` on every field owner; first names `data-required`; connector hidden with `data-name="false"`; every `<text>` has `data-block`; `data-move-with` only on text-adjacent artwork; `data-flow-top`/`data-flow-bottom` set from the design's own extents; no `data-center` (two equal names per line), no autofill, no multiline.

Testing labels:
- XML validation: Tool-validated (xmllint --noout) for both files.
- Browser rendering: Tested (headless Google Chrome, SVG opened directly). Master and template render pixel-identical.
- Font loading: Not tested — Google Fonts is unreachable from this workspace, so Chrome used fallback fonts.
- Reference comparison: Visual estimate only for lettering (fallback fonts); positions, frames and rules were compared against an actual render of the PDF.
