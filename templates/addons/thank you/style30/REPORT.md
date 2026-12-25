# style30 — informal (page 30 of the reference PDF)

**Card:** English informal · **File:** `style30/informal.svg` (master: `style30/informal-master.svg`) · **Catalog:** `templates/informals/style30/informal.svg`

## Phase A decisions (made without waiting, as asked)

### Transcription

| Original (reference) | Replacement |
|---|---|
| monogram: E | B | M |
| ELI AND BATSHEVA SHAPIRO | T |
|  | MOSHE AND TZIPI BERGER |

### Layout

- `M` — Cormorant Garamond 300 42.11, anchor `end` at x=170.13, y=122.02, fill #231F20
- `T` — Cormorant Garamond 300 42.11, anchor `start` at x=180.19, y=122.02, fill #231F20
- `MOSHE` · ` AND ` · `TZIPI` · ` BERGER` — Cormorant Garamond 500 14, anchor `middle` at x=179.93, y=222.46, letter-spacing 0.56, fill #231F20
- Artwork: bar between initials (moves with `eng_informal_monogram_left`)
- Safe area for text: y 18 to 240.
- Colors: #231F20 (black) ×4

### Notes and approximations

- Cormorant Garamond is the original font. Monogram E|B → M|T (the two first names). The bar is a glyph in the reference; rebuilt as a <line>.

## Font report

Original fonts (from the PDF's embedded font names): Cormorant Garamond Medium / Light; Avalon (bar)

| Google family | Weights | Status | Specimen | CSS URL |
|---|---|---|---|---|
| Cormorant Garamond | 300, 500 | confirmed original | https://fonts.google.com/specimen/Cormorant+Garamond | https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@300;500&display=swap |

Character coverage needed: Basic Latin letters and & only. Availability, weights, coverage and licences come from my knowledge of Google Fonts (all are OFL or Apache families); they were **not verified online** in this session because fonts.googleapis.com is blocked here.

## Field inventory (stage 2)

| data-field / id | data-label | Visible | data-block |
|---|---|---|---|
| `eng_informal_monogram_left` | Monogram Left Initial | visible | `monogram` |
| `eng_informal_monogram_right` | Monogram Right Initial | visible | `monogram` |
| `eng_informal_chosson` | Chosson's Name | visible | `names` |
| `eng_informal_names_connector` | Names Connector | hidden | `names` |
| `eng_informal_kallah` | Kallah's Name | visible | `names` |
| `eng_informal_surname` | Family Name | visible | `names` |

Non-canonical names (informal set, not in the invitation tables): all of the above use the `informal_` card identifier so they never collide with invitation fields. `monogram` is a new `data-block` name.

Catalog entry:

```json
[{"label":"Informal","file":"templates/informals/style30/informal.svg","type":"svg"}]
```

## Compliance report

- Root: `width="4.875in" height="3.5in" viewBox="0 0 351 252"`.
- 3 `<text>` elements, one per visual line; no `transform` on any `<text>`; no rotated lettering; no `<textPath>`.
- Text typed in displayed case; no `text-transform`. Small-caps fonts (where used) are small caps by design.
- Names lines: first names, connector and family name in separate tspans; spaces inside the connector/family-name values; no whitespace between tspans.
- Hebrew: not applicable.
- Text-adjacent artwork drawn as separate elements; page frames separate.
- Fonts: 1 families, 2 metadata declarations, 1 `@import`s; each line's first `font-family` matches a declaration.
- No raster images, no lettering converted to paths. Master has no editor attributes; template adds them.
- Stage 2: `id` = `data-field` on every field owner; first names `data-required`; connector hidden with `data-name="false"`; every `<text>` has `data-block`; `data-move-with` only on text-adjacent artwork; `data-flow-top`/`data-flow-bottom` set from the design's own extents; no `data-center` (two equal names per line), no autofill, no multiline.

Testing labels:
- XML validation: Tool-validated (xmllint --noout) for both files.
- Browser rendering: Tested (headless Google Chrome, SVG opened directly). Master and template render pixel-identical.
- Font loading: Not tested — Google Fonts is unreachable from this workspace, so Chrome used fallback fonts.
- Reference comparison: Visual estimate only for lettering (fallback fonts); positions, frames and rules were compared against an actual render of the PDF.
