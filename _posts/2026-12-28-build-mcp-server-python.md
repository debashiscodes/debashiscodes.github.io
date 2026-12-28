---
layout: post
title: "Build Your First MCP Server in Python"
description: "Build, test and connect a Model Context Protocol (MCP) server in Python with the official SDK v2. Includes tool design tips and a pytest example."
date: 2026-12-28 13:00:00 +0530
categories: MCP Agents
art: plug
---

The [Model Context Protocol](https://modelcontextprotocol.io) (MCP) is an open standard for connecting LLM applications to tools and data. You write one server, and any MCP client can use it, including Claude, Cursor and VS Code.

This guide uses version 2 of the official [Python SDK](https://github.com/modelcontextprotocol/python-sdk), which needs Python 3.11 or newer. Many older tutorials import `FastMCP` from the version 1 SDK, so their code won't match what you see here.

## Install

```bash
uv add "mcp[cli]"
```

## Write the server

This server lets an AI agent search a set of notes. Save it as `server.py`:

```python
from mcp.server import MCPServer
from mcp.server.mcpserver.exceptions import ToolError

mcp = MCPServer("Notes")

NOTES = {
    "deploy": "Run the tests, tag the release, then deploy from main.",
    "oncall": "Check the error dashboard first. Page the owner if it is a payment issue.",
}


@mcp.tool()
def search_notes(query: str) -> list[str]:
    """Search team notes by keyword. Returns the names of matching notes."""
    q = query.lower()
    return [name for name, text in NOTES.items() if q in name or q in text.lower()]


@mcp.tool()
def read_note(name: str) -> str:
    """Read one note in full. Use a name returned by search_notes."""
    if name not in NOTES:
        raise ToolError(f"No note named '{name}'. Available: {', '.join(NOTES)}")
    return NOTES[name]
```

The SDK builds the input schema from your type hints and uses the docstring as the description. The model reads both when it decides which tool to call, so write them with care.

## Test it without an LLM

You can connect a client to the server in memory. Save this as `test_server.py`:

```python
import pytest
from mcp import Client

from server import mcp


@pytest.fixture
def anyio_backend():
    return "asyncio"


@pytest.mark.anyio
async def test_search_finds_a_note():
    async with Client(mcp) as client:
        result = await client.call_tool("search_notes", {"query": "payment"})
        assert result.structured_content == {"result": ["oncall"]}


@pytest.mark.anyio
async def test_unknown_note_returns_a_helpful_error():
    async with Client(mcp) as client:
        result = await client.call_tool("read_note", {"name": "nope"})
        assert result.is_error
        assert "Available: deploy, oncall" in result.content[0].text
```

Run it with `uv run --with pytest pytest`. To try the tools by hand, open the MCP Inspector with `uv run mcp dev server.py`.

## Connect it to Claude Code

```bash
claude mcp add notes -- uv run --with "mcp[cli]" mcp run /full/path/to/server.py
```

Then ask: "What do our notes say about on-call?"

## Tips for tools that agents use well

- **Design for the task, not your API.** One `search_notes` tool is better than five thin wrappers around endpoints.
- **Make errors useful.** "No note named 'x'. Available: ..." lets the agent correct itself. "Error 404" doesn't.
- **Keep results small.** Return names first and full text on request. This protects the agent's [context window]({% post_url 2026-12-28-context-engineering-for-ai-agents %}).
- **Separate reading from writing.** It is easier to require approval for a tool that only writes.

## Before you share it

An MCP server gives a model real access to your systems. Use credentials with the least access possible, and treat text returned by tools as untrusted. The next step is learning how to [protect AI agents from prompt injection]({% post_url 2026-12-28-prompt-injection-guardrails-for-ai-agents %}).
