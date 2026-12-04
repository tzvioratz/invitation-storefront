import os
from fontTools.ttLib import TTFont

# Saves fonts_list.txt inside the assets folder alongside the script
script_dir = os.path.dirname(os.path.abspath(__file__))
project_root = os.path.dirname(script_dir)
output_file = os.path.join(script_dir, "fonts_list.txt")

font_entries = []

def get_font_name(font_path):
    try:
        font = TTFont(font_path)
        name_table = font["name"]
        for name_id in (16, 1):
            record = name_table.getName(name_id, 3, 1, 0x409) or name_table.getName(name_id, 1, 0, 0)
            if record:
                return record.toUnicode().strip()
    except Exception:
        pass
    return os.path.splitext(os.path.basename(font_path))[0]

# Scans everything inside the assets folder
for root, dirs, files in os.walk(script_dir):
    for file in sorted(files):
        if file.lower().endswith(".woff2"):
            full_path = os.path.join(root, file)
            # Builds the path relative to your main project root (e.g., "assets/fonts/Font.woff2")
            rel_path = os.path.relpath(full_path, project_root).replace("\\", "/")
            font_name = get_font_name(full_path)
            font_entries.append((font_name, rel_path))

max_name_len = max((len(name) for name, _ in font_entries), default=0)

with open(output_file, "w", encoding="utf-8") as f:
    for name, path in font_entries:
        name_field = f'"{name}",'.ljust(max_name_len + 3)
        f.write(f'  {{ name: {name_field} file: "{path}" }},\n')

print(f"Done! Listed {len(font_entries)} fonts in {output_file}.")
