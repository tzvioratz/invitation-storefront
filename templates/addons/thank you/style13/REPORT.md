# style13 — informal (page 13 of the reference PDF)

**Card:** Hebrew informal · **File:** `style13/informal.svg` (master: `style13/informal-master.svg`) · **Catalog:** `templates/informals/style13/informal.svg`

## Phase A decisions (made without waiting, as asked)

### Transcription

| Original (reference) | Replacement |
|---|---|
| חיים וזהבה גאלדמן | משה וציפי בערגער |

### Layout

- `משה` · ` ו` · `ציפי` · ` בערגער` — Playpen Sans Hebrew 400 28, anchor `middle` at x=175.6, y=136.62, fill #231F20, RTL
- Artwork: Greek-key page frame (page artwork)
- Safe area for text: y 26 to 226.
- Colors: #231F20 (black) ×3

### Notes and approximations

- FbEgotrip (commercial Hebrew handwriting) → Playpen Sans Hebrew. This is the weakest substitution in the set; Google Fonts has no true Hebrew cursive (ktav yad) face that I could confirm.
- Size set to 28 so the line stays inside the frame: Playpen Sans Hebrew is much wider than the narrow original hand at 60. The reference adds a 0.5 pt outline stroke to its letters; that is not reproduced (no synthetic bold).

## Font report

Original fonts (from the PDF's embedded font names): FbEgotrip

| Google family | Weights | Status | Specimen | CSS URL |
|---|---|---|---|---|
| Playpen Sans Hebrew | 400 | substitute | https://fonts.google.com/specimen/Playpen+Sans+Hebrew | https://fonts.googleapis.com/css2?family=Playpen+Sans+Hebrew:wght@400&display=swap |

Character coverage needed: Hebrew (needs the Hebrew subset of the family). Availability, weights, coverage and licences come from my knowledge of Google Fonts (all are OFL or Apache families); they were **not verified online** in this session because fonts.googleapis.com is blocked here.

## Field inventory (stage 2)

| data-field / id | data-label | Visible | data-block |
|---|---|---|---|
| `heb_informal_chosson` | Chosson's Name | visible | `names` |
| `heb_informal_names_connector` | Names Connector | hidden | `names` |
| `heb_informal_kallah` | Kallah's Name | visible | `names` |
| `heb_informal_surname` | Family Name | visible | `names` |

Non-canonical names (informal set, not in the invitation tables): all of the above use the `informal_` card identifier so they never collide with invitation fields. `monogram` is a new `data-block` name.

Catalog entry:

```json
[{"label":"Informal","file":"templates/informals/style13/informal.svg","type":"svg"}]
```

## Compliance report

- Root: `width="4.875in" height="3.5in" viewBox="0 0 351 252"`.
- 1 `<text>` elements, one per visual line; no `transform` on any `<text>`; no rotated lettering; no `<textPath>`.
- Text typed in displayed case; no `text-transform`. Small-caps fonts (where used) are small caps by design.
- Names lines: first names, connector and family name in separate tspans; spaces inside the connector/family-name values; no whitespace between tspans.
- Hebrew: `direction="rtl"`, logical order, tspans in reading order (husband, ו, wife, family). Visual order checked in a Chrome render.
- Text-adjacent artwork drawn as separate elements; page frames separate.
- Fonts: 1 families, 1 metadata declarations, 1 `@import`s; each line's first `font-family` matches a declaration.
- No raster images, no lettering converted to paths. Master has no editor attributes; template adds them.
- Stage 2: `id` = `data-field` on every field owner; first names `data-required`; connector hidden with `data-name="false"`; every `<text>` has `data-block`; `data-move-with` only on text-adjacent artwork; `data-flow-top`/`data-flow-bottom` set from the design's own extents; no `data-center` (two equal names per line), no autofill, no multiline.

Testing labels:
- XML validation: Tool-validated (xmllint --noout) for both files.
- Browser rendering: Tested (headless Google Chrome, SVG opened directly). Master and template render pixel-identical.
- Font loading: Not tested — Google Fonts is unreachable from this workspace, so Chrome used fallback fonts.
- Reference comparison: Visual estimate only for lettering (fallback fonts); positions, frames and rules were compared against an actual render of the PDF.
