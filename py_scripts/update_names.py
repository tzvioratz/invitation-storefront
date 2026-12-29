#!/usr/bin/env python3
"""
Update the couple's names, parents' names, grandparents' names and the venue
in every invitation SVG template at once.

HOW TO USE
  1. Fill in NAMES below (or put the same structure in a JSON file and pass
     --values my_names.json).
  2. Run:
        python update_names.py path/to/templates
     The updated copies are written to a new folder next to it
     ("templates_updated"). Your originals are not touched.

  Options:
     --out FOLDER     write the copies somewhere else
     --in-place       overwrite the original files instead of copying
     --dry-run        only print what would change; write nothing
     --values FILE    read NAMES / OVERRIDES from a JSON file

WHAT IT CHANGES
  Any element whose data-field ends in one of these (any card/page prefix
  and numeric suffix is fine, e.g. eng_card2_chosson, heb_date2):
     chosson, kallah, chosson_parents, kallah_parents,
     chosson_grandparents, kallah_grandparents,
     venue, address, city_state
  eng_ fields get the "eng" values, heb_ fields get the "heb" values.
  Titles, honorifics, captions and separators are never touched.

WHAT IT PRESERVES
  - Every attribute, coordinate and style (only the text changes).
  - Spaces or &#160; padding around a name (e.g. "&#160;מנחם&#160;").
  - ALL-CAPS: if a template shows the name in capitals, the new value is
    capitalised automatically. Otherwise it is used exactly as typed.
  - Multiline grandparents (and multiline venue fields) keep each line's x/dy/font-size. If you give more
    lines than the template has, extra lines copy the last line's spacing.
  - Single-line grandparents fields get your lines joined with the
    separator that template already uses (· or • or |).
  - Drop-cap names (large first letter, e.g. style-3) are rebuilt with a
    large first letter on each word.

  Templates word parents differently (e.g. some include "ורעיתו" in the
  field, some keep it separate). Use OVERRIDES for templates that need a
  different value, and check the printed report.
"""

import argparse
import html
import json
import re
import shutil
import sys
from pathlib import Path

# ---------------------------------------------------------------------------
# 1. NEW VALUES. Set a value to None to leave that field as it is.
#    Grandparents: give a list, one entry per line.
#    Venue: a string, or a list if the template shows it on several lines
#    (e.g. ["Ateres Chynka", "Brooklyn, NY"]).
# ---------------------------------------------------------------------------
NAMES = {
    "eng": {
        "chosson": "Moshe",
        "kallah": "Tzipi",
        "chosson_parents": "Rabbi and Mrs. Amram and Yocheved Levi",
        "kallah_parents": "Rabbi and Dr. Yisro Cushi ",
        "chosson_grandparents": None,
        "kallah_grandparents": None,
        "venue": None,       # e.g. "Ateres Chynka"
        "address": None,     # e.g. "1 Main Street"
        "city_state": None,  # e.g. "Brooklyn, New York"
    },
    "heb": {
        "chosson": "משה",
        "kallah": "צפורה",
        "chosson_parents": "עמרם ויוכבד לוי",
        "kallah_parents": "יתרו ואסתר כושי",
        "chosson_grandparents": ["הרב קהת ומלכה ", "הרב לוי ועדינה "],
        "kallah_grandparents": ["הרב רעואל ולאה", "הרב יצחק מאיר ושרה "],
        "venue": None,       # e.g. "אולמי עטרת חנה"
        "address": None,     # only if a Hebrew template has heb_address
        "city_state": "אווינגס מילז, מערילנד",  # e.g. "ברוקלין, ניו יורק"
    },
}

# ---------------------------------------------------------------------------
# 2. PER-TEMPLATE OVERRIDES (optional).
#    Key: the end of the file path, e.g. "style-9/hebrew.svg".
#    Value: {full data-field name: new value}. None means "don't change".
# ---------------------------------------------------------------------------
OVERRIDES = {
    # "style-12/hebrew.svg": {"heb_chosson_parents": "אברהם פריד ורעיתו"},
    # "style-9/hebrew.svg":  {"heb_chosson_parents": "אברהם פריד"},
}

# ---------------------------------------------------------------------------

ROLES = [  # longest first so "chosson_parents" is not mistaken for "chosson"
    "chosson_grandparents",
    "kallah_grandparents",
    "chosson_parents",
    "kallah_parents",
    "city_state",
    "chosson",
    "kallah",
    "venue",
    "address",
]

START_RE = re.compile(
    r'<(text|tspan|textPath)\b([^>]*?\bdata-field="([^"]+)"[^>]*)>', re.S
)
CHILD_RE = re.compile(r"<tspan\b([^>]*)>(.*?)</tspan>", re.S)
PAD = r"(?:\s|&#160;|&#xA0;|&#xa0;|&nbsp;|\u00a0)*"
PAD_RE = re.compile(r"^(%s)(.*?)(%s)$" % (PAD, PAD), re.S)
SEP_RE = re.compile(r"\s*[·•|]\s*")


def role_of(field):
    """Return (lang, role) for a data-field name, or None."""
    m = re.match(r"^(eng|heb)_(?:card\d+_)?(?:page\d+_)?(.+?)(\d*)$", field)
    if not m:
        return None
    lang, rest = m.group(1), m.group(2)
    return (lang, rest) if rest in ROLES else None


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
    """Readable text for the report; multiline values shown as 'a / b'."""
    children = CHILD_RE.findall(raw)
    if len(children) > 1 and not any(len(plain(c[1])) == 1 for c in children[::2]):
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


def is_dropcap(raw, children):
    if len(children) < 2 or len(children) % 2:
        return False
    if any("data-field" in c.group(1) for c in children):
        return False
    if re.sub(r"\s", "", CHILD_RE.sub("", raw)):
        return False  # loose text outside the child tspans
    return all(len(plain(children[i].group(2))) == 1 for i in range(0, len(children), 2))


def build_dropcap(children, value):
    big, small = children[0].group(1), children[1].group(1)
    words = value.split()
    parts = []
    for i, word in enumerate(words):
        parts.append("<tspan%s>%s</tspan>" % (big, esc(word[0])))
        rest = word[1:] + (" " if i < len(words) - 1 else "")
        if rest:
            parts.append("<tspan%s>%s</tspan>" % (small, esc(rest)))
    return "".join(parts)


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

    if is_dropcap(raw, children):
        return build_dropcap(children, text)

    warnings.append("%s: unexpected inner structure, replaced with plain text" % field)
    return esc(text)


def override_for(rel_path, overrides):
    found = {}
    for suffix, values in overrides.items():
        if rel_path.endswith(suffix.replace("\\", "/")):
            found.update(values)
    return found


def process(svg_text, rel_path, names, overrides):
    edits, changes, warnings = [], [], []
    file_overrides = override_for(rel_path, overrides)

    for m in START_RE.finditer(svg_text):
        tag, attrs, field = m.group(1), m.group(2), m.group(3)
        hit = role_of(field)
        if not hit:
            continue
        lang, role = hit
        if field in file_overrides:
            value = file_overrides[field]
        else:
            value = names.get(lang, {}).get(role)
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
        old_shown, new_shown = shown(raw), shown(inner)
        changes.append((field, old_shown, new_shown))
        if role.endswith("_parents") and "ורעיתו" in old_shown and "ורעיתו" not in new_shown:
            warnings.append(
                '%s: the template had "ורעיתו" inside this field and the new value '
                "doesn't. Add it to the value or use OVERRIDES for this file" % field
            )

    for start, end, inner in sorted(edits, reverse=True):
        svg_text = svg_text[:start] + inner + svg_text[end:]
    return svg_text, changes, warnings


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("templates", help="folder containing the SVG templates")
    ap.add_argument("--out", help="output folder (default: <templates>_updated)")
    ap.add_argument("--in-place", action="store_true", help="overwrite the original files")
    ap.add_argument("--dry-run", action="store_true", help="print changes only")
    ap.add_argument("--values", help="JSON file with {\"eng\": {...}, \"heb\": {...}, \"overrides\": {...}}")
    args = ap.parse_args()

    names, overrides = NAMES, OVERRIDES
    if args.values:
        data = json.loads(Path(args.values).read_text(encoding="utf-8"))
        names = {"eng": data.get("eng", {}), "heb": data.get("heb", {})}
        overrides = data.get("overrides", {})

    root = Path(args.templates).resolve()
    if not root.is_dir():
        sys.exit("Not a folder: %s" % root)
    out_root = root if args.in_place else Path(args.out or str(root) + "_updated").resolve()

    svgs = sorted(root.rglob("*.svg"))
    if not svgs:
        sys.exit("No .svg files found under %s" % root)

    if not args.in_place and not args.dry_run:
        if out_root.exists():
            sys.exit("Output folder already exists: %s (delete it or use --out)" % out_root)
        shutil.copytree(root, out_root)

    total = 0
    for path in svgs:
        rel = path.relative_to(root).as_posix()
        with open(path, encoding="utf-8", newline="") as f:
            text = f.read()
        try:
            new_text, changes, warnings = process(text, rel, names, overrides)
        except ValueError as e:
            print("\n%s\n  ERROR: %s (file skipped)" % (rel, e))
            continue

        if changes or warnings:
            print("\n" + rel)
            for field, old, new in changes:
                print("  %-28s %s  ->  %s" % (field, old.replace("\n", " / "), new.replace("\n", " / ")))
            for w in warnings:
                print("  WARNING: " + w)
        total += len(changes)

        if changes and not args.dry_run:
            with open(out_root / rel, "w", encoding="utf-8", newline="") as f:
                f.write(new_text)

    where = "nothing written (dry run)" if args.dry_run else str(out_root)
    print("\n%d field(s) updated in %d file(s) checked. Output: %s" % (total, len(svgs), where))


if __name__ == "__main__":
    main()
