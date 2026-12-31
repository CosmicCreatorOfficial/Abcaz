#!/usr/bin/env python3
"""EPUB, PDF or text -> <folder>/source.txt. Usage: python3 books/get_text.py <file> <folder>"""
import html, pathlib, posixpath, re, subprocess, sys, urllib.parse, zipfile
import xml.etree.ElementTree as ET


def epub(path):
    with zipfile.ZipFile(path) as z:
        tag = lambda root, name: [e for e in root.iter() if e.tag.split("}")[-1] == name]
        opf = tag(ET.fromstring(z.read("META-INF/container.xml")), "rootfile")[0].get("full-path")
        root = ET.fromstring(z.read(opf))
        files = {i.get("id"): i.get("href") for i in tag(root, "item")}
        out = []
        for ref in tag(root, "itemref"):  # the spine: reading order
            name = posixpath.normpath(posixpath.join(posixpath.dirname(opf), urllib.parse.unquote(files[ref.get("idref")])))
            t = z.read(name).decode("utf-8", "replace")
            t = re.sub(r"(?is)<(head|script|style)\b.*?</\1>", "", t)
            t = re.sub(r"(?i)</(p|h\d|li|div|blockquote|tr)>|<br\s*/?>", "\n\n", re.sub(r"\s+", " ", t))
            out.append(html.unescape(re.sub(r"<[^>]+>", "", t)))
    return "\n\n".join(out)


src, folder = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
kind = src.suffix.lower()
if kind == ".epub":
    text = epub(src)
elif kind == ".pdf":
    text = subprocess.run(["pdftotext", "-layout", str(src), "-"], capture_output=True, text=True, check=True).stdout
    pages = text.count("\f") or 1
    if len(text.split()) / pages < 40:
        sys.exit(f"Only {len(text.split())} words on {pages} pages: this looks like a scan. It needs OCR or another copy.")
else:
    text = src.read_text(errors="replace")
text = re.sub(r"\n\s*\n+", "\n\n", re.sub(r"[ \t]+", " ", text.replace("\f", "\n\n"))).strip() + "\n"
folder.mkdir(parents=True, exist_ok=True)
(folder / "source.txt").write_text(text)
print(f"{folder / 'source.txt'}: {len(text.split()):,} words. Starts: {text[:120]!r} Ends: {text[-120:]!r}")
