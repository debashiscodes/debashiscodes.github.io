---
layout: post
title: "Prompt Caching: Cut LLM Costs Without Changing the Model"
description: "How prompt caching lowers LLM inference cost and latency, how to order your prompt for cache hits, and the small mistakes that break the cache."
date: 2026-12-28 10:00:00 +0530
categories: LLM Inference
art: gauge
---

An agent sends the same system prompt, tools and history again on every turn. Prompt caching lets the provider reuse the work it already did on that repeated part, so it costs less and starts faster. The model and its answers stay the same.

The examples here use the Claude API. Other providers offer caching too, with different rules and prices.

## The one rule

**Caching matches from the start of the prompt.** If anything changes, everything after that point has to be processed again.

So order your prompt from most stable to least stable:

1. Tool definitions
2. System prompt
3. Shared documents or examples
4. Conversation history
5. The new message

## Turn it on

```python
import anthropic

client = anthropic.Anthropic()

LONG_GUIDE = open("support_guide.md").read()


def ask(question: str):
    return client.messages.create(
        model="claude-opus-5-6",
        max_tokens=16000,
        system=[
            {
                "type": "text",
                "text": LONG_GUIDE,
                "cache_control": {"type": "ephemeral"},
            }
        ],
        messages=[{"role": "user", "content": question}],
    )
```

The marker goes at the end of the part that is shared between requests. By default, an entry lasts five minutes, and each use restarts that timer. Very short prompts aren't cached, and the minimum length depends on the model.

## What it saves

With Claude Opus 5.6 in December 2026, one million input tokens cost $4.00. Writing to the five-minute cache costs $5.00, and reading from it costs $0.20.

Take a 20,000-token prefix used in 10 requests, close together:

| | Cost of the prefix |
|---|---|
| Without caching | $0.80 |
| With caching (1 write, 9 reads) | $0.136 |

That is about 83% less for that part of the bill. New input and output tokens still cost the normal price. Check the [current pricing](https://platform.claude.com/docs/en/about-claude/pricing) before you plan around these numbers.

## Mistakes that silently break the cache

- **A timestamp in the system prompt.** It changes every request, so nothing after it can match.
- **User names or IDs near the top.** Each user gets a separate cache.
- **Unstable JSON.** Use `json.dumps(data, sort_keys=True)` so that the same data gives the same text.
- **Changing the tool list mid-conversation.** Tools come first, so everything after them is lost.
- **Switching models.** Each model has its own cache.

None of these raises an error. Requests still succeed, and you just pay more.

## Check that it works

```python
def cache_report(usage) -> str:
    read = usage.cache_read_input_tokens or 0
    written = usage.cache_creation_input_tokens or 0
    total = read + written + usage.input_tokens
    return f"{read / total:.0%} of {total} input tokens came from cache"
```

Send the same prefix twice. If the second request reads nothing from the cache, compare the two prompts from the start and find the first difference.

Add this number to your dashboard, because a small code change can break caching without anyone noticing. Caching also works best with a clean prompt, so read [context engineering for AI agents]({% post_url 2026-12-28-context-engineering-for-ai-agents %}) next.
