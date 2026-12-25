# style10 — informal (page 10 of the reference PDF)

**Card:** English informal · **File:** `style10/informal.svg` (master: `style10/informal-master.svg`) · **Catalog:** `templates/informals/style10/informal.svg`

## Phase A decisions (made without waiting, as asked)

### Transcription

| Original (reference) | Replacement |
|---|---|
| monogram: K | B |
| Zevy and Hindy Kalish (large capitals + small capitals) | Moshe and Tzipi Berger |

### Layout

- `B` — Pinyon Script 400 100, anchor `middle` at x=194.6, y=226.9, fill #BDBCBC
- `Moshe` · ` and ` · `Tzipi` · ` Berger` — Alegreya Sans SC 400 26, anchor `middle` at x=175.5, y=210.44, fill #231F20
- Safe area for text: y 18 to 240.
- Colors: #BDBCBC ×1, #231F20 (black) ×1

### Notes and approximations

- Sakkal Majalla with large first letters and small capitals → Alegreya Sans SC (a small-caps font by design), typed in mixed case so the capitals and small capitals come from the font.
- Flemish Script monogram K → Pinyon Script B in the same grey.

## Font report

Original fonts (from the PDF's embedded font names): Flemish Script BT (monogram); Sakkal Majalla

| Google family | Weights | Status | Specimen | CSS URL |
|---|---|---|---|---|
| Alegreya Sans SC | 400 | substitute | https://fonts.google.com/specimen/Alegreya+Sans+SC | https://fonts.googleapis.com/css2?family=Alegreya+Sans+SC:wght@400&display=swap |
| Pinyon Script | 400 | substitute | https://fonts.google.com/specimen/Pinyon+Script | https://fonts.googleapis.com/css2?family=Pinyon+Script&display=swap |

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
[{"label":"Informal","file":"templates/informals/style10/informal.svg","type":"svg"}]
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
- Font loading: Not tested — Google Fonts is unreachable from this workspace, so Chrome used fallback fonts.
- Reference comparison: Visual estimate only for lettering (fallback fonts); positions, frames and rules were compared against an actual render of the PDF.
