---
title: "You pay per token, not per word"
description: "What a token is, why it is not a word, and how to count tokens in Python before you send a prompt."
date: 2026-12-20
topic: LLM
cover: |
  >>> len("hello world".split())
  2
  >>> len(enc.encode("hello world"))
  ?
---

## A token is a chunk of text

Models don't read words. They read **tokens**: common words are often one, rarer ones get cut into pieces.

For English, a rough rule is **about 4 characters**, or three quarters of a word, per token.

---

## Count them before you send

```python
import tiktoken

enc = tiktoken.get_encoding("cl100k_base")
tokens = enc.encode("hello world")

len(tokens)  # 2
```

Each provider has its own tokenizer, so the same text can count differently elsewhere.

---

## Budget in tokens

- Price, rate limits and context size are all counted in tokens.
- Measure your real prompts, not their word count.
