---
name: book-to-lessons
description: Turn a nonfiction book the user has (PDF, EPUB or text) into short lessons with quizzes, without losing any important point. Use for "summarize this book", "make lessons from this book", "do the same with this book".
---

# Book to lessons

1. **Get the real book.** The user attaches it, or it is free to use (gutenberg.org). Never use pirate copies, and never write from memory or other people's summaries: stop and ask for the file.
2. **Pick the folder.** Free to use: `books/<slug>/`. Still in copyright: `books/private/<slug>/`, which git ignores. Its page stays private.
3. `python3 books/get_text.py <file> <folder>` writes `source.txt`. If it reports a scan or too little text, tell the user.
4. **Say the cost first** when the book is over 30,000 words: the 13,500-word Barnum book took three agents about 450,000 tokens in all.
5. Run the agents one after another, each told only the folder: `master-book-reader`, then `master-book-summarizer`. For a long book, use one reader per part of the book, each writing its own `details-N.json` with the section ids it was given, then join them into `details.json`.
6. Copy `look.css` and `cover.svg` from another book and restyle them to fit this one. Then `python3 books/build.py <folder>`.
7. `quality-checker` once. Tell it to sample, not to reread the whole book, when tokens are tight. Fix, then re-check only what was fixed.
8. Give the user the page, the number of points covered, and what was left out.
