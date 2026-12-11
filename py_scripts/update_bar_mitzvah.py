#!/usr/bin/env python3
"""
Update the bar mitzvah details (boy's name, parents, grandparents, venue,
address, date, times) and the colours in every SVG template at once.

HOW TO USE
  1. Fill in DETAILS and COLORS below (or put the same structure in a JSON
     file and pass --values my_details.json).
  2. Run:
        python update_bar_mitzvah.py path/to/templates
     The updated copies are written to a new folder next to it
     ("templates_updated"). Your originals are not touched.

  Options:
     --out FOLDER     write the copies somewhere else
     --in-place       overwrite the original files instead of copying
     --dry-run        only print what would change; write nothing
     --values FILE    read the settings from a JSON file

WHAT IT CHANGES
  Text: any element whose data-field ends in one of the DETAILS keys
  (any prefix and numeric suffix is fine: heb_venue, eng_venue, card2_venue2).
  Titles, honorifics, wording lines, prefixes ("SHACHARIS AT") and
  separators are never touched unless you add their name to DETAILS.

  Colours: you set four colours and every template is repainted with them,
  whatever colours it used before:
     name        the boy's name fields (see NAME_FIELDS)
     text        all other text
     artwork     every line, shape, border, ornament and gradient
     background  a shape that covers the whole card (or is called
                 "background"/"bg")
  White parts inside the artwork are left white, so cut-outs keep working.
  Masks and clip paths are never touched. Embedded photos/PNGs can't be
  recoloured; the report warns when a template has one.

WHAT IT PRESERVES
  - Every attribute, coordinate and font (only text and colours change).
  - Spaces or &#160; padding around a value.
  - ALL-CAPS: if a template shows a value in capitals, the new value is
    capitalised automatically. Otherwise it is used exactly as typed.
  - Multiline grandparents keep each line's x/dy/font-size. Extra lines copy
    the last line's spacing.
  - Single-line grandparents fields get your lines joined with the
    separator that template already uses (· or • or |).
"""

import argparse
import html
import json
import re
import shutil
import sys
from collections import Counter, defaultdict
from pathlib import Path

# ---------------------------------------------------------------------------
# 1. NEW DETAILS. Set a value to None to leave that field as it is.
#    Grandparents: give a list, one entry per line.
# ---------------------------------------------------------------------------
DETAILS = {
    # The boy
    "bar_mitzvah_name_english": "Yaakov",            # big English name
    "bar_mitzvah_name": "יעקב דוד",                  # Hebrew name

    # Family
    "parents": "Shmuel and Rivky Goldberg",
    "paternal_grandparents": ["הרב אברהם ושרה גאלדבערג", "מרת חנה כץ"],
    "maternal_grandparents": ["הרב יוסף ורחל שטיין", "הרב דוד ומרים לוי"],

    # Date
    "weekday": "בשבת קודש",
    "parsha": "בהר",
    "date": "כ״ג אייר תשפ״ז",
    "english_date": "The Twenty-Second of May",
    "english_year": "Two Thousand Twenty-Seven",

    # Place
    "venue": "Agudas Israel of Baltimore",
    "address": "6200 Park Heights Avenue",
    "city_state": "Baltimore, Maryland",

    # Times
    "shacharis": "Nine o'clock",
    "kiddush_line": "Kiddush following davening",
}

# Optional: different values for one prefix only, e.g. when eng_ templates
# should show the English name where heb_ templates show the Hebrew one.
BY_PREFIX = {
    # "eng": {"bar_mitzvah_name": "Yaakov Dovid"},
}

# ---------------------------------------------------------------------------
# 2. COLOURS. Set any of them to None to leave that part as it is.
# ---------------------------------------------------------------------------
COLORS = {
    "name": None,        # the boy's name
    "text": None,        # all other wording
    "artwork": None,     # lines, borders, ornaments, graphics
    "background": None,  # the card itself
}

# Match look-alike colours. For any part above set to None (keeps its own
# colours), colours that look almost the same in a template are all set to
# the one that template uses most, e.g. two slightly different golds become
# one gold. The number is how different they may be:
#   5 = barely different, 10 = very similar (default), 20 = same family.
# Set to None to turn this off. White is never merged into the artwork.
SIMILAR_COLORS = 10

# Which fields count as "name" (same matching as DETAILS keys).
NAME_FIELDS = [
    "bar_mitzvah_name_english",
    "bar_mitzvah_name",
    "bar_mitzvah_honorific",   # the נ״י next to the name
]

# ---------------------------------------------------------------------------
# 3. PER-TEMPLATE OVERRIDES (optional).
#    Key: the end of the file path, e.g. "style-9/hebrew.svg".
#    Value: {full data-field name: new value}. None means "don't change".
# ---------------------------------------------------------------------------
OVERRIDES = {
    # "style-4/hebrew.svg": {"heb_parents": "Mr. and Mrs. Shmuel Goldberg"},
}

# ---------------------------------------------------------------------------

START_RE = re.compile(
    r'<(text|tspan|textPath)\b([^>]*?\bdata-field="([^"]+)"[^>]*)>', re.S
)
CHILD_RE = re.compile(r"<tspan\b([^>]*)>(.*?)</tspan>", re.S)
PAD = r"(?:\s|&#160;|&#xA0;|&#xa0;|&nbsp;| )*"
PAD_RE = re.compile(r"^(%s)(.*?)(%s)$" % (PAD, PAD), re.S)
SEP_RE = re.compile(r"\s*[·•|]\s*")


# ----------------------------- matching -------------------------------------

def match_key(field, keys):
    """Longest key that the field name is, or ends with ('_' + key)."""
    base = re.sub(r"\d+$", "", field)
    for key in sorted(keys, key=len, reverse=True):
        if base == key or base.endswith("_" + key):
            return key
    return None


def override_for(rel_path, overrides):
    found = {}
    for suffix, values in overrides.items():
        if rel_path.endswith(suffix.replace("\\", "/")):
            found.update(values)
    return found


# ----------------------------- colours --------------------------------------

TOKEN_RE = re.compile(
    r"<!--.*?-->|<!\[CDATA\[.*?\]\]>|<\?.*?\?>|<![A-Za-z][^>]*>"
    r"|<(/?)([A-Za-z_][\w:.-]*)((?:[^>\"']|\"[^\"]*\"|'[^']*')*?)(/?)>",
    re.S,
)
PROPS = r"fill|stroke|stop-color|flood-color|lighting-color|color"
ATTR_PAINT_RE = re.compile(r"(?<![\w:-])(%s)(\s*=\s*)([\"'])(.*?)\3" % PROPS, re.S)
CSS_PAINT_RE = re.compile(r"(?<![\w-])(%s)(\s*:\s*)([^;}\"]+)" % PROPS)
STYLE_ATTR_RE = re.compile(r"(?<![\w:-])(style\s*=\s*)([\"'])(.*?)\2", re.S)
CSS_RULE_RE = re.compile(r"([^{}]*)\{([^{}]*)\}")

TEXT_TAGS = {"text", "tspan", "textPath"}
SKIP_TAGS = {"mask", "clipPath"}           # never recolour these
SHAPE_TAGS = {"rect", "path", "polygon", "circle", "ellipse", "g", "use"}
NO_PAINT = {"", "none", "transparent", "inherit", "currentcolor",
            "context-fill", "context-stroke"}
WHITES = {"#fff", "#ffffff", "#ffff", "#ffffffff", "white",
          "rgb(255,255,255)", "rgba(255,255,255,1)"}


def attr(tag, name):
    m = re.search(r"(?<![\w:-])%s\s*=\s*([\"'])(.*?)\1" % re.escape(name), tag, re.S)
    return m.group(2) if m else None


def paintable(value, keep_white, solid):
    v = value.strip().lower().replace(" ", "")
    v = v.replace("!important", "")
    if v in NO_PAINT:
        return False
    if v.startswith("url("):
        return solid
    return not (keep_white and v in WHITES)


def resolve(color, value):
    """The new colour for an old value, or None to leave it.
    color is either a fixed colour or a function old -> new."""
    new = color(value) if callable(color) else color
    if not new or new.lower() == value.strip().lower():
        return None
    return new


def paint_css(css, color, keep_white, solid, props, counter):
    def sub(m):
        prop, colon, value = m.groups()
        if prop not in props or not paintable(value, keep_white, solid):
            return m.group(0)
        trail = re.search(r"\s*(!important)?\s*$", value).group(0)
        new = resolve(color, value.strip().replace("!important", "").strip())
        if not new:
            return m.group(0)
        counter[0] += 1
        return prop + colon + new + trail
    return CSS_PAINT_RE.sub(sub, css)


def paint_tag(tag, color, keep_white=False, solid=False, force_fill=False,
              props=("fill", "stroke", "stop-color", "flood-color",
                     "lighting-color", "color")):
    """Recolour one start tag. Returns (new tag, number of changes)."""
    counter = [0]

    def attr_sub(m):
        prop, eq, q, value = m.groups()
        if prop not in props or not paintable(value, keep_white, solid):
            return m.group(0)
        new = resolve(color, value)
        if not new:
            return m.group(0)
        counter[0] += 1
        return "%s%s%s%s%s" % (prop, eq, q, new, q)

    # style="..." first, then plain attributes outside it
    style_m = STYLE_ATTR_RE.search(tag)
    if style_m:
        new_style = paint_css(style_m.group(3), color, keep_white, solid, props, counter)
        before = ATTR_PAINT_RE.sub(attr_sub, tag[: style_m.start()])
        after = ATTR_PAINT_RE.sub(attr_sub, tag[style_m.end():])
        tag = before + style_m.group(1) + style_m.group(2) + new_style + style_m.group(2) + after
    else:
        tag = ATTR_PAINT_RE.sub(attr_sub, tag)

    if force_fill and isinstance(color, str):
        has_fill_attr = attr(tag, "fill") is not None
        style = attr(tag, "style") or ""
        has_fill_style = re.search(r"(?<![\w-])fill\s*:", style) is not None
        end = len(tag) - (2 if tag.endswith("/>") else 1)
        if not has_fill_attr and not has_fill_style:
            tag = tag[:end].rstrip() + ' fill="%s"' % color + tag[end:]
            counter[0] += 1
            end = len(tag) - (2 if tag.endswith("/>") else 1)
        # A class can override the fill attribute, so pin it inline too.
        if attr(tag, "class") and not has_fill_style:
            if style_m or attr(tag, "style") is not None:
                tag = STYLE_ATTR_RE.sub(
                    lambda m: m.group(1) + m.group(2) + m.group(3).rstrip("; ")
                    + ("; " if m.group(3).strip() else "") + "fill:" + color
                    + m.group(2), tag, count=1)
            else:
                tag = tag[:end].rstrip() + ' style="fill:%s"' % color + tag[end:]
    return tag, counter[0]


def canvas_box(svg_text):
    m = re.search(r"<svg\b[^>]*>", svg_text)
    if not m:
        return None
    root = m.group(0)
    vb = attr(root, "viewBox")
    try:
        if vb:
            x, y, w, h = (float(n) for n in re.split(r"[\s,]+", vb.strip()))
            return x, y, w, h
        w = float(re.match(r"[\d.]+", attr(root, "width")).group(0))
        h = float(re.match(r"[\d.]+", attr(root, "height")).group(0))
        return 0.0, 0.0, w, h
    except (TypeError, ValueError, AttributeError):
        return None


def num(value, default=0.0):
    if value is None:
        return default
    m = re.match(r"\s*(-?[\d.]+)", value)
    return float(m.group(1)) if m else None


def is_background(local, tag, box):
    label = " ".join(attr(tag, k) or "" for k in ("id", "class", "data-role", "data-label", "data-field"))
    if local in SHAPE_TAGS and re.search(r"(^|[\s_-])(background|bg)($|[\s_\d-])", label.lower()):
        return True
    if local != "rect":
        return False
    w, h = attr(tag, "width"), attr(tag, "height")
    if w == "100%" and h == "100%":
        return True
    if not box:
        return False
    bx, by, bw, bh = box
    x, y, w, h = num(attr(tag, "x")), num(attr(tag, "y")), num(w, None), num(h, None)
    if None in (x, y, w, h):
        return False
    tol = 0.02 * max(bw, bh)
    return x <= bx + tol and y <= by + tol and x + w >= bx + bw - tol and y + h >= by + bh - tol


def css_category(selector, class_cats, id_cats):
    selector = selector.split(";")[-1].split("}")[-1].replace("<![CDATA[", "")
    cats = set()
    for part in selector.split(","):
        part = part.strip()
        if not part or part.startswith("@"):
            continue
        for c in re.findall(r"\.([\w-]+)", part):
            cats |= class_cats.get(c, set())
        for i in re.findall(r"#([\w-]+)", part):
            cats |= id_cats.get(i, set())
        last = re.split(r"[\s>+~]+", part)[-1]
        tag = re.match(r"[A-Za-z][\w-]*", last)
        if tag and not re.search(r"[.#]", last.split(tag.group(0), 1)[0]):
            cats.add("text" if tag.group(0) in TEXT_TAGS else "artwork")
    if cats <= {"skip"} and cats:
        return None
    cats.discard("skip")
    if not cats or "artwork" in cats:
        return "artwork"
    if "background" in cats:
        return "background"
    return "name" if cats == {"name"} else "text"


def recolor(svg_text, colors, name_fields):
    """Repaint every element by its role. Returns (text, Counter, warnings)."""
    box = canvas_box(svg_text)
    edits, stack, style_regions = [], [], []
    counts, warnings = Counter(), []
    class_cats, id_cats = defaultdict(set), defaultdict(set)
    open_style, images, found_bg = None, 0, False

    for m in TOKEN_RE.finditer(svg_text):
        if m.group(2) is None:
            continue
        closing, tagname, selfclose = m.group(1), m.group(2), m.group(4)
        local = tagname.split(":")[-1]
        if closing:
            if local == "style" and open_style is not None:
                style_regions.append((open_style, m.start()))
                open_style = None
            while stack:
                if stack.pop()[0] == local:
                    break
            continue

        tag = m.group(0)
        parent = stack[-1] if stack else (None, None, False)
        in_skip = parent[2] or local in SKIP_TAGS
        force = False

        if in_skip:
            cat = "skip"
        elif local == "style":
            cat = None
            if not selfclose:
                open_style = m.end()
        elif local in TEXT_TAGS:
            field = attr(tag, "data-field")
            parent_cat = parent[1] if parent[0] in TEXT_TAGS else None
            if field and match_key(field, name_fields):
                cat = "name"
            elif local == "text" or field:
                cat = "text"
            else:
                cat = parent_cat or "text"
            force = local == "text" or cat != parent_cat
        elif is_background(local, tag, box):
            cat = "background"
            found_bg = True
        else:
            cat = "artwork"
            if local == "image":
                images += 1

        if cat:
            for c in (attr(tag, "class") or "").split():
                class_cats[c].add(cat)
            if attr(tag, "id"):
                id_cats[attr(tag, "id")].add(cat)

        color = colors.get(cat) if cat else None
        if color:
            if cat in ("name", "text"):
                new, n = paint_tag(tag, color, solid=True, force_fill=force)
            elif cat == "background":
                new, n = paint_tag(tag, color, solid=True, force_fill=True, props=("fill",))
            else:
                new, n = paint_tag(tag, color, keep_white=True)
            if new != tag:
                edits.append((m.start(), m.end(), new))
            counts[cat] += n

        if not selfclose:
            stack.append((local, cat, in_skip))

    # <style> blocks: each rule gets the colour of the elements that use it
    for start, end in style_regions:
        css = svg_text[start:end]

        def rule_sub(r):
            cat = css_category(r.group(1), class_cats, id_cats)
            color = colors.get(cat) if cat else None
            if not color:
                return r.group(0)
            counter = [0]
            props = ("fill",) if cat == "background" else (
                "fill", "stroke", "stop-color", "flood-color", "lighting-color", "color")
            body = paint_css(r.group(2), color, cat == "artwork", cat != "artwork", props, counter)
            counts[cat] += counter[0]
            return r.group(1) + "{" + body + "}"

        new_css = CSS_RULE_RE.sub(rule_sub, css)
        if new_css != css:
            edits.append((start, end, new_css))

    for start, end, new in sorted(edits, reverse=True):
        svg_text = svg_text[:start] + new + svg_text[end:]

    if images:
        warnings.append("%d embedded image(s) can't be recoloured; check them by eye" % images)
    if isinstance(colors.get("background"), str) and not found_bg:
        warnings.append("no background shape found; the card is transparent (prints as white paper)")
    return svg_text, counts, warnings


# ----------------------------- text -----------------------------------------

def find_close(s, pos, tag):
    """Find the closing tag that matches an opening tag ending at pos."""
    pat = re.compile(r"<(/?)%s\b[^>]*?(/?)>" % re.escape(tag), re.S)
    depth = 1
    while True:
        m = pat.search(s, pos)
        if not m:
            raise ValueError("no closing </%s>" % tag)
        if m.group(1):
            depth -= 1
        elif not m.group(2):
            depth += 1
        if depth == 0:
            return m.start(), m.end()
        pos = m.end()


def plain(raw):
    return html.unescape(re.sub(r"<[^>]+>", "", raw))


def shown(raw):
    children = CHILD_RE.findall(raw)
    if len(children) > 1:
        return " / ".join(plain(c[1]).strip() for c in children)
    return plain(raw).strip()


def esc(text):
    return html.escape(text, quote=False)


def match_case(original, new):
    letters = [c for c in original if c.isascii() and c.isalpha()]
    if letters and all(c.isupper() for c in letters):
        return new.upper()
    return new


def as_lines(value):
    if isinstance(value, (list, tuple)):
        return [str(v) for v in value]
    return str(value).split("\n")


def font_size(attrs, default=10.0):
    m = re.search(r'\bfont-size="([\d.]+)"', attrs)
    return float(m.group(1)) if m else default


def build_multiline(raw, children, lines, parent_attrs, warnings, field):
    first, last = children[0], children[-1]
    before = raw[: first.start()]
    after = raw[last.end():]
    gap = raw[children[0].end(): children[1].start()] if len(children) > 1 else ""

    if len(lines) != len(children):
        warnings.append(
            "%s: %d line(s) in template, %d given; check it still fits"
            % (field, len(children), len(lines))
        )

    parts = []
    for i, line in enumerate(lines):
        if i < len(children):
            attrs = children[i].group(1)
            original = plain(children[i].group(2))
        else:
            attrs = last.group(1)
            original = plain(last.group(2))
            if len(children) == 1:  # only a dy="0" line to copy: invent spacing
                step = round(font_size(parent_attrs) * 1.6, 1)
                attrs = re.sub(r'\bdy="[^"]*"', 'dy="%s"' % step, attrs)
        parts.append("<tspan%s>%s</tspan>" % (attrs, esc(match_case(original, line))))
    return before + gap.join(parts) + after


def new_inner(raw, value, attrs, field, warnings):
    original = plain(raw)
    children = list(CHILD_RE.finditer(raw))
    lines = as_lines(value)

    if 'data-multiline="true"' in attrs:
        if not children:
            warnings.append("%s: marked multiline but has no line tspans; skipped" % field)
            return None
        return build_multiline(raw, children, lines, attrs, warnings, field)

    if len(lines) > 1:  # several lines for a one-line field: join them
        m = SEP_RE.search(original)
        sep = m.group(0) if m else " · "
        text = sep.join(lines)
    else:
        text = lines[0]
    text = match_case(original, text)

    if not children:
        m = PAD_RE.match(raw)
        return m.group(1) + esc(text) + m.group(3)

    warnings.append("%s: unexpected inner structure, replaced with plain text" % field)
    return esc(text)


# ----------------------------- per file -------------------------------------

def update_text(svg_text, rel_path, cfg):
    changes, warnings, edits = [], [], []
    details, by_prefix = cfg["details"], cfg["by_prefix"]
    roles = set(details) | {k for p in by_prefix.values() for k in p}
    file_overrides = override_for(rel_path, cfg["overrides"])

    for m in START_RE.finditer(svg_text):
        tag, attrs, field = m.group(1), m.group(2), m.group(3)
        if field in file_overrides:
            value = file_overrides[field]
        else:
            role = match_key(field, roles)
            if not role:
                continue
            prefix_values = by_prefix.get(field.split("_", 1)[0], {})
            value = prefix_values[role] if role in prefix_values else details.get(role)
        if value is None:
            continue

        close_start, _ = find_close(svg_text, m.end(), tag)
        raw = svg_text[m.end():close_start]
        if 'data-field="' in raw:
            warnings.append("%s: contains other fields; skipped" % field)
            continue

        inner = new_inner(raw, value, attrs, field, warnings)
        if inner is None or inner == raw:
            continue
        edits.append((m.end(), close_start, inner))
        changes.append((field, shown(raw), shown(inner)))
        if 'data-autofill="' in attrs:
            warnings.append(
                "%s: this field has data-autofill; your editor may recalculate it" % field
            )

    for start, end, new in sorted(edits, reverse=True):
        svg_text = svg_text[:start] + new + svg_text[end:]
    return svg_text, changes, warnings


def to_rgb(value):
    v = value.strip().lower().replace(" ", "")
    m = re.fullmatch(r"#([0-9a-f]{3}|[0-9a-f]{6})", v)
    if m:
        h = m.group(1)
        if len(h) == 3:
            h = "".join(c * 2 for c in h)
        return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))
    m = re.fullmatch(r"rgba?\((\d+),(\d+),(\d+)(?:,[\d.]+)?\)", v)
    if m:
        return tuple(min(255, int(n)) for n in m.groups())
    return None


def to_lab(rgb):
    def lin(c):
        c /= 255.0
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    r, g, b = (lin(c) for c in rgb)
    x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047
    y = 0.2126 * r + 0.7152 * g + 0.0722 * b
    z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883

    def f(t):
        return t ** (1 / 3) if t > 0.008856 else 7.787 * t + 16 / 116
    fx, fy, fz = f(x), f(y), f(z)
    return 116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)


def color_distance(a, b):
    """How different two colours look (about 2 = barely visible, 10 = clearly)."""
    la, lb = to_lab(a), to_lab(b)
    return sum((p - q) ** 2 for p, q in zip(la, lb)) ** 0.5


def similar_color_map(svg_text, cfg):
    """Group look-alike colours used by name/text/artwork parts that keep their
    colours, and map each one to the most-used colour of its group."""
    keep = {c for c in ("name", "text", "artwork") if not cfg["colors"].get(c)}
    if not keep:
        return {}
    used = Counter()

    def collect(value):
        if to_rgb(value):
            used[value.strip()] += 1
        return None

    recolor(svg_text, {c: collect for c in keep}, cfg["name_fields"])

    leaders, mapping = [], {}
    for value, _ in used.most_common():
        rgb = to_rgb(value)
        for leader in leaders:
            if color_distance(rgb, to_rgb(leader)) <= cfg["similar_colors"]:
                if to_rgb(leader) != rgb:
                    mapping[value.lower()] = leader
                break
        else:
            leaders.append(value)
    return mapping


def norm_hex(rgb):
    return "#%02X%02X%02X" % rgb


def count_inks(svg_text, name_fields):
    """Colours that still show on the finished card (white not counted).
    Returns (set of ink colours, background colour or None)."""
    inks, background = set(), []

    def collect(value):
        rgb = to_rgb(value) or ({"black": (0, 0, 0)}.get(value.strip().lower()))
        if rgb and rgb != (255, 255, 255):
            inks.add(norm_hex(rgb))
        return None

    def collect_bg(value):
        rgb = to_rgb(value)
        if rgb and rgb != (255, 255, 255):
            background.append(norm_hex(rgb))
        return None

    recolor(svg_text, {"name": collect, "text": collect, "artwork": collect,
                       "background": collect_bg}, name_fields)

    # Text with no colour set anywhere prints black.
    stack = []
    for m in TOKEN_RE.finditer(svg_text):
        if m.group(2) is None:
            continue
        local = m.group(2).split(":")[-1]
        if m.group(1):
            while stack:
                if stack.pop()[0] == local:
                    break
            continue
        tag = m.group(0)
        parent_fill, parent_skip = (stack[-1][1], stack[-1][2]) if stack else (None, False)
        style = attr(tag, "style") or ""
        sm = re.search(r"(?<![\w-])fill\s*:\s*([^;]+)", style)
        own = sm.group(1).strip() if sm else attr(tag, "fill")
        skip = parent_skip or local in SKIP_TAGS or local == "defs"
        fill = own or parent_fill or (attr(tag, "class") and "class")
        if local == "text" and not skip and not fill:
            inks.add("#000000")
        if not m.group(4):
            stack.append((local, fill, skip))
    return inks, (background[0] if background else None)


def describe_inks(inks):
    others = sorted(inks - {"#000000"})
    black = "#000000" in inks
    n = len(others)
    word = "colour" if n == 1 else "colours"
    if black and n:
        label = "black + %d %s" % (n, word)
    elif black:
        label = "black only"
    elif n:
        label = "%d %s" % (n, word)
    else:
        label = "no colours (all white)"
    return label, others


def process(svg_text, rel_path, cfg):
    svg_text, changes, warnings = update_text(svg_text, rel_path, cfg)
    counts, merged = Counter(), {}
    colors = dict(cfg["colors"])

    if cfg.get("similar_colors"):
        merged = similar_color_map(svg_text, cfg)
        if merged:
            snap = lambda value: merged.get(value.strip().lower())
            for cat in ("name", "text", "artwork"):
                if not colors.get(cat):
                    colors[cat] = snap

    if any(colors.values()):
        svg_text, counts, color_warnings = recolor(svg_text, colors, cfg["name_fields"])
        warnings += color_warnings
    return svg_text, changes, warnings, counts, merged


# ----------------------------- main -----------------------------------------

def load_config(values_path):
    cfg = {
        "details": DETAILS,
        "by_prefix": BY_PREFIX,
        "colors": COLORS,
        "name_fields": NAME_FIELDS,
        "similar_colors": SIMILAR_COLORS,
        "overrides": OVERRIDES,
    }
    if values_path:
        data = json.loads(Path(values_path).read_text(encoding="utf-8"))
        for key in cfg:
            if key in data:
                cfg[key] = data[key]
    return cfg


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("templates", help="folder containing the SVG templates")
    ap.add_argument("--out", help="output folder (default: <templates>_updated)")
    ap.add_argument("--in-place", action="store_true", help="overwrite the original files")
    ap.add_argument("--dry-run", action="store_true", help="print changes only")
    ap.add_argument("--values", help="JSON file with details / by_prefix / colors / name_fields / overrides")
    args = ap.parse_args()

    root = Path(args.templates).resolve()
    if not root.is_dir():
        sys.exit("Not a folder: %s" % root)
    svgs = sorted(root.rglob("*.svg"))
    if not svgs:
        sys.exit("No .svg files found under %s" % root)

    cfg = load_config(args.values)
    out_root = root if args.in_place else Path(args.out or str(root) + "_updated").resolve()
    if not args.in_place and not args.dry_run:
        if out_root.exists():
            sys.exit("Output folder already exists: %s (delete it or use --out)" % out_root)
        shutil.copytree(root, out_root)

    total_fields = total_colors = 0
    tally = Counter()
    for path in svgs:
        rel = path.relative_to(root).as_posix()
        with open(path, encoding="utf-8", newline="") as f:
            text = f.read()
        try:
            new_text, changes, warnings, counts, merged = process(text, rel, cfg)
        except ValueError as e:
            print("\n%s\n  ERROR: %s (file skipped)" % (rel, e))
            continue

        print("\n" + rel)
        for field, old, new in changes:
            print("  %-30s %s  ->  %s" % (field, old, new))
        set_parts = [cat for cat in ("name", "text", "artwork", "background")
                     if counts[cat] and cfg["colors"].get(cat)]
        if set_parts:
            print("  colours: " + ", ".join(
                "%s %s (%d)" % (cat, cfg["colors"][cat], counts[cat]) for cat in set_parts))
        for old, new in sorted(merged.items()):
            print("  matched look-alike colour %s -> %s" % (old.upper(), new.upper()))
        for w in warnings:
            print("  WARNING: " + w)

        inks, bg = count_inks(new_text, cfg["name_fields"])
        label, others = describe_inks(inks)
        line = "  COLOURS LEFT: " + label
        if others:
            line += " (" + ", ".join(others) + ")"
        if bg:
            line += ", on a %s background" % bg
        print(line)
        tally[label] += 1
        total_fields += len(changes)
        total_colors += sum(counts.values())

        if new_text != text and not args.dry_run:
            with open(out_root / rel, "w", encoding="utf-8", newline="") as f:
                f.write(new_text)

    print("\nColours left per template:")
    for label, n in sorted(tally.items(), key=lambda kv: (-kv[1], kv[0])):
        print("  %3d template(s): %s" % (n, label))

    where = "nothing written (dry run)" if args.dry_run else str(out_root)
    print("\n%d field(s) and %d colour(s) updated in %d file(s) checked. Output: %s"
          % (total_fields, total_colors, len(svgs), where))


if __name__ == "__main__":
    main()
