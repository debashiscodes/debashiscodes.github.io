---
title: "Your agent read the file. It still forgot it."
description: "Long-context models use the start and end of a prompt best and miss facts in the middle. Where to put instructions, documents and the question."
date: 2026-12-27
topic: Agents
cover: |
  $ agent run --context=200k
  loaded 143 files, 182,406 tokens
  > where is the retry limit set?
  not found
---

## Not every token gets equal attention

Researchers hid one fact at different spots in a long prompt and asked models to find it. Accuracy was **highest at the start and the end**, and dropped for the middle.

```text
start ████▓░░░░░░░░░░░░▓████ end
```

The paper called it **lost in the middle**.

---

## A bigger window doesn't fix it

A 200k window means the model **accepts** 200k tokens. It doesn't mean it uses all of them equally well.

Dump a whole repo in and the line that matters can end up buried somewhere in the middle.

---

## Put what matters at the edges

1. **Instructions first.** Rules and the task go at the top.
2. **Question last.** Repeat the actual ask after the documents.
3. **Retrieve less.** Five relevant chunks beat fifty loose ones.

---

## Context is a budget, not a bucket

Send the model less, and put the important parts where it looks hardest.
