# SVG template conversion prompt

Dec 20, 2026 · @tzvi

## Task: convert an existing invitation SVG into an editable template

I am providing an existing SVG invitation that has already been visually reconstructed and approved.

Your task is to convert this SVG into a production-ready template for my custom online invitation editor, built with HTML, CSS, and vanilla JavaScript. You add editing infrastructure (attributes, ids, and the small structural changes listed below). You do not change how the invitation looks.

The editor:

- Discovers editable fields using `data-field` attributes, and shows customers the `data-label` of each.
- Loads fonts declared in the SVG `<metadata>` (Section 9).
- Hides less common fields behind a “Show all fields” option (`data-editor-hidden`).
- Centers a name on its line independently of companion wording, such as an honorific (`data-center`, Section 7).
- Fills dates, times, the Hebrew date and the parsha automatically from a date picker (`data-autofill`, Section 14). Times are not limited to three: any named time in the template gets its own dropdown.
- Offers ready-made wording choices for whole blocks of lines, such as the opening or the chosson’s title. These choices find lines by their `data-field` names, so the canonical names in Section 4 must be used exactly.
- Lets customers add, remove, resize and space out lines. The page then reflows: lines move up or down, paragraphs spread out, and decorations can move with the lines they belong to (Section 11).
- Lets customers change letter case per line, and starts each word of an English name with a capital (Section 12).
- Recolors the artwork and text to the customer’s chosen colors (Section 13).
- Offers Mix & Match, which pairs the English side of one design with the Hebrew side of another (Section 10).

**CRITICAL: THIS IS AN EDITOR-INTEGRATION TASK, NOT A DESIGN TASK.**

The supplied SVG is the approved master design. Its visual appearance must remain unchanged, apart from the few authorized adjustments listed in Section 1.

## 1. Preserve the existing design

Do not redesign, redraw, or improve the invitation.

Preserve exactly:

- SVG dimensions and `viewBox`.
- All coordinates and x/y positions, except as authorized below.
- Font families, sizes, weights and styles.
- Text colors, text anchors, alignment and line spacing.
- Hebrew direction and positioning.
- All decorative artwork: paths, shapes, borders and ornaments.
- All existing text content, line breaks and spacing.

Do not move text, resize text, change fonts or colors, rearrange text, simplify decorative elements, or replace artwork. The final SVG must look identical to the supplied SVG.

### Authorized adjustments

These are the only changes allowed beyond adding attributes and ids. Report every one you make.

1. **Center point of a centered name line (Section 7).** The editor places the middle of a `data-center` name exactly on its parent `<text>`’s `x`. If that `x` is not where the name should be centered (usually the page’s horizontal middle, `viewBox` x + width ÷ 2, or the middle of its column), set it to that point. Source files often nudge this `x` by hand so the whole line, with its title or honorific, looks centered; the editor now does that itself, so undo the nudge. But a name deliberately placed off-center, such as staggered script names, keeps its designed x. If you can't tell which it is, keep the x and flag the line. Report the old and new value of every change.
2. **Hebrew direction.** Every `<text>` containing Hebrew must have `direction="rtl"`. Add it where missing.
3. **Real capital letters.** If the source uses CSS `text-transform` (or `font-variant: small-caps` to fake capitals) on a field, replace it with the same characters typed in that case, and remove the CSS. The editor’s letter-case controls need the real characters. The result must look the same.
4. **Text styling as attributes.** If an editable line gets its `font-family`, `font-size`, `font-weight` or `fill` only from a CSS class in a `<style>` block, also write those values as presentation attributes on that `<text>`, with identical values. The editor reads a line’s original size and color from its attributes. Leave the class in place.
5. **Line structure for reflow (Section 11).** Only the changes Section 11 explicitly allows.

## 2. Editable text fields

Every piece of visible text must be editable. Do not leave any visible text uneditable.

Every independent editable field must have `data-field="field_name"` and `data-label="Human Readable Label"`, with meaningful, unique field names that follow Section 4.

All text must remain actual SVG `<text>` or `<tspan>` elements. Never convert text into paths.

Optional field attributes, used only where they apply:

| Attribute | Use |
| --- | --- |
| `data-required="true"` | The customer cannot remove the line. Use on the couple’s names. |
| `data-maxlength="N"` | Roughly how many characters fit on the line at its current size. Add it to lines with limited room, especially autofilled date and time lines; the editor warns the customer when a filled value is longer. Default is 500. |
| `data-placeholder="…"` | Hint text for an empty input. |
| `data-advanced="false"` | Hides the line’s styling and add/remove-line tools. Use only for text that is part of the artwork and must never be restyled. |

## 3. Field visibility

Divide fields into two categories.

**Normal customer-editing fields** are commonly changed during an order and appear in the normal editing interface: the couple’s names, parents’ and grandparents’ names, venue, address, RSVP information and other important event details. Do not add `data-editor-hidden="false"` to them.

**Hidden editor fields** are less commonly changed but must remain editable: opening lines, religious wording, fixed introductory text, connector words (“and”, “at”, “in the Evening”), small captions, titles and honorifics, secondary text and optional greetings. Add `data-editor-hidden="true"` to them.

A hidden field keeps its original text, stays in the SVG, stays discoverable and editable, receives updated wording, and appears when the customer clicks “Show all fields”. Never remove a hidden field.

Fields with `data-autofill` are hidden automatically, because the date picker fills them. Do not add `data-editor-hidden` to them.

Use your judgment. Do not hide important information customers are expected to customize during a normal order.

## 4. Consistent field names and SVG IDs

Use these naming conventions consistently. Do not invent alternative spellings for any field listed here. Wording choices, autofill, letter case and Mix & Match all find lines by these exact names, across every design.

### A. Language prefix

English cards use `eng_`; Hebrew cards use `heb_`. The prefix identifies the card’s language, not the language of an individual word.

For a genuinely bilingual card whose classification is unclear, ask which prefix to use rather than inventing a third prefix.

### B. Canonical field names

Use these exact names whenever the content appears.

**People and places**

| Content | English card | Hebrew card |
| --- | --- | --- |
| Chosson’s name | `eng_chosson` | `heb_chosson` |
| Kallah’s name | `eng_kallah` | `heb_kallah` |
| Chosson’s title ("החתן", "הבחור החתן") | `eng_chosson_title` | `heb_chosson_title` |
| Kallah’s title ("הכלה", "הכלה הבתולה") | `eng_kallah_title` | `heb_kallah_title` |
| Chosson’s honorific ("נ"י") | `eng_chosson_honorific` | `heb_chosson_honorific` |
| Kallah’s honorific ("תחי'") | `eng_kallah_honorific` | `heb_kallah_honorific` |
| Word between the names (“and”, "עב"ג") | `eng_names_connector` | `heb_names_connector` |
| Chosson’s parents | `eng_chosson_parents` | `heb_chosson_parents` |
| Kallah’s parents | `eng_kallah_parents` | `heb_kallah_parents` |
| Caption above a parents’ block ("הורי החתן") | `eng_chosson_parents_caption` | `heb_chosson_parents_caption` |
| Caption above a parents’ block ("הורי הכלה") | `eng_kallah_parents_caption` | `heb_kallah_parents_caption` |
| Chosson’s grandparents | `eng_chosson_grandparents` | `heb_chosson_grandparents` |
| Kallah’s grandparents | `eng_kallah_grandparents` | `heb_kallah_grandparents` |
| Heading above the grandparents ("תפארת בנים אבותם") | `eng_grandparents_heading` | `heb_grandparents_heading` |
| Venue | `eng_venue` | `heb_venue` |
| Address | `eng_address` | `heb_address` |
| City, State | `eng_city_state` | `heb_city_state` |

**The opening block** (the lines before the names). Name the lines in this order, top to bottom, for the lines that exist. Do not create lines that aren’t in the design.

| Opening line | English card | Hebrew card |
| --- | --- | --- |
| Blessing ("בעזרת ה' יתברך", “B”H”) | `eng_opening_blessing` | `heb_opening_blessing` |
| Verse ("עוד ישמע…", "נעלה את ירושלים…") | `eng_opening_verse` | `heb_opening_verse` |
| Gratitude line (“With gratitude to Hashem”, "בשבח והודאה…") | `eng_gratitude_line` | `heb_gratitude_line` |
| Invitation lines (“request the honor of your presence”, "מתכבדים אנו…") | `eng_invitation_line1`, `eng_invitation_line2`, … | `heb_invitation_line1`, `heb_invitation_line2`, … |

On English cards the parents’ names often sit inside the opening; they keep their canonical names (`eng_kallah_parents`, `eng_chosson_parents`).

**Event details**

| Content | English card | Hebrew card |
| --- | --- | --- |
| Event introduction ("שתתקיים אי"ה…”) | `eng_event_intro` | `heb_event_intro` |
| Date | `eng_date` | `heb_date` |
| Weekday (own line or tspan) | `eng_weekday` | `heb_weekday` |
| Year (own line or tspan) | `eng_year` | `heb_year` |
| Hebrew date, separate from the main date | `eng_hebrew_date` | `heb_hebrew_date` |
| Parsha | `eng_parsha` | `heb_parsha` |
| Kabulas Punim time | `eng_kabulas_punim` | `heb_kabulas_punim` |
| Chuppah time | `eng_chuppah` | `heb_chuppah` |
| Simchas Chosson V’Kallah time | `eng_simchas_chosson_vikallah` | `heb_simchas_chosson_vikallah` |

Fixed words around a value take the value’s name plus `_prefix` or `_suffix`: `heb_parsha_prefix`, `heb_kabulas_punim_prefix`, `heb_kabulas_punim_suffix`, `eng_chuppah_prefix`. A separator between two values takes `_separator` (`heb_date_separator`).

On a Hebrew card the main date is the Hebrew date, so it is `heb_date`.

Use “kallah” and “chosson” consistently in identifiers. Never alternate with kalah, bride, chassan, groom or other variants.

The canonical names identify the complete logical field. Do not split a field just to fit the scheme, and do not create a field just because it appears in these tables.

### C. Other fields

For fields not listed above, use the same language prefix, lowercase letters and underscores, and a clear, descriptive name. Reuse that name for the same purpose across templates. Avoid generic names such as `custom_text_1`.

List every non-canonical name in the Naming Report, so it can be added to the wording choices if needed.

### D. Multiple cards or pages

Within one invitation set, every `data-field` must be unique across all supplied cards and pages.

For a single English or Hebrew card, use the canonical names directly. When several cards of the same language occur in one set, add a card identifier right after the prefix (`eng_card1_chosson`, `eng_card2_chosson`). For a multi-page card, use a page identifier consistently (`eng_card1_page1_chosson`). Keep the canonical purpose at the end.

Choose the card/page structure once for the set and apply it consistently. Repeated content on different cards still gets unique names; do not reuse a name to imply synchronized updates.

### E. SVG IDs

For each editable field owner, use an SVG `id` that matches its `data-field`.

```xml
<tspan id="eng_chosson" data-field="eng_chosson" data-label="Chosson's Name">…</tspan>
```

For a parent-owned multiline field, put the matching `id` and `data-field` on the parent, not on its line tspans. Never give a child the same `id` as its parent.

**Duplicate ID rule.** When two elements would receive the same id, the first occurrence in document order keeps it, the second gets `2` appended with no underscore (`eng_date2`), the third `3`, and so on. Apply the same suffix to the `data-field` if it would also collide. Report every suffix.

If a field owner already has a different id, do not silently overwrite it. Check for references (`url(#id)`, `href`, `xlink:href`, CSS selectors, scripts), report the proposed rename and the updates it needs, and ask before changing an id whose dependencies you cannot establish. Do not rename unrelated artwork, definition or decorative ids. Report existing duplicate ids on unrelated elements, but do not fix them.

### F. Customer-facing labels

`data-label` is a readable customer-facing label: “Chosson’s Name”, “Kallah’s Parents”, “Chosson’s Hebrew Honorific”. Do not show underscores, card numbers or internal prefixes unless needed to tell two inputs apart.

The couple’s names must have labels containing the word “Name” (“Chosson’s Name”, “Kallah’s Name”). The color menu’s “Just the names” option finds them that way.

### G. Naming Report

For every field, list the card/page, purpose, `data-field`, SVG id and `data-label`. Also list any renamed existing id, any numeric suffix, any non-canonical name, and any naming conflict or unresolved reference.

## 5. Partial-line editing and grouped text

Some lines contain both commonly edited information and fixed wording, such as “At 7:30 PM in the Evening”. The time is a normal field; the surrounding words are hidden fields.

**Preserve the original visual line as one SVG `<text>` whenever possible.** Use separate `<tspan>` elements for the independently editable parts, each with its own `data-field` and `data-label`.

```xml
<text x="198" y="240" text-anchor="middle" xml:space="preserve"
      font-family="Frank Ruhl Libre" font-size="12" fill="#222222"
      data-block="event_details"><tspan id="eng_chuppah_prefix" data-field="eng_chuppah_prefix"
      data-label="Chuppah Prefix" data-editor-hidden="true">At </tspan><tspan id="eng_chuppah"
      data-field="eng_chuppah" data-label="Chuppah Time" data-autofill="chuppa-num-ampm">7:30 PM</tspan><tspan
      id="eng_chuppah_suffix" data-field="eng_chuppah_suffix" data-label="Chuppah Suffix"
      data-editor-hidden="true"> in the Evening</tspan></text>
```

Requirements:

- Keep all parts on their original line, with original typography, spacing and alignment.
- Use `xml:space="preserve"` when needed.
- Leave no part of the line without a field.
- Do not split the line into separately positioned `<text>` elements, and do not add coordinates.
- Keep intentional spaces inside the text values. Never add formatting whitespace or newlines between adjacent inline tspans.
- If the source already has suitable tspans, add attributes to them rather than rebuilding the line.

## 6. Grandparents' names

Treat each set of grandparents' names in the same visual text block as ONE editable field:

- One parent `<text>` with `id`, `data-field`, `data-label` and `data-multiline="true"`.
- One `<tspan>` per line inside it, keeping the original `x`, `dy` and spacing.

```xml
<text id="eng_chosson_grandparents" data-field="eng_chosson_grandparents"
      data-label="Chosson's Grandparents" data-multiline="true" data-block="grandparents"
      x="275" y="526" text-anchor="middle" font-family="Frank Ruhl Libre" font-size="11" fill="#222222">
    <tspan x="275" dy="0">Rabbi and Mrs. Cohen</tspan>
    <tspan x="275" dy="14">Rabbi and Mrs. Levy</tspan>
</text>
```

Do not create separate fields for individual grandparents in the same block. The field is replaced as one complete multiline value.

This is the only kind of field that keeps several visual lines in one `<text>`. Everything else follows Section 11: one line, one `<text>`.

## 7. Centered names and companion wording

A person's name stays centered independently of small companion wording, such as a title or honorific. Apply this to standalone name lines meant to be centered, not to names inside sentences, left- or right-aligned blocks, or multiline fields.

When a centered name shares its line with companion wording:

1. Keep the line as one parent `<text>` wherever possible.
2. Put the name in a `<tspan>` with its own `data-field`, `data-label` and `data-center="true"`.
3. Put each companion word or phrase in its own `<tspan>` with its own `data-field` and `data-label`, and `data-editor-hidden="true"` unless commonly customized. Use the canonical title and honorific names from Section 4.
4. Only one `<tspan>` per parent `<text>` may have `data-center="true"`.
5. **Set the parent's `x` to the point the name should be centered on**: the page's horizontal middle, or its column's middle in a two-column layout. Keep `text-anchor` (normally `middle`), `y`, typography and direction unchanged. This is authorized adjustment 1 in Section 1; report it. Names deliberately placed off-center, such as staggered script names, keep their designed x.
6. Do not otherwise pre-center the name. Do not add a compensating transform or `dx`. The editor measures the name's letters at runtime and shifts the line so the name's middle sits exactly on `x`.
7. Lines that must line up with the names, such as the connector word between them, use the same center `x`. Report any change.
8. **Hebrew name lines:** the parent `<text>` must have `direction="rtl"`. Keep the tspans in reading order (title, name, honorific), never in visual order. The browser lays them out right to left, so the title ends up on the name's right.
9. Keep the original spaces between the name and its companion wording inside the appropriate text values. Do not trim, normalize, insert spaces, or replace them with `dx`. Preserve any `dx` or dy already present, such as a connector word dropped below the line with dy.
10. Never add formatting whitespace or newlines between adjacent inline tspans.
11. Reuse suitable existing tspans rather than rebuilding the line.
12. Do not put `data-field` on the parent when its tspans are independently editable.
13. Never use `data-center` inside a `data-multiline="true"` field.
14. Do not split an ordinary full name into separate fields. Keep it as one field where the source allows.
15. If a line has several equally important names, or positioning that conflicts with runtime centering, flag it rather than guessing.

A name-only line that is already correctly centered does not need `data-center`.

```xml
<text xml:space="preserve" x="198" y="222" text-anchor="middle" direction="rtl"
      font-family="'Open Sans', sans-serif" font-size="23" font-weight="500" fill="#111111"
      data-block="names"><tspan id="heb_chosson_title" data-field="heb_chosson_title"
      data-label="Chosson Title" data-editor-hidden="true" font-size="8.5" font-weight="400">החתן </tspan><tspan
      id="heb_chosson" data-field="heb_chosson" data-label="Chosson's Name" data-center="true"
      data-required="true">משה</tspan><tspan id="heb_chosson_honorific" data-field="heb_chosson_honorific"
      data-label="Chosson's Honorific" data-editor-hidden="true" font-size="8.5" font-weight="400"> נ"י</tspan></text>
```

## 8. Multiple cards and pages

If the SVG contains multiple cards or pages: keep each card's fields uniquely prefixed (Section 4D), preserve the page structure and each page's dimensions, and do not merge separate invitations or pages.

## 9. Fonts

Keep all existing `<metadata>` font declarations intact. Each declaration has this shape:

```xml
<font-declaration
    data-font-family="Frank Ruhl Libre"
    data-font-provider="google"
    data-font-source="https://fonts.googleapis.com/css2?family=Frank+Ruhl+Libre:wght@400;500&amp;display=swap"
    data-font-weight="400"
    data-font-style="normal" />
```

There is one declaration per family, weight and style the text actually uses. The editor loads its own hosted copy of a declared font when it has one, and Google's otherwise, so declarations must name the exact family, weight and style.

Do not change families, replace fonts, invent URLs, add unused declarations, or remove declarations. If a weight or style used by the text is missing a declaration, add one only if the design needs it, and report it.

The first family in each line's `font-family` must match a declared family name exactly. The editor groups lines by that name in its font menu.

## 10. Files, pages and Mix & Match

Mix & Match lets customers pair the English side of one design with the Hebrew side of another, so both sides must follow the same rules in every design.

- **One side per file.** The English side and the Hebrew side of a two-sided invitation are separate SVG files: `english.svg` and `hebrew.svg`.
- **Folder:** `templates/<occasion>/<design>/`, for example `templates/wedding/style-2/english.svg`. Use lowercase letters, digits and hyphens only.
- **Fields by side.** The English file uses only `eng_` fields and the Hebrew file only `heb_`. The two sides of a design must never share a `data-field`.
- **Same page size** as the other designs of that occasion (for example `viewBox="0 0 396 612"` for 5.5 × 8.5 in), so any English side pairs with any Hebrew side.
- **Catalog entry.** In your output, give the `pages` entry for the catalog. Its labels must be exactly `English` and `Hebrew`:

```json
[{"label":"English","file":"templates/wedding/style-2/english.svg","type":"svg"},
 {"label":"Hebrew","file":"templates/wedding/style-2/hebrew.svg","type":"svg"}]
```

Single-page designs, such as a Bar Mitzvah card, are not used in Mix & Match. Give them a descriptive file name in their occasion folder.

## 11. Line layout and reflow

Customers can add, remove, resize and space out lines, and can pick wordings with more or fewer lines. The editor then reflows the page: it moves whole `<text>` lines up or down (it never rewrites their coordinates) and keeps decorations with their lines. These rules make that work.

### A. One line, one `<text>`

- Each visual line is its own `<text>` with numeric `x` and `y` attributes. The field is that `<text>`, or tspans inside it (Section 5).
- Lines side by side at the same height (two columns of parents’ names, for example) are separate `<text>` elements with **exactly the same `y`**. The editor treats lines within 0.75 units as one row.
- **Multi-line paragraphs.** If the source draws several lines as one `<text>` whose tspans each start a new line (their own `x`/`y`, or `dy`), split it into one `<text>` per line. Copy the parent’s presentation attributes to each, and give each its line’s absolute `x` and `y`. The result must look identical. Report each split. Grandparents’ blocks (Section 6) are the only exception.
- **No transform on an editable `<text>`.** A line with its own `transform` cannot move during reflow, and lines cannot be added next to it. If the transform is only a translate, fold it into `x`/`y` (and into any absolute tspan positions) so the result looks identical, and report it. If it rotates, scales or skews, leave it and flag the line. Transforms on ancestor `<g>` elements (a whole rotated layer, for example) are fine; leave them.
- **No `<textPath>` for editable lines.** Flag any you find. They stay editable but don’t reflow.
- Report any text lines that are out of top-to-bottom order in the file. The editor lists fields in file order. Do not reorder them yourself.

### B. Paragraphs: `data-block`

Add `data-block="<name>"` to every `<text>` of each paragraph, the same name for all its lines. Use these names where they fit:

| Paragraph | `data-block` |
| --- | --- |
| Opening lines before the names | `opening` |
| The names, with their titles, honorifics and connector | `names` |
| Event introduction, date, parsha and times | `event_details` |
| Venue, address, city | `venue` |
| Parents’ captions and names (both columns) | `parents` |
| Grandparents’ heading and names | `grandparents` |
| RSVP or closing wording | `closing` |

Without tags the editor guesses paragraphs from line spacing, and widely spaced lines (small capitals, for example) can fool it. Tagging makes removing a line close the gap correctly.

### C. Fixed panels: `data-flow-remove` and `data-block-align`

By default, removing lines shares the freed space across every gap on the page, so the text still runs top to bottom.

If the design places paragraphs inside fixed artwork (framed panels, boxes, cartouches), add `data-flow-remove="paragraph"` to the `<svg>` element. Then only the paragraph that lost lines changes, spreading its remaining lines over its own space, and everything else stays put.

In that mode, `data-block-align="top"`, `"center"` (the default) or `"bottom"` on a paragraph’s lines sets where a shortened paragraph sits in its space. Use it only when the design makes it clear, for example `bottom` for an opening that should stay close to the names below it.

### D. Safe area: `data-flow-top` and `data-flow-bottom`

Text may move up to 36 units from the top of the page and down to 36 units from the bottom. If a border, frame or artwork band leaves a different safe area, add `data-flow-top="<y>"` and/or `data-flow-bottom="<y>"` to the `<svg>` element, in `viewBox` units, set just inside the artwork. Report the values and why.

### E. Decorations that belong to a line: `data-move-with`

When lines move, artwork stays where it was drawn unless it is tied to a line. Add `data-move-with="<data-field of the line>"` to every decorative element that sits between or beside text and must stay with it: rules above and below the names, flourishes beside a name, underlines, small dividers between paragraphs.

- Tie it to the line it visually belongs to. Prefer a line customers won’t remove, such as the names (`data-required="true"`). For a rule above the names, use the first name line; for a rule below them, use the last.
- For an ornament made of several elements, put the attribute on a `<g>` around them. Wrap them in a new `<g>` only if they are adjacent in the file, so paint order doesn’t change.
- Never use it on page borders, frames, backgrounds, corner ornaments, or anything else that belongs to the page rather than to a line.

```xml
<line data-move-with="heb_chosson" x1="124" y1="186" x2="272" y2="186" stroke="#333333" stroke-width="0.6"/>
<line data-move-with="heb_kallah" x1="124" y1="278" x2="272" y2="278" stroke="#333333" stroke-width="0.6"/>
```

### F. Write-in lines: `data-follow`

A blank line that should start right after a text, such as the line after “M” on a response card, gets `data-follow="<data-field of that text>"` on its `<line>`. Its length and height stay as drawn. `data-follow-gap="<units>"` sets the space between the text and the line (default 0). The line hides itself when the text is empty or removed.

### G. Monogram placement

A customer’s monogram can sit behind the text. It is drawn just before the first editable text in the file. If background artwork comes after that point in the file, add `data-monogram-anchor="true"` to the first `<text>` (or its top-level group) that should appear in front of a monogram.

## 12. Names and letter case

Customers can set each line to ALL CAPS, Title Case or lowercase. “Match design” copies the case of the design’s own lines.

- **Real characters.** Text must be typed in the case it shows (authorized adjustment 3). Never fake capitals with CSS. Small-caps fonts, such as Playfair Display SC, are fine: keep their text exactly as typed in the source.
- **Capitalized names.** On English lines with people’s names, the editor starts each word with a capital, whatever the customer types. It finds those lines by their id and label: words such as name, chosson, kallah, parents, bride and groom, but not title, caption, heading, honorific, connector, prefix, suffix, date, time, day or year.
  - Add `data-capitalize="true"` to an English line of people’s names that this would miss (for example `eng_honorees`).
  - Add `data-capitalize="false"` to an English line it would catch that isn’t a name.
  - Hebrew lines are unaffected. Don’t tag them.
- **“Just the names” coloring.** The color menu can color only the couple’s names. It finds them by “Name” in the id or label (Section 4F).
  - Add `data-name="false"` to any line whose id or label contains “name” but which isn’t one of the couple’s names, such as `eng_names_connector` and `heb_names_connector`.
  - Add `data-name="true"` to a couple’s-name line whose label lacks the word.

## 13. Color

The editor recolors the artwork and the fixed text to the customer’s chosen colors. It reads colors from attributes, inline styles or `<style>` classes, and recolors gradient stops. It leaves white and near-white paint, transparent areas, page-sized background rectangles, clip paths, masks and embedded images unchanged. Near-blacks count as black.

- Add `data-recolor="false"` to artwork that must keep its own color whatever the customer picks, such as a gold-foil element or a full-color illustration. On a `<g>`, it covers everything inside.
- Add `data-recolor="true"` to white, very light or page-sized shapes that should take the customer’s color, such as a full-page tinted panel.
- Artwork drawn as an embedded `<image>` never recolors. Report any such image.
- Report the colors the design uses: black (yes or no) plus each other color with its hex value, most used first. The catalog’s color options (“black + 1 color”, “2 colors”…) depend on it.

## 14. Autofill tagging

The customer picks a date and the event’s times once, and the editor fills every tagged line on the invitation and on any matching cards (response card, aufruf card). Tag every field whose content comes from a date or a time with `data-autofill`.

### Syntax

`data-autofill` goes on the element that owns the field (the one with `data-field`), on a `<text>` or a `<tspan>`.

- A bare token fills the whole field: `data-autofill="parsha-name-he"`.
- Anything with `{braces}` is a template: tokens go inside braces, fixed words outside them: `data-autofill="ב{day-he}"`.
- Add `:upper`, `:lower` or `:title` after a token to set its casing: `date-styled:upper`.

```xml
<text data-field="eng_date" data-autofill="date-styled:upper">…</text>
<tspan data-field="heb_weekday" data-autofill="ב{day-he}">ביום שני</tspan>
<tspan data-field="heb_date" data-autofill="hdate-or-he">אור לכ"ח אדר תשפ"ד</tspan>
<tspan data-field="heb_parsha" data-autofill="parsha-name-he">ויקרא</tspan>
<tspan data-field="eng_kabulas_punim" data-autofill="kabalas-en:upper">SIX THIRTY</tspan>
<tspan data-field="heb_chuppah" data-autofill="chuppa-he">שבע וחצי</tspan>
```

### Supported tokens

| Group | Tokens |
| --- | --- |
| English date, customer-styled (**preferred**) | `date-styled` (with weekday), `date-styled-nodow` (without) |
| English date parts | `day-en` (Tuesday), `month-en` (March), `day-num` (26), `day-ordinal` (26th), `month-num` (3), `year` (2026), `year-short` (26), `date-ordinal-words` (twenty-sixth), `year-words` (two thousand twenty-six), `date-short` (March 26, 2026), `date-en-full` (Tuesday, the twenty-sixth of March, two thousand twenty-six) |
| Hebrew weekday (never moves with sunset) | `day-he` (יום שלישי, or שבת קודש), `dayname-he` (שלישי, or שבת קודש), `hday-label-he` (like `day-he`, but מוצאי שבת קודש on Saturday after sunset) |
| Hebrew date (moves to the next day after sunset) | `hday-he` (כ״ח), `hmonth-he`, `hyear-he`, `hdate-he` (day, month, year), `hday-num` (28), `hyear-num` (5786) |
| Hebrew date with sunset wording | `hdate-label-he` (weekday + date, "אור ל" after sunset), `hdate-or-he` (date only, "אור ל" after sunset) |
| Hebrew date in English (moves the same way) | `hday-ordinal-words`, `hmonth-en`, `hyear-words`, `hdate-en` |
| Night-of date (the Hebrew day that begins that evening) | the same names with `nh` in place of `h`: `nhday-he`, `nhmonth-he`, `nhyear-he`, `nhdate-he`, `nhday-num`, `nhyear-num`, `nhday-ordinal-words`, `nhmonth-en`, `nhyear-words`, `nhdate-en` |
| Parsha (the Shabbos on or after the date) | `parsha-he`, `parsha-name-he`, `parsha-en`, `parsha-name-en` |
| Aufruf (the Shabbos before the date) | `aufruf-parsha-he`, `aufruf-parsha-name-he`, `aufruf-parsha-en`, `aufruf-parsha-name-en`, `aufruf-hdate-he`, `aufruf-date-short` |
| Times | `<time>-en` (six thirty), `<time>-num` (6:30), `<time>-num-ampm` (6:30 PM), `<time>-he` (שש וחצי), for any time name (below) |

Use only these tokens. If no token fits some date- or time-based content, leave it untagged and report it.

### Times

Every time name used in the templates gets its own dropdown in the date picker, and one dropdown fills every line on every card that uses that name. Use these names:

| Event | Time name |
| --- | --- |
| Kabalas Ponim | `kabalas` |
| Chuppah | `chuppa` |
| Simchas Chosson V’Kallah (the dancing after the meal) | `simcha` |
| Shacharis (morning davening, for an aufruf card) | `shacharis` |

For an event not listed, make a new name: lowercase words joined by hyphens (`mincha`, `seudas-mitzvah`). It becomes a dropdown labeled from the name. Report every new name, so a nicer label and time range can be added.

- The chuppah time decides the Hebrew date after sunset (the first time on the card when there is no chuppah). Never add a chuppah field just for this.
- Tag the time value only. Words around it (“at”, “in the evening”, “Simchas Chosson V’Kallah to follow at”) stay separate hidden fields with no autofill.
- A Simchas Chosson V’Kallah time uses `simcha-`, never `chuppa-` or `kabalas-`, even if the times look alike. If you can’t tell which event a time belongs to, flag it.

Time tokens write times as plain words (six thirty) or digits (6:30). If the original uses another form, such as hyphens (SIX-THIRTY) or “half past six”, use the closest token with matching casing, and report the difference.

### English dates and date styles

The customer chooses a date style from a dropdown, and `date-styled` fills a field in that style. It is the preferred way to tag an English date.

The styles, shown for Tuesday, March 26, 2026: ordinal (Tuesday, March 26th 2026); the-of (Tuesday the 26th of March, 2026); comma-year (Tuesday, March 26, 2026); numeric (Tuesday, 3/26/26); words-full (Tuesday the twenty-sixth of March, two thousand twenty-six); month-words (Tuesday, March twenty-sixth, two thousand twenty-six); words-no-year (Tuesday, the twenty-sixth of March); short-no-year (Tuesday, March 26th).

1. **A stand-alone English date with a weekday:** `date-styled`, with `:upper`, `:lower` or `:title` to match the original casing. Use it even if the original matches one style, because the customer may want another.
2. **A stand-alone English date without a weekday:** `date-styled-nodow`.
3. **Use a template or individual tokens** only when `date-styled` cannot work: the date is split across separate fields (tag each part); the date sits among fixed words that are not separate fields; the original shows only part of a date (a weekday, month or year alone); or no style produces the original’s format. State why in your output.

`date-styled` and `date-styled-nodow` are English only.

### Hebrew weekday, date and sunset

When the chuppah is at or after sunset, the Hebrew day of the month moves to the next day. The weekday never moves, except for the Saturday-night label. The editor works out sunset; do nothing for it in the SVG.

Choose the token by the shape of the original Hebrew:

| Shape of the original | Token |
| --- | --- |
| Weekday and date in one field: יום שלישי כ״ז סיון תשפ״ו | `hdate-label-he` |
| Weekday in its own field, the date in the next field on the same line: ביום שני · אור לכ"ח אדר תשפ"ד | weekday: `day-he`, `dayname-he`, or a template such as `ב{day-he}`; date: `hdate-or-he` |
| Weekday alone, nowhere near a date | `day-he` (with "יום") or `dayname-he` (without); `hday-label-he` only if it should read מוצאי שבת קודש on Saturday night |
| Date alone, with no weekday on the line: כ״ז סיון תשפ״ו | `hdate-he` |
| Day of the month alone: כ״ז | `hday-he` |

- Never create separate fields for "אור ל", "יום" or "מוצאי שבת קודש" when the token supplies them. If the source splits them into their own tspans, flag the line and describe it.
- Wording with another shape, such as "אור ליום רביעי", "ליל…", "ערב שבת", or a date with no Hebrew month, gets no label token. Use an `nh` token if it fits, otherwise report it.

### Second dates

A date that is not the event date, such as a reply-by date on a response card, uses the same tokens with a name and a dot in front: `{reply.date-short}`, `{reply.day-ordinal}`. Each name gets its own date box in the picker (“Reply date”). Second dates never add "אור ל". Report every second-date name you use.

### Aufruf and other cards

Cards sold with the invitation (response, aufruf, chosson cards) use the same tokens and are filled from the invitation’s date picker once the customer adds them. An aufruf card’s parsha and date use the `aufruf-` tokens, because the aufruf is the Shabbos **before** the wedding. `parsha-…` gives the week after.

### Rules

1. Tag only content that comes from the selected date or times: dates, Hebrew dates, the parsha, and times. Never tag names, venues, addresses or other fixed or customer-supplied content.
2. Match the language, format (words or digits) and casing of the text shown. The exception is a stand-alone English date, which uses `date-styled`.
3. Use a bare token when the field’s whole text is the token’s value, and a template when fixed words share the field.
4. On lines split into tspans (Section 5), tag only the tspan that holds the value.
5. Never put `data-autofill` on a `data-multiline="true"` parent.
6. Keep the original text in every autofilled field.
7. Autofilled fields are hidden from the normal editing list automatically. Don’t add `data-editor-hidden` to them.
8. Add `data-maxlength` to autofilled lines with limited room (Section 2), so the editor can offer to split or shrink a long value.
9. Autofill is independent of `data-center`, `data-multiline` and `data-advanced`.
10. Keep spaces and punctuation inside templates exactly as in the original.
11. If you are unsure which token fits, or more than one could, flag the field rather than guessing.

## 15. Final quality check

Before returning the SVG, check every item. Fix what you can; report what you can’t.

**Visual integrity**

- [ ] The SVG looks identical to the original, apart from the authorized adjustments in Section 1, each of which is reported.
- [ ] No fonts, colors, sizes, artwork or text content changed.

**Fields**

- [ ] Every visible piece of text is a field with a unique `data-field` and a `data-label`.
- [ ] Names follow Section 4, use “chosson” and “kallah”, and use the canonical names (including the opening block, titles, honorifics and captions) wherever the content appears.
- [ ] Every field owner’s `id` matches its `data-field` (apart from reported numeric suffixes), and no child shares its parent’s `id`.
- [ ] Common fields are visible; less common ones have `data-editor-hidden="true"`; autofilled ones have neither.
- [ ] Partial lines are split into tspans with no stray whitespace between them; grandparents’ blocks are one multiline field.
- [ ] The couple’s names have `data-required="true"` and labels containing “Name”.

**Centered names and Hebrew**

- [ ] Each centered name-and-companion line has `data-center="true"` on the name’s tspan only.
- [ ] Each such line’s parent `x` is the point the name should center on, and the connector line uses the same center.
- [ ] No `data-center` inside a `data-multiline` field, no spaces turned into `dx`, existing `dx` unchanged.
- [ ] Every `<text>` containing Hebrew has `direction="rtl"`, with its tspans in reading order.

**Reflow**

- [ ] Each visual line is its own `<text>` with numeric `x` and `y`, except grandparents’ blocks.
- [ ] No editable `<text>` has its own `transform` (folded translates are reported; others are flagged), and no editable line uses `<textPath>`.
- [ ] Lines side by side share exactly the same `y`.
- [ ] Every paragraph’s lines share a `data-block` name.
- [ ] Rules and ornaments that belong with lines have `data-move-with` pointing at an existing `data-field`; page borders and frames do not.
- [ ] `data-flow-remove`, `data-block-align`, `data-flow-top` and `data-flow-bottom` are present only where the design calls for them, with reasons.

**Case and color**

- [ ] Text is typed in the case it shows, with no CSS `text-transform`.
- [ ] `data-capitalize` and `data-name` are added only where the automatic rules would get a line wrong.
- [ ] `data-recolor` is added only where the design calls for it, and every embedded `<image>` is reported.

**Autofill**

- [ ] Every date- or time-based field has a valid `data-autofill`, using only supported tokens, and no other field has one.
- [ ] Stand-alone English dates use `date-styled` or `date-styled-nodow`, or the reason they don’t is stated.
- [ ] Each Hebrew date or weekday field uses the token for its shape (Section 14), with no separate "אור ל", "יום" or "מוצאי שבת קודש" fields next to a token that supplies them.
- [ ] Times use the standard time names; Simchas Chosson V’Kallah uses `simcha-`; new time names and second-date names are reported.
- [ ] Aufruf parsha and date lines use `aufruf-` tokens.
- [ ] Autofilled lines with limited room have `data-maxlength`.

**Files and compatibility**

- [ ] Font declarations are intact, and each line’s first `font-family` matches a declared family.
- [ ] The file name, folder and `pages` entry follow Section 10, with `eng_` fields only on the English side and `heb_` only on the Hebrew side.
- [ ] The SVG is valid XML, keeps its `viewBox`, and every field is an actual `<text>` or `<tspan>`.

## 16. Output requirements

Return, in this order:

1. The complete modified SVG source in a single code block, and its file name (`english.svg` or `hebrew.svg`).
2. The catalog `pages` entry (Section 10).
3. **Field inventory:** a table with each field’s `data-field`, `id`, `data-label`, visible or hidden, `data-block`, and its `data-autofill` value if any.
4. **Naming Report** (Section 4G), including every non-canonical name.
5. **Authorized adjustments:** every change from Section 1 (center `x` values, `direction` added, case conversions, styles written as attributes, paragraph splits, folded translates), each with old and new values.
6. **Centered names:** every line using `data-center` and the name it centers; lines considered but not marked; lines that could not use it, with reasons.
7. **Reflow:** the `data-block` names and their lines; every `data-move-with` and what it is tied to; any `data-flow-*` or `data-block-align` settings, with reasons; any line flagged for a transform, `<textPath>` or file order.
8. **Case and color:** every `data-capitalize`, `data-name` and `data-recolor` added, with reasons; the design’s colors (black yes or no, plus each other color’s hex, most used first); any embedded images.
9. **Autofill:** every tagged field with its exact value and why that token was chosen; the shape of each Hebrew date or weekday field; the reason for any English date not using `date-styled`; any new time names and second-date names; any date- or time-based content you could not tag.
10. **Wording choices:** which of the opening-block, title, honorific and grandparents-heading names from Section 4B this design has, which it lacks, and any extra opening lines beyond them.
11. Any compatibility concerns or open questions.

Do not return HTML, React or JavaScript.

## Final instruction

This is an existing, approved design. Add the editing infrastructure without changing the artwork.

When in doubt, preserve the original SVG structure, flag the issue, and explain it rather than guessing.
