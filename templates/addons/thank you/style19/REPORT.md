# style19 — informal (page 19 of the reference PDF)

**Card:** English informal · **File:** `style19/informal.svg` (master: `style19/informal-master.svg`) · **Catalog:** `templates/informals/style19/informal.svg`

## Phase A decisions (made without waiting, as asked)

### Transcription

| Original (reference) | Replacement |
|---|---|
| Mazal | Moshe |
| and | and |
| Jacob | Tzipi |
| Sasson | Berger |

### Layout

- `Moshe` — Corinthia 400 84, anchor `start` at x=14.89, y=103.83, fill #231F20
- `and` — Corinthia 400 54, anchor `start` at x=68.9, y=149.84, fill #231F20
- `Tzipi` — Corinthia 400 84, anchor `start` at x=111.7, y=213.83, fill #231F20
- `Berger` — Corinthia 400 84, anchor `start` at x=104.9, y=272.84, fill #231F20
- Rotated group: `rotate(-14.75 14.89 103.83)` around the lettering above that is set at an angle (transform on `<g>`, never on `<text>`).
- Safe area for text: y 4 to 250.
- Colors: #231F20 (black) ×4

### Notes and approximations

- The reference sets the wife's name first (Mazal and Jacob). Moshe now takes the first line and Tzipi the third.
- All four lines rise at 14.75°; the rotation is on one wrapping <g>. Lines keep their designed, staggered start points.
- Hello Bride Script → Corinthia. The original's extra-long final swash runs off the page; Corinthia has no such swash.

## Font report

Original fonts (from the PDF's embedded font names): Hello Bride Script

| Google family | Weights | Status | Specimen | CSS URL |
|---|---|---|---|---|
| Corinthia | 400 | substitute | https://fonts.google.com/specimen/Corinthia | https://fonts.googleapis.com/css2?family=Corinthia:wght@400&display=swap |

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
[{"label":"Informal","file":"templates/informals/style19/informal.svg","type":"svg"}]
```

## Compliance report

- Root: `width="4.875in" height="3.5in" viewBox="0 0 351 252"`.
- 4 `<text>` elements, one per visual line; no `transform` on any `<text>`; rotated lettering sits in a wrapping `<g>`; no `<textPath>`.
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
