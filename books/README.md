# Books into short lessons

Turns a real nonfiction book into short lessons: one idea each, a story, a "reality check" where the book is dated or wrong, a task and a quiz question. First book: P. T. Barnum, *The Art of Money Getting* (`art-of-money-getting/index.html`).

## Make one

Say: "Turn this book into lessons" and attach the book (text, PDF or EPUB). The `book-to-lessons` skill turns it into text with `get_text.py`, then runs:

1. **master-book-reader** reads every line and lists each point in `details.json`, with a word-for-word quote as proof.
2. **master-book-summarizer** writes `lessons.json` from that list. Each paragraph names the points it teaches.
3. `python3 books/check.py books/<slug>` fails if an important point is missing or a quote is not in the book.
4. `python3 books/build.py books/<slug>` makes the web page. Colours are in `look.css`, the picture in `cover.svg`.
5. **quality-checker** judges the result against the book itself.

The script proves that nothing on the list was dropped. It cannot prove that the list is complete or that a sentence is clear, so step 5 is not optional.

## Which books

- **Free to publish or sell from:** books in the public domain, such as those on gutenberg.org.
- **Books still in copyright:** fine for your own study from a copy you own. Before you publish or sell lessons from one, get advice: ideas are free to explain in your own words, but long quotes or a text that replaces the book can break copyright. Put them in `books/private/<slug>/`, which git ignores.
