#!/usr/bin/env python3
"""Proves a book summary is complete and honest. Usage: python3 books/check.py books/<slug>

details.json: ids unique, kinds and weights valid, every quote really in source.txt.
lessons.json: every must/should point covered, no made-up ids, quotes exact, quizzes valid.
Exits 1 on any error. It checks promises, not writing: a person or agent still has to read it."""
import collections, json, pathlib, re, sys

KINDS = {"claim", "rule", "reason", "story", "example", "number", "definition", "caveat", "quote"}
WEIGHTS = ("must", "should", "color")


def norm(s):
    s = s.translate(str.maketrans("“”‘’—–", "\"\"''--")).replace("--", "-").replace("_", "")
    return re.sub(r"\s+", " ", s).strip(" .…,;:-\"'").lower()


def check(folder):
    d, errs = pathlib.Path(folder), []
    details = json.loads((d / "details.json").read_text())
    src = d / "source.txt"
    text = norm(src.read_text()) if src.exists() else None
    if text is None:
        print("note: no source.txt, quotes not checked")

    def quote(where, q):
        if text is not None and (not norm(q) or norm(q) not in text):
            errs.append(f"{where}: quote is not in the book: {q!r}")

    points = {}
    for s in details["sections"]:
        if not s.get("points"):
            errs.append(f"{s['id']}: section has no points")
        for p in s.get("points", []):
            if p["id"] in points:
                errs.append(f"{p['id']}: used twice")
            points[p["id"]] = p
            if p.get("kind") not in KINDS:
                errs.append(f"{p['id']}: unknown kind {p.get('kind')!r}")
            if p.get("weight") not in WEIGHTS:
                errs.append(f"{p['id']}: unknown weight {p.get('weight')!r}")
            quote(p["id"], p.get("quote", ""))
    total = collections.Counter(p.get("weight") for p in points.values())
    print(f"details: {len(details['sections'])} sections, " + ", ".join(f"{total[w]} {w}" for w in WEIGHTS))

    if (d / "lessons.json").exists():
        book, covered = json.loads((d / "lessons.json").read_text()), set()
        for l in book["lessons"]:
            for b in [*l["body"], l.get("story"), l.get("quote")]:
                if b:
                    if not b.get("covers"):
                        errs.append(f"{l['id']}: text with no covers: {b['text'][:50]!r}")
                    covered |= set(b.get("covers", []))
            if l.get("quote"):
                quote(l["id"], l["quote"]["text"])
            z = l["quiz"]
            if len(set(z["options"])) < 3 or not 0 <= z["answer"] < len(z["options"]):
                errs.append(f"{l['id']}: quiz needs 3 different options and a valid answer")
        left = {x["id"]: x.get("why") for x in book.get("left_out", [])}
        longest = sum(max(z["options"], key=len) == z["options"][z["answer"]] for z in (l["quiz"] for l in book["lessons"]) if 0 <= z["answer"] < len(z["options"]))
        if len(book["lessons"]) > 5 and longest > .5 * len(book["lessons"]):
            errs.append(f"quizzes: the right answer is the longest option in {longest} of {len(book['lessons'])}, so it can be guessed")
        for i in sorted((covered | set(left)) - set(points)):
            errs.append(f"{i}: not a point in details.json")
        for i, p in points.items():
            if i not in covered and (p["weight"] != "color" or not left.get(i)):
                errs.append(f"{i} ({p['weight']}): missing from the lessons: {p['point']}")
        got = collections.Counter(points[i]["weight"] for i in covered if i in points)
        print(f"lessons: {len(book['lessons'])}, covering " + ", ".join(f"{got[w]}/{total[w]} {w}" for w in WEIGHTS))
    print("\n".join("ERROR " + e for e in errs) or "OK")
    return not errs


if __name__ == "__main__":
    sys.exit(0 if all([check(f) for f in sys.argv[1:]]) and len(sys.argv) > 1 else 1)
