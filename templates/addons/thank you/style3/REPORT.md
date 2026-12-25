# style3 — informal (page 3 of the reference PDF)

**Card:** English informal · **File:** `style3/informal.svg` (master: `style3/informal-master.svg`) · **Catalog:** `templates/informals/style3/informal.svg`

## Phase A decisions (made without waiting, as asked)

### Transcription

| Original (reference) | Replacement |
|---|---|
| AHARON AND MIRIAM YOSELOVSKY | B |
| monogram: Y | MOSHE AND TZIPI BERGER |

### Layout

- `B` — Monsieur La Doulaise 400 55, anchor `middle` at x=294.8, y=225.85, fill #231F20
- `MOSHE` · ` AND ` · `TZIPI` · ` BERGER` — Montserrat 400 9.2, anchor `end` at x=277.81, y=222.03, letter-spacing 2.35, fill #231F20
- Safe area for text: y 18 to 238.
- Colors: #231F20 (black) ×2

### Notes and approximations

- Monogram Y (Splendid) → B in Monsieur La Doulaise, centred on the original monogram's ink centre.
- The names line keeps its right edge under the monogram (text-anchor end), as in the reference.

## Font report

Original fonts (from the PDF's embedded font names): Engravers Gothic BT; Splendid (monogram)

| Google family | Weights | Status | Specimen | CSS URL |
|---|---|---|---|---|
| Monsieur La Doulaise | 400 | substitute | https://fonts.google.com/specimen/Monsieur+La+Doulaise | https://fonts.googleapis.com/css2?family=Monsieur+La+Doulaise&display=swap |
| Montserrat | 400 | substitute | https://fonts.google.com/specimen/Montserrat | https://fonts.googleapis.com/css2?family=Montserrat:wght@400&display=swap |

Character coverage needed: Basic Latin letters and & only. Availability, weights, coverage and licences come from my knowledge of Google Fonts (all are OFL or Apache families); they were **not verified online** in this session because fonts.googleapis.com is blocked here.

## Field inventory (stage 2)

| data-field / id | data-label | Visible | data-block |
|---|---|---|---|
| `eng_informal_monogram` | Monogram Letter | visible | `monogram` |
| `eng_informal_chosson` | Chosson's Name | visible | `names` |
| `eng_informal_names_connector` | Names Connector | hidden | `names` |
| `eng_informal_kallah` | Kallah's Name | visible | `names` |
| `eng_informal_surname` | Family Name | visible | `names` |

Non-canonical names (informal set, not in the invitation tables): all of the above use the `informal_` card identifier so they never collide with invitation fields. `monogram` is a new `data-block` name.

Catalog entry:

```json
[{"label":"Informal","file":"templates/informals/style3/informal.svg","type":"svg"}]
```

## Compliance report

- Root: `width="4.875in" height="3.5in" viewBox="0 0 351 252"`.
- 2 `<text>` elements, one per visual line; no `transform` on any `<text>`; no rotated lettering; no `<textPath>`.
- Text typed in displayed case; no `text-transform`. Small-caps fonts (where used) are small caps by design.
- Names lines: first names, connector and family name in separate tspans; spaces inside the connector/family-name values; no whitespace between tspans.
- Hebrew: not applicable.
- Text-adjacent artwork drawn as separate elements; page frames separate.
- Fonts: 2 families, 2 metadata declarations, 2 `@import`s; each line's first `font-family` matches a declaration.
- No raster images, no lettering converted to paths. Master has no editor attributes; template adds them.
- Stage 2: `id` = `data-field` on every field owner; first names `data-required`; connector hidden with `data-name="false"`; every `<text>` has `data-block`; `data-move-with` only on text-adjacent artwork; `data-flow-top`/`data-flow-bottom` set from the design's own extents; no `data-center` (two equal names per line), no autofill, no multiline.

Testing labels:
- XML validation: Tool-validated (xmllint --noout) for both files.
- Browser rendering: Tested (headless Google Chrome, SVG opened directly). Master and template render pixel-identical.
- Font loading: Not tested — Google Fonts is unreachable from this workspace, so Chrome used fallback fonts except locally installed Montserrat, which rendered with the real family.
- Reference comparison: Visual estimate only for lettering (fallback fonts); positions, frames and rules were compared against an actual render of the PDF.
