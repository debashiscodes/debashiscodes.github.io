---
layout: post
title: "Context Engineering for AI Agents: What to Put in the Window"
description: "A practical guide to context engineering for AI agents: just-in-time retrieval, trimming tool results, compaction, notes and sub-agents."
date: 2026-12-28 14:00:00 +0530
categories: Agents LLM
art: layers
---

An AI agent only knows what is in its context window. Every instruction, tool definition, file and old tool result competes for the model's attention, so choosing what goes in is a large part of agent quality.

Anthropic [defines context engineering](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents) as "the set of strategies for curating and maintaining the optimal set of tokens (information) during LLM inference". Prompt engineering asks how to word the instructions. Context engineering asks what the model should be looking at right now.

## Why a bigger window doesn't solve it

Models can now accept very long inputs, but accepting tokens and using them well are different things. As the window fills, a model's ability to recall details from it drops. This is called **context rot**. You also pay for those tokens again on every turn.

So the goal is the smallest set of useful tokens, not the largest set that fits.

## Five techniques that work

### 1. Load data just in time

Don't paste whole documents up front. Give the agent light references, such as file paths, IDs or links, and tools to open them when needed.

### 2. Trim tool results

Tool output is often the biggest part of an agent's context. Return the fields the agent needs, cap the size, and say clearly when something was cut:

```python
def trim(text: str, limit: int = 4000) -> str:
    if len(text) <= limit:
        return text
    cut = len(text) - limit
    return f"{text[:limit]}\n[{cut} characters cut. Narrow the query to see more.]"
```

The last line matters. Without it, the agent may treat partial data as complete.

### 3. Compact long sessions

When a conversation gets close to the limit, summarise it and continue from the summary. Keep decisions, open problems and file names. Drop raw tool output that has already been used.

### 4. Keep notes outside the window

Let the agent write progress to a file or a database, then read it back later. Notes survive compaction, and they are easy for a human to check.

### 5. Give big searches to sub-agents

A sub-agent can read fifty files in its own window and return a short summary. The main agent gets the answer without the clutter. This costs extra tokens overall, so use it when the reading is large and the answer is small.

## How to find your problem

Print the full context of a failed run and read it as if you were the model. Then ask:

- Is the needed fact actually there?
- Is it buried under old tool results?
- Do two instructions contradict each other?
- Do two tools look like they do the same job?

If a person couldn't finish the task from that text, the model probably can't either.

## Where to start

Log the token count for each part of your prompt: system prompt, tools, history and tool results. Fix the largest one first, and check the effect with [a small set of agent evals]({% post_url 2026-12-28-how-to-write-evals-for-ai-agents %}). Then put your stable content first, so you can also benefit from [prompt caching]({% post_url 2026-12-28-prompt-caching-cut-llm-costs %}).
