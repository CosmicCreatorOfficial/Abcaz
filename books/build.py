#!/usr/bin/env python3
"""lessons.json -> one web page. Usage: python3 books/build.py books/<slug>   (writes <slug>/index.html)

Look of a book: look.css (colours) and cover.svg (picture) in its folder. Refuses to build if check.py finds an error."""
import html, json, pathlib, re, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from check import check

here, d = pathlib.Path(__file__).parent, pathlib.Path(sys.argv[1])
if not check(d):
    sys.exit("Not built: fix the errors above first.")
b, det = (json.loads((d / f).read_text()) for f in ("lessons.json", "details.json"))
words = lambda *t: sum(len(x.split()) for x in t if x)
data = []
for l in b["lessons"]:
    s, q, body = l.get("story", {}).get("text"), l.get("quote", {}).get("text"), [p["text"] for p in l["body"]]
    data.append({k: v for k, v in dict(id=l["id"], title=l["title"], idea=l["idea"], body=body, story=s, quote=q.strip("“”\"") if q else None, by=l.get("quote", {}).get("by"), today=l.get("today"), try_it=l["try_it"], quiz=l["quiz"],
        min=round(words(l["idea"], *body, s, q, l.get("today"), l["try_it"], l["quiz"]["q"], *l["quiz"]["options"]) / 200, 2)).items() if v is not None})
n = {w: sum(p["weight"] == w for s in det["sections"] for p in s["points"]) for w in ("must", "should", "color")}
e = html.escape
v = dict(title=e(b["title"]), byline=e(f"{b['author']}, {b['year']}"), author=e(b["author"]), hook=e(b["hook"]), count=len(data), first="lesson-1", slug=d.resolve().name,
    minute="".join(f"<li>{e(x)}</li>" for x in b["one_minute"]), look=(d / "look.css").read_text().strip(), cover=(d / "cover.svg").read_text().strip(),
    complete=f"We listed {sum(n.values())} points in this book before writing a word. All {n['must']} key points and all {n['should']} supporting points are in these lessons. We left out {n['color']} small asides, such as jokes and repeated sayings.",
    source=e(b["source"].rstrip(".") + "."), search=e(f"{b['title']} by {b['author']} as {len(data)} short lessons, each with one idea, a story, a task and a quiz question. Read the one-minute version, work through the lessons and track progress. A book summary in the style of a study guide."),
    data=json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c"))
page = re.sub(r"\{\{(\w+)\}\}", lambda m: str(v[m[1]]), (here / "template.html").read_text())
(d / "index.html").write_text(page)
print(f"{d / 'index.html'}: {len(data)} lessons, {sum(l['min'] for l in data):.0f} minutes")
