# Writing a swipe

A swipe is one Markdown file in `_swipes/`. The file name becomes the address:
`_swipes/tokens-not-words.md` is published at `/swipes/tokens-not-words/`,
and its raw Markdown at `/swipes/tokens-not-words.md`.

```markdown
---
title: "You pay per token, not per word"        # the cover headline and page title
description: "One or two sentences for Google, link previews and llms.txt."
date: 2026-12-20
topic: LLM                                       # one topic; it becomes a homepage tab
cover: |                                         # terminal lines on the cover
  >>> len("hello world".split())
  2
  >>> len(enc.encode("hello world"))
  ?
---

## First card heading

Text, **bold**, `code`, lists and fenced code blocks all work.

---

## Second card

---

## The last card is the takeaway

It gets the white card and the "copy link" button.
```

Rules:

- Put a line of just `---`, with a blank line above and below, between cards.
  Without the blank line above, Markdown reads it as a heading underline.
- Start each card with a `##` heading. The cover is made from the front matter.
- Keep a card short enough to fit a 4:5 card on a phone: a heading, two short
  paragraphs, or a heading, a list and a small code block.
- On the cover, lines starting with `$ `, `>>> `, `irb> ` or `> ` are commands.
  Other lines are output. The last line gets the blinking cursor.
- To hide a swipe while you work on it, add `published: false` to its front matter.

The old long-form articles are kept in `_archive/`, which Jekyll does not build.
