---
layout: post
title: "Better RAG With Hybrid Search and Reranking"
description: "Improve RAG retrieval by combining BM25 keyword search with vector embeddings, merging with reciprocal rank fusion, and adding a reranker."
date: 2026-12-28 09:00:00 +0530
categories: RAG LLM
art: lens
---

When a RAG system gives a wrong answer, the LLM often gets the blame. But if the right passage was never retrieved, no model could have answered correctly. Check retrieval first.

## Do you need RAG at all?

If all your documents fit comfortably in the prompt, try that first. Anthropic's [contextual retrieval article](https://www.anthropic.com/engineering/contextual-retrieval) suggests this for knowledge bases under about 200,000 tokens. It's simpler, and [prompt caching]({% post_url 2026-12-28-prompt-caching-cut-llm-costs %}) lowers the cost.

RAG makes sense when the data is larger, changes often or has different access rules for different users.

## Why vector search alone misses things

**Vector search** finds text with a similar meaning. It can connect "cancel my plan" with "end a subscription". But it can miss exact strings, such as an error code or a product number.

**Keyword search**, usually BM25, is good at exact terms but doesn't understand synonyms.

They fail in different ways, so using both, called **hybrid search**, covers more questions.

## Merge the results

The two methods produce scores on different scales, so you can't just add them. Reciprocal rank fusion (RRF) uses only the position in each list:

```python
def rrf(rankings: list[list[str]], k: int = 60) -> list[str]:
    """Merge ranked lists of document IDs. Best match first."""
    scores: dict[str, float] = {}
    for ranking in rankings:
        for rank, doc_id in enumerate(ranking, start=1):
            scores[doc_id] = scores.get(doc_id, 0) + 1 / (k + rank)
    return sorted(scores, key=scores.get, reverse=True)


keyword = ["error-e42", "billing", "login"]
vector = ["login", "error-e42", "password-reset"]

print(rrf([keyword, vector]))
# ['error-e42', 'login', 'billing', 'password-reset']
```

Documents that rank well in both lists rise to the top. The value 60 is a common default for `k`.

## Add a reranker

A reranker reads the question and each passage together, then scores how well they match. It's slower than search, so run it on a short list: retrieve around 100 passages, rerank them and keep the best few.

## Give each chunk its context

A chunk that says "Revenue grew by 3%" is hard to find if it doesn't say which company or quarter. Add a short line of context before you index it, such as the document title, the section and the date.

In Anthropic's tests, adding context to both embeddings and BM25 cut failed retrievals by 49%, and by 67% with a reranker. Those results come from their datasets, so measure on yours.

## Measure retrieval separately

Collect real questions and note which document answers each one. Then check how often it appears in the top results:

```python
def recall_at_k(results: dict[str, list[str]], expected: dict[str, str], k: int) -> float:
    """Share of questions whose expected document is in the top k results."""
    hits = sum(expected[q] in results[q][:k] for q in expected)
    return hits / len(expected)
```

Even 30 questions will show you whether a change helped. If recall is high and answers are still wrong, look at the prompt or the model instead.

## The order I'd suggest

1. Build a small question set and measure recall.
2. Add keyword search and merge with RRF.
3. Add context to each chunk.
4. Add a reranker.

Measure after each step, and stop when the results are good enough. For the answers themselves, see [how to write evals for AI agents]({% post_url 2026-12-28-how-to-write-evals-for-ai-agents %}).
