import os
from fontTools.ttLib import TTFont

# Change this to your folder path, or leave as "." to scan the current folder
source_folder = "."
valid_extensions = (".ttf", ".otf", ".woff")

for root, dirs, files in os.walk(source_folder):
    for file in files:
        if file.lower().endswith(valid_extensions):
            input_path = os.path.join(root, file)
            output_path = os.path.splitext(input_path)[0] + ".woff2"
            
            # Skip if already converted
            if os.path.exists(output_path):
                continue
                
            try:
                font = TTFont(input_path)
                font.flavor = "woff2"
                font.save(output_path)
                print(f"Converted: {file} -> {os.path.basename(output_path)}")
            except Exception as e:
                print(f"Failed on {file}: {e}")
