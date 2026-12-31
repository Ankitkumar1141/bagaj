<div align="center">

<img src="docs/img/hero.png" alt="Bagaj: the same task without and with a skill, and the user's choice" width="100%">

# Bagaj

**Skills that work, with the proof.**

A skill is a page of instructions your AI reads before a task: how you write a meeting report, sort a support ticket or answer a client. Bagaj keeps your skills and hands them to Claude, ChatGPT or Gemini through a remote MCP connector.

To know whether a skill helps, your AI does the same task without it, then with it, and you choose.

[![Site](https://img.shields.io/badge/site-bagaj.io-8fc39d?labelColor=0b0d0b)](https://bagaj.io)
[![Remote MCP](https://img.shields.io/badge/remote_MCP-bagaj.io%2Fmcp-8fc39d?labelColor=0b0d0b)](https://bagaj.io/connect)
[![Self-host with Docker](https://img.shields.io/badge/self--host-Docker-ff6b35?labelColor=0b0d0b)](docs/self-host.md)
[![License: AGPL-3.0-only](https://img.shields.io/badge/license-AGPL--3.0--only-f1ecdf?labelColor=0b0d0b)](LICENSE)

[Install](#install) · [Features](#features) · [Self-host](docs/self-host.md) · [Architecture and API](docs/ARCHITECTURE.md) · [Product decisions](IDEA.md)

</div>

## Install

Add this connector URL to your AI:

```
https://bagaj.io/mcp
```

Authentication is OAuth 2.1 (authorization code with PKCE, public client, no client secret): your AI opens bagaj.io, you sign in with your email and password (Google when it is offered), approve the connection, and the AI then sends a Bearer token to `/mcp`. You can revoke a connection from Settings.

Sign in when your AI asks, then send « Ask me how I do a task I often give you, then save it as a skill in Bagaj ». [bagaj.io/connect](https://bagaj.io/connect) walks you through Claude, Claude Code, Codex, ChatGPT, Gemini CLI and GitHub Copilot, and gives a prompt a coding agent can run to add Bagaj by itself. The old address `https://backpack.chtatar-zacaria.workers.dev/mcp` keeps working.

## Features

<img src="docs/img/demo.gif" alt="Copying the connector URL, opening a skill and reading the checks done on it" width="100%">

### Check that a skill helps

Your AI does a real task without the skill, then with it. You choose between A and B before you know which is which. The skill's page keeps your choice with the version, the AI and the date, and shows how many checks you did. A skill that makes no difference, or makes things worse, is shown that way. Bagaj keeps your choice, never the two results.

<img src="docs/img/feature-checks.png" alt="Checks tab of the order-problem skill: Helps on 3 checks, two preferred with the skill and one no difference" width="100%">

### Your AI writes the skill, Bagaj keeps it

Explain how you do a task, or send a few examples. Your AI writes the skill in plain Markdown and saves it to Bagaj, where every AI you connect can read it. Your writing voice can be one of them: send three texts you wrote and say « learn my voice ».

<img src="docs/img/feature-skills.png" alt="Skills page listing my-voice, photo-caption, order-problem and workshop-brief" width="100%">

### Every change is a version you can read

Correct your AI once (« sign my client emails Maya · Atelier Terre ») and it updates the skill. Each save becomes a version with its note and a line-by-line diff of what changed. A correction can also become a test: the situation and the result you expect. Your AI replays the tests on a later version, and the skill's page shows which ones pass.

<img src="docs/img/feature-history.png" alt="History tab showing version 2 of my-voice-client-email with the new sign-off as a diff" width="100%">

### Skills that stay short

Once a month, or after ten corrections, your AI offers to clean up: rules that repeat, contradict each other or no longer apply. Only what you accept is saved. A skill supplied with Bagaj does the same work at each correction, and asks before it removes or merges anything.

### Bring your skills in, take them out

Import skills from a ZIP, a folder or a public GitHub repository, with a preview before anything is saved. Export all of them as a ZIP with one folder per skill, which Claude Code and Codex read as is. A skill keeps its whole folder: scripts, templates and images come in, get a version with the text and go out unchanged. Bagaj never runs a script; your AI does, if its app allows it.

When Claude Code or Codex changes a script, a template or an image, say yes and it saves the whole folder as one new version. Nothing is overwritten if the skill changed in Bagaj in the meantime. If you edit a file yourself, ask your AI to save it or import the folder again.

### Share a skill with a link

Pick the skills and send the link. The other person reads them, scripts included, and adds their own copy. You can revoke the link; copies already added stay with their owner. State, history, tests and image are never included.

### Use a skill only where it applies

Tie a skill to one AI or one project, and it is not offered elsewhere. Without a context, it stays available everywhere. Bagaj cannot see which project you are in: your AI tells it. You can still ask for any of your skills by name.

### One URL for every AI

Copy the connector URL, or paste the setup prompt into a coding agent. Skills follow the open Agent Skills format, so they are never locked to one AI. Claude loads them by itself, through the MCP Skills extension.

<img src="docs/img/feature-connect.png" alt="Connect page with the connector URL https://bagaj.io/mcp and the setup prompt" width="100%">

### You decide what your AI may save

Let your AI save feedback and show you the change, or ask you first. Short verbatim excerpts from your texts stay off until you allow them, and any connected app can be disconnected. Skills are stored encrypted at rest and sent only to the AI you connect. Bagaj runs no model and trains nothing on them.

<img src="docs/img/feature-settings.png" alt="Settings page with plan usage, update mode, verbatim excerpts switch and connected apps" width="100%">

<sub>All visuals use a fictional account (Maya, a ceramics studio) on a local demo server, not real user data. The checks were run by real Claude Code and Codex sessions through the MCP connector, and the change in the history was saved by a real Claude Code session.</sub>

## Objective

By 31 January 2027, 10 people each have a skill whose usefulness they have verified on a real task.

## Self-host and develop

On any machine with Docker:

```sh
git clone https://github.com/Zacaria/bagaj.git && cd bagaj
echo "APP_ORIGIN=http://localhost:8787" > .env
docker compose up -d
```

Your copy has one owner, no plan and no limit, and sends nothing to bagaj.io. [docs/self-host.md](docs/self-host.md) covers the HTTPS address that Claude and ChatGPT on the web need, backups and updates, installing on Cloudflare instead, optional Google sign-in, local development and CI deploys.

## Contributors

<a href="https://github.com/Zacaria/bagaj/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=Zacaria/bagaj" alt="Contributors to bagaj">
</a>

## Licence

Copyright (C) 2026 HAVESOMECODE.

Bagaj is free software under the [GNU Affero General Public License v3.0](LICENSE) (AGPL-3.0-only). If you run a modified version for other people over a network, you must offer them its source code.

A commercial licence without the AGPL obligations is available for companies: write to z@havesomecode.io.

Contributions are welcome under the contributor agreement in [`CONTRIBUTING.md`](CONTRIBUTING.md).
