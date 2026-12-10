#!/usr/bin/env python3
"""
Update the bar mitzvah details (boy's name, parents, grandparents, venue,
address, date, times) and the colours in every SVG template at once.

HOW TO USE
  1. Fill in DETAILS and COLORS below (or put the same structure in a JSON
     file and pass --values my_details.json).
  2. See which colours your templates use (to fill in COLORS):
        python update_bar_mitzvah.py path/to/templates --list-colors
  3. Run:
        python update_bar_mitzvah.py path/to/templates
     The updated copies are written to a new folder next to it
     ("templates_updated"). Your originals are not touched.

  Options:
     --out FOLDER     write the copies somewhere else
     --in-place       overwrite the original files instead of copying
     --dry-run        only print what would change; write nothing
     --values FILE    read the settings from a JSON file
     --list-colors    list every colour used in the templates, then stop

WHAT IT CHANGES
  Text: any element whose data-field ends in one of the DETAILS keys
  (any prefix and numeric suffix is fine: heb_venue, eng_venue, card2_venue2).
  Titles, honorifics, wording lines, prefixes ("SHACHARIS AT") and
  separators are never touched unless you add their name to DETAILS.

  Colours: every fill / stroke / stop-color (in attributes, style="..." and
  <style> blocks) that matches a key in COLORS is swapped for its value.
  FIELD_COLORS can additionally give one field its own colour.

WHAT IT PRESERVES
  - Every attribute, coordinate and style (only text and colours change).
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
from collections import Counter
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
# 2. COLOURS. Old colour -> new colour. Run with --list-colors to see which
#    colours your templates use. Leave empty ({}) to keep all colours.
# ---------------------------------------------------------------------------
COLORS = {
    "#B79B76": "#7A8FA6",   # gold rules      -> slate blue
    "#B39570": "#6F86A0",   # gold name text  -> slate blue
    "#4E4948": "#2F3A45",   # body text       -> dark navy
    # "#FFFFFF": "#FBF8F2", # background
}

# Optional: give one field its own colour, whatever it was before.
FIELD_COLORS = {
    # "bar_mitzvah_name_english": "#1F4E79",
}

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
PAD = r"(?:\s|&#160;|&#xA0;|&#xa0;|&nbsp;|\u00a0)*"
PAD_RE = re.compile(r"^(%s)(.*?)(%s)$" % (PAD, PAD), re.S)
SEP_RE = re.compile(r"\s*[·•|]\s*")
COLOR_RE = re.compile(
    r"(\b(?:fill|stroke|stop-color|flood-color|lighting-color|color)\s*(?:=\s*[\"']|:\s*))"
    r"(#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3}))(?![0-9a-fA-F])"
)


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

def norm_color(c):
    c = c.lstrip("#")
    if len(c) == 3:
        c = "".join(ch * 2 for ch in c)
    return "#" + c.upper()


def recolor(svg_text, colors):
    """Swap mapped colours. Returns (text, Counter of changes, set of unmapped)."""
    mapping = {norm_color(k): v for k, v in colors.items() if v}
    hits, unmapped = Counter(), set()

    def swap(m):
        old = norm_color(m.group(2))
        if old in mapping:
            hits[(old, mapping[old])] += 1
            return m.group(1) + mapping[old]
        unmapped.add(old)
        return m.group(0)

    return COLOR_RE.sub(swap, svg_text), hits, unmapped


def set_fill(start_tag, color):
    if re.search(r'\bfill="[^"]*"', start_tag):
        return re.sub(r'\bfill="[^"]*"', 'fill="%s"' % color, start_tag, count=1)
    return start_tag[:-1] + ' fill="%s">' % color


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

def process(svg_text, rel_path, cfg):
    changes, warnings = [], []
    svg_text, color_hits, unmapped = recolor(svg_text, cfg["colors"])

    details, by_prefix = cfg["details"], cfg["by_prefix"]
    roles = set(details) | {k for p in by_prefix.values() for k in p}
    field_colors = cfg["field_colors"]
    file_overrides = override_for(rel_path, cfg["overrides"])

    edits = []
    for m in START_RE.finditer(svg_text):
        tag, attrs, field = m.group(1), m.group(2), m.group(3)

        # Field colour
        fc_key = field if field in field_colors else match_key(field, field_colors)
        if fc_key and field_colors[fc_key]:
            new_tag = set_fill(m.group(0), field_colors[fc_key])
            if new_tag != m.group(0):
                edits.append((m.start(), m.end(), new_tag))
                changes.append((field, "(colour)", field_colors[fc_key]))

        # Text value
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
    return svg_text, changes, warnings, color_hits, unmapped


# ----------------------------- main -----------------------------------------

def load_config(values_path):
    cfg = {
        "details": DETAILS,
        "by_prefix": BY_PREFIX,
        "colors": COLORS,
        "field_colors": FIELD_COLORS,
        "overrides": OVERRIDES,
    }
    if values_path:
        data = json.loads(Path(values_path).read_text(encoding="utf-8"))
        for key in cfg:
            cfg[key] = data.get(key, {})
    return cfg


def list_colors(svgs, root):
    counts, where = Counter(), {}
    for path in svgs:
        text = path.read_text(encoding="utf-8")
        for m in COLOR_RE.finditer(text):
            c = norm_color(m.group(2))
            counts[c] += 1
            where.setdefault(c, set()).add(path.relative_to(root).as_posix())
    print("Colours used (count, number of files):")
    for c, n in counts.most_common():
        print("  %s  %5d uses in %d file(s)" % (c, n, len(where[c])))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("templates", help="folder containing the SVG templates")
    ap.add_argument("--out", help="output folder (default: <templates>_updated)")
    ap.add_argument("--in-place", action="store_true", help="overwrite the original files")
    ap.add_argument("--dry-run", action="store_true", help="print changes only")
    ap.add_argument("--values", help="JSON file with details / by_prefix / colors / field_colors / overrides")
    ap.add_argument("--list-colors", action="store_true", help="list colours used, then stop")
    args = ap.parse_args()

    root = Path(args.templates).resolve()
    if not root.is_dir():
        sys.exit("Not a folder: %s" % root)
    svgs = sorted(root.rglob("*.svg"))
    if not svgs:
        sys.exit("No .svg files found under %s" % root)

    if args.list_colors:
        list_colors(svgs, root)
        return

    cfg = load_config(args.values)
    out_root = root if args.in_place else Path(args.out or str(root) + "_updated").resolve()
    if not args.in_place and not args.dry_run:
        if out_root.exists():
            sys.exit("Output folder already exists: %s (delete it or use --out)" % out_root)
        shutil.copytree(root, out_root)

    total_fields = total_colors = 0
    for path in svgs:
        rel = path.relative_to(root).as_posix()
        with open(path, encoding="utf-8", newline="") as f:
            text = f.read()
        try:
            new_text, changes, warnings, color_hits, unmapped = process(text, rel, cfg)
        except ValueError as e:
            print("\n%s\n  ERROR: %s (file skipped)" % (rel, e))
            continue

        if changes or warnings or color_hits:
            print("\n" + rel)
            for field, old, new in changes:
                print("  %-30s %s  ->  %s" % (field, old, new))
            for (old, new), n in sorted(color_hits.items()):
                print("  colour %s -> %s  (%d)" % (old, new, n))
            if cfg["colors"] and unmapped:
                print("  colours left as they were: " + ", ".join(sorted(unmapped)))
            for w in warnings:
                print("  WARNING: " + w)
        total_fields += len(changes)
        total_colors += sum(color_hits.values())

        if (changes or color_hits) and not args.dry_run:
            with open(out_root / rel, "w", encoding="utf-8", newline="") as f:
                f.write(new_text)

    where = "nothing written (dry run)" if args.dry_run else str(out_root)
    print("\n%d field(s) and %d colour(s) updated in %d file(s) checked. Output: %s"
          % (total_fields, total_colors, len(svgs), where))


if __name__ == "__main__":
    main()
