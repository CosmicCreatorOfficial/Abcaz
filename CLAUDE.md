# Project rules

- **Quality gate.** Before giving the user any finished output that is not plain chat text or a text prompt (video, image, page, app, lesson, document, slides, sheet, audio), run the `quality-checker` agent on it. Tell it what was asked for and where the files are, not how good you think they are. Fix every blocker and check again, at most two rounds. If something is still open, tell the user plainly.
- **Books.** `master-book-reader` first, then `master-book-summarizer`, then `python3 books/check.py books/<slug>`, then the quality gate. See `books/README.md`.
- **Video scripts.** `master-content-gen` writes the script first, and the user says yes to it before anything is animated.
- **Videos.** Use the `make-video` skill. Blocky 3D goes through `video/blocky/`.
- Agents do heavy reading and reply in a few lines, to save tokens.
