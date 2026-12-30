"""Inline everything into one HTML file: python bundle.py out.html"""
import os
import re
import sys

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")


def read(path):
    with open(os.path.join(root, path), encoding="utf-8") as f:
        return f.read()


html = read("index.html")
html = html.replace('<link rel="stylesheet" href="style.css">', "<style>\n" + read("style.css") + "</style>")
html = re.sub(r'<script src="([^"]+)"></script>', lambda m: "<script>\n" + read(m.group(1)).replace("</script", "<\\/script") + "</script>", html)
with open(sys.argv[1], "w", encoding="utf-8") as f:
    f.write(html)
