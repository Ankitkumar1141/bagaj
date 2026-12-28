# README: text for the new promise

Not online. Card t_24d42e73 copies this into `README.md` when the page ships. The markers follow the table in [script.md](script.md#sentences-that-wait-for-a-feature): a marked passage whose feature is not live stays out. Remove every marker when copying.

Unchanged: badges, link row, install URL, `demo.gif` under « Features », self-host, licence. The connect and settings images stay with their sections. The objective also stays as it is until Zacaria validates a new wording.

## Header

Image alt: `Bagaj: the same task without and with a skill, and the user's choice` **[NEEDS PROOF]**

**Skills that work, with the proof.** **[NEEDS PROOF]**

A skill is a page of instructions your AI reads before a task: how you write a meeting report, sort a support ticket or answer a client. Bagaj keeps your skills and hands them to Claude, ChatGPT or Gemini through a remote MCP connector.

To know whether a skill helps, your AI does the same task without it, then with it, and you choose. **[NEEDS PROOF]**

## Install (replaces the paragraph under the URL)

Sign in when your AI asks, then send « Ask me how I do a task I often give you, then save it as a skill in Bagaj ». [bagaj.io/connect](https://bagaj.io/connect) walks you through Claude, Claude Code, Codex, ChatGPT, Gemini CLI and GitHub Copilot, and gives a prompt a coding agent can run to add Bagaj by itself. The old address `https://backpack.chtatar-zacaria.workers.dev/mcp` keeps working.

## Features

### Check that a skill helps **[NEEDS PROOF]**

Your AI does a real task without the skill, then with it. You choose between A and B before you know which is which. The skill's page keeps your choice with the version, the AI and the date, and shows how many checks you did. A skill that makes no difference, or makes things worse, is shown that way. Bagaj keeps your choice, never the two results.

Image: the checks on a skill's page.

### Your AI writes the skill, Bagaj keeps it

Explain how you do a task, or send a few examples. Your AI writes the skill in plain Markdown and saves it to Bagaj, where every AI you connect can read it. Your writing voice can be one of them: send three texts you wrote and say « learn my voice ».

Image: the skills page, with skills for several kinds of task.

### Every change is a version you can read

Correct your AI once (« sign my client emails Maya · Atelier Terre ») and it updates the skill. Each save becomes a version with its note and a line-by-line diff of what changed.

A correction can also become a test: the situation and the result you expect. Your AI replays the tests on a later version, and the skill's page shows which ones pass. **[NEEDS TESTS]**

### Skills that stay short

Once a month, or after ten corrections, your AI offers to clean up: rules that repeat, contradict each other or no longer apply. Only what you accept is saved.

A skill supplied with Bagaj does the same work at each correction, and asks before it removes or merges anything. **[NEEDS TESTS]**

### Bring your skills in, take them out **[NEEDS IMPORT]**

Import skills from a ZIP, a folder or a public GitHub repository, with a preview before anything is saved. Export all of them as a ZIP of `<name>/SKILL.md`, which Claude Code and Codex read as is. Bagaj stores the text of each skill; scripts and templates next to it are listed as not imported.

### Share a skill with a link **[NEEDS SHARE]**

Pick the skills and send the link. The other person reads them and adds their own copy. You can revoke the link; copies already added stay with their owner. State, history, tests and image are never included.

### Use a skill only where it applies **[NEEDS CONTEXT]**

Tie a skill to one AI or one project, and it is not offered elsewhere. Without a context, it stays available everywhere.

### One URL for every AI

Copy the connector URL, or paste the setup prompt into a coding agent. Skills follow the open Agent Skills format, so they are never locked to one AI.

Claude loads them by itself, through the MCP Skills extension. **[NEEDS NATIVE]**

### You decide what your AI may save

Let your AI save feedback and show you the change, or ask you first. Short verbatim excerpts from your texts stay off until you allow them, and any connected app can be disconnected. Skills are stored encrypted at rest and sent only to the AI you connect. Bagaj runs no model and trains nothing on them.

Line under the images: keep the current one, and name the AI that ran the check shown. **[NEEDS PROOF]**
