---
layout: post
title: "How to Write Evals for AI Agents"
description: "Learn how to write evals for AI agents: choose tasks from real failures, grade outcomes, run several trials and measure reliability with pass^k."
date: 2026-12-28 12:00:00 +0530
categories: Evals Agents
art: check
---

You changed a prompt and the agent looks better. Is it? Without evals, you are guessing from the last two runs you watched.

An eval is a test for an AI system: give it an input, then check the result. Agents need a slightly different approach from normal tests, because the same input can produce a different run every time.

## Four words to know

- **Task:** one test, with an input and a clear definition of success.
- **Trial:** one attempt at a task.
- **Grader:** the code, model or person that scores a trial.
- **Outcome:** the final state after the run. Not "the agent said the flight is booked", but whether a booking exists.

## Start with real failures

You don't need hundreds of tasks. Anthropic's [guide to agent evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents) says 20 to 50 simple tasks drawn from real failures is a great start. Look at bug reports, support tickets and the things you already check by hand.

A good task is one where two experts would agree on pass or fail.

## A small eval runner

```python
from collections.abc import Callable
from dataclasses import dataclass


@dataclass
class Task:
    name: str
    prompt: str
    setup: Callable[[], dict]        # builds a fresh environment
    passed: Callable[[dict], bool]   # checks the final state


def run_evals(agent, tasks: list[Task], trials: int = 5) -> dict[str, float]:
    scores = {}
    for task in tasks:
        wins = 0
        for _ in range(trials):
            env = task.setup()       # never share state between trials
            agent(task.prompt, env)
            wins += task.passed(env)
        scores[task.name] = wins / trials
    return scores
```

And one task:

```python
refund = Task(
    name="refund-one-order",
    prompt="Refund order 17. Do not touch other orders.",
    setup=lambda: {"orders": {17: "paid", 18: "paid"}},
    passed=lambda env: env["orders"] == {17: "refunded", 18: "paid"},
)
```

The grader checks the orders, not the agent's message. It also catches an agent that refunds too much.

## Measure reliability, not just success

Suppose an agent passes a task 75% of the time. The chance that it passes three times in a row is 0.75³, or about 42%. This is called **pass^k**: the probability that all k trials succeed.

- Use **pass@k** (at least one success in k tries) when a person picks the best result.
- Use **pass^k** when users expect it to work every time.

## Choose the simplest grader

1. **Code** for anything you can check exactly: database state, tests, valid JSON.
2. **An LLM judge** for tone or completeness. Give it a clear rubric and compare its scores with human ones.
3. **People** for the cases that are hard to define, and for checking the other two.

## Common mistakes

- **Grading the path.** Agents find valid routes you didn't expect. Grade the result where you can.
- **Only testing what should happen.** Also test when the agent should refuse, ask or do nothing.
- **Not reading transcripts.** A 0% score often means a broken task or grader, not a bad agent.

Once a task passes reliably, keep it as a regression test. Run the set whenever you change the model, the prompt, a tool or your [context strategy]({% post_url 2026-12-28-context-engineering-for-ai-agents %}).
