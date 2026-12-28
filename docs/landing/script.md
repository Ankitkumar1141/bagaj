# Bagaj landing page: script

Source for the builder. Language: English only (the live site has no other language). Page lives at `https://bagaj.io/` for every visitor. Signed-in users see the same page with one « Open my skills » action (to `/skills`) wherever it offers sign-in or sign-up; only a return with `?next=` skips it. MCP URL everywhere: `https://bagaj.io/mcp`.

**Status:** online since 28 December 2026. This text carries the promise of `IDEA.md`, decision 32: skills that work, with the proof.

Copy rules applied: no catalogue counts, no testimonials or metrics, no reassurance qualifiers, no "example" labels. Strings in `code` are exact. Lines marked **[BUILDER TEST]** must be run by the builder against the live Worker before shipping; if one fails, fix the text and tell copywriter.

## Sentences that wait for a feature

A marker such as **[NEEDS TESTS]** ends every line whose feature was not live on 28 December 2026. The marker never goes on screen, and the line is not on the page. Publish it with its feature, then remove the marker here. The README and plugin lines that wait are in [section 7](#7-readme-and-plugin-lines-that-wait).

| Marker | Card | What it delivers |
|---|---|---|
| NEEDS TESTS | t_fb61d7a9 | A correction saved as a test |
| NEEDS SHARE | t_470e8cd5 | Sharing by link |
| NEEDS CONTEXT | t_d34110c1 | A skill active only for one AI or one project |

**What the page may say about a skill.** « Works » is the promise, and the check is what stands behind it. Never write that a skill is proven, guaranteed, certified or tested by Bagaj. Say what happened: the user compared two results and chose.

---

## 0. Page title and description

- `<title>` and `og:title`: `Bagaj · Skills that work, with the proof.`
- `description` and `og:description`: `A skill tells your AI how you want a task done. Compare the result with and without it, then keep the skills that help.`

Nav: `Bagaj .` · How it works · Install · Pricing · Sign in · **Create account** (button)

Footer: Privacy · Terms · Support (already live).

---

## 1. Hero

**Title:** Skills that work, with the proof.
Emphasis (`<em>`) on « with the proof ».

**Sub (two sentences):**
A skill tells your AI how you want a task done. Bagaj has your AI do the task without it, then with it, and you pick the better result.

**Compatibility line:** Works with Claude, ChatGPT, Codex and Gemini.

**Primary button:** Create your account → `/` sign-up form
**Secondary link:** Install in your AI ↓ (anchor `#install`)

**Visual:** one real check on a fictional account (a customer message sorted for a ceramics studio, `web/src/landing/check.ts`): result A, result B, the user's choice, then what the skill's page shows. The texts are the transcript of a real run, never written for the page.
Labels: `one customer message` · `Result A` · `Result B` · `You picked A` · `A used the skill` · `order-problem` · `v1` · `Helps · 1 check`.

**Sharing image (`public/og.png`) and `docs/img/hero.png`:** eyebrow `AGENT SKILLS · REMOTE MCP`, then the title and the sub above.

---

## 2. How it works

Section title: How it works

Three screens, one visual each. Connecting is covered by Install.

### 2.1 Show your AI how you do it
Explain a task once, or send a few examples. Your AI writes the skill and saves it in Bagaj.
*Visual:* the current real run (three texts, then `my-voice` v1). The voice stays here, as one example.

### 2.2 Check that it helps
Your AI does a real task without the skill, then with it. You choose between A and B before you know which is which.
*Visual:* the exchange of the hero check, from the request to the choice.

### 2.3 Correct it once, it stays in the skill
When you correct a result, your AI updates the skill and shows you the diff. Every version is kept, so you can go back.
Extra sentence: The correction can also become a test that your AI replays on the next version. **[NEEDS TESTS]**
*Visual:* the current real diff block and the History tab.

---

## 2b. The proof

Placed between How it works and Install. Kickers: 01 How it works, 02 Proof, 03 Install, 04 Yours, 05 Pricing.

Section title: If a skill doesn't help, you'll see it.

One sentence: Each skill's page shows what you chose, on which version and with which AI.

**Visual:** a real skill page with its checks. The four states, in the words of the app: `Helps` · `No difference` · `Worse` · `Not checked`.

Three short lines under the visual:
- One check covers one task, so the page shows how many you did.
- Change the skill and it goes back to « Not checked ». Older results stay visible.
- Your AI does both versions, on your own plan. Bagaj keeps your choice, never the two results.

---

## 3. Install

Section title: Install in your AI
Intro line: Pick your tool, copy, paste.

**Behaviour for the builder (Zacaria's request):** a row of tool buttons, each with its logo and name (Claude, Claude Code, Codex, ChatGPT, Gemini CLI, GitHub Copilot). The selected tool shows its sentence and one **Copy** button. Copy puts the code block below on the clipboard; the button reads `Copy`, then `Copied` for two seconds. Steps that happen in a screen (Claude app, ChatGPT) are copyable text too, so every tool has the same gesture.

### First message to send

After the install block, one shared line under all of them:
Then send your AI: `Ask me how I do a task I often give you, then save it as a skill in Bagaj.` and answer its questions. **[Copy]**

Second line, for the voice: To make it write like you, send `Here are 3 texts I wrote. Build my voice skill in Bagaj.` and paste your texts. **[Copy]**

Third line: Once the skill is saved, open a new conversation and send `Check one of my Bagaj skills with me. Ask me for a real task, do it without the skill, then with it, and let me choose.` **[Copy]**
The new conversation matters: a skill already loaded would spoil the « without » result.

_Builder result, 28 Dec 2026: the three messages ran to the end in Claude Code (`claude -p`, Sonnet 5.6) on a local copy of the live code: a skill saved after one round of questions, a voice skill saved from three texts, a check recorded after the choice. Not run in the Claude app, ChatGPT, Gemini or Copilot._

**Setup prompt (`setupPrompt` in `install.ts`):** Bagaj is presented as the server « that keeps my skills: how I want each task done ». Last line: `Once Bagaj is connected, ask me how I do a task I often give you and save it as a skill in Bagaj.`

**ChatGPT plans:** recording a check writes to Bagaj, so the sentence of 3.4 names checks next to skills. It is the same text in `install.ts`; `tests/landing.test.ts` compares them.

### 3.1 Claude (app, web, desktop, mobile)

**Sentence:** Add Bagaj as a custom connector, then sign in.

**Copy block:**
```
Name: Bagaj
URL: https://bagaj.io/mcp
```
**Steps under the button:**
1. claude.ai → Customize → Connectors → + Add → Add custom connector.
2. Paste the name and URL, click Continue, then Add.
3. Click Connect, sign in to Bagaj and approve.
4. In a new chat, open + → Connectors and check Bagaj is on.

**[BUILDER TEST]** Menu names and order on claude.ai today. Note on plans if custom connectors are not on every plan (see Platform facts: custom connectors are available, plan limits unchecked). If a plan limit exists, add one line: `Custom connectors need <plan>.` with the real plan.

_Builder result, 2 Dec 2026: claude.ai shows automated browsers a human check, so the steps follow the Claude help page "Get started with custom connectors using remote MCP" (updated 1 Dec 2026): Customize → Connectors → + Add → Add custom connector, Continue, Add; per chat via + → Connectors. Every plan has custom connectors (Free: one), so no plan line._

### 3.2 Claude Code

**Sentence:** One command adds Bagaj. Then sign in from `/mcp`.

**Copy block:**
```
claude mcp add --transport http bagaj https://bagaj.io/mcp
```
**Under the button:** Open Claude Code, run `/mcp`, choose bagaj and sign in.

**[BUILDER TEST]** command exits 0; `claude mcp list` shows bagaj; `/mcp` → authenticate completes against the Worker's OAuth (dynamic client registration).

### 3.3 Codex

**Sentence:** One command adds Bagaj and opens the sign-in.

**Copy block:**
```
codex mcp add bagaj --url https://bagaj.io/mcp
```
**[BUILDER TEST]** both commands with the current Codex CLI. If the CLI needs the experimental remote-MCP flag or a `~/.codex/config.toml` entry instead, replace the block with the real one:
```
[mcp_servers.bagaj]
url = "https://bagaj.io/mcp"
```
Say which of the two worked in the card completion.

_Builder result, 2 Dec 2026 (codex-cli 0.167.0): `codex mcp add` starts the OAuth sign-in by itself, so the second line was dropped; it would ask to sign in twice._

### 3.4 ChatGPT

**Sentence:** Add Bagaj as a plugin in ChatGPT on the web. Business, Enterprise and Edu workspaces can save skills and checks; other plans can read your skills.

**Copy block:**
```
Name: Bagaj
MCP server URL: https://bagaj.io/mcp
Authentication: OAuth
```
**Steps under the button:**
1. chatgpt.com → Plugins → + → Add custom MCP server.
2. Paste the name and URL, choose OAuth, tick I understand and want to continue.
3. Click Create as a plugin, sign in to Bagaj and approve.
4. Where your plan cannot write, edit your skills on bagaj.io. ChatGPT reads the updated version next time.

**Swap when approved:** once the Bagaj plugin is approved in the ChatGPT directory, replace steps 1 to 3 with `Open the ChatGPT directory, search "Bagaj", click Connect.` and drop the developer-mode lines. Do not publish that wording before approval.

**[BUILDER TEST]** Menu names in ChatGPT today, since they move often. The plan sentence comes from `IDEA.md` platform facts (checked 2 December 2026): Plus is unclear, so it is deliberately not named. Do not add Plus to either group.

_Builder result, 2 Dec 2026: chatgpt.com shows automated browsers a human check. OpenAI's help page "Connecting custom MCP servers in ChatGPT" now adds servers from Plugins → + → Add custom MCP server, with no Developer mode step; steps 1–3 follow it. Not clicked through in a real account._

### 3.5 Gemini CLI

**Sentence:** One command adds Bagaj to Gemini CLI.

**Copy block:**
```
gemini mcp add --scope user --transport http bagaj https://bagaj.io/mcp
```
**Under the button:** Start `gemini`, run `/mcp auth bagaj` and sign in.

**[BUILDER TEST]** command exits 0; `gemini mcp list` shows bagaj; `/mcp auth bagaj` completes the OAuth flow. The Gemini app is not listed on purpose: custom MCP there is limited to US personal accounts in English.

_Builder result, 2 Dec 2026 (Gemini CLI 0.72.0): without `--scope user` the command fails in the home folder and in any folder not yet trusted ("Cannot modify settings in an untrusted workspace"); with it, the server lands in `~/.gemini/settings.json` and works from every folder. `/mcp auth bagaj` not run: it needs a Gemini sign-in this VM does not have._

### 3.6 GitHub Copilot

**Sentence:** One command adds Bagaj to Copilot CLI.

**Copy block:**
```
copilot mcp add --transport http bagaj https://bagaj.io/mcp
```
**Under the button:** Start `copilot`, run `/mcp auth bagaj` and sign in.

**[BUILDER TEST]** command exits 0; `copilot mcp list` shows bagaj; `/mcp auth bagaj` completes the OAuth flow; Copilot lists the Bagaj tools.

_Builder result, 2 Dec 2026 (Copilot CLI 1.0.119): the command writes `~/.copilot/mcp-config.json`; `/mcp auth bagaj` printed the Bagaj consent URL (« GitHub Copilot CLI wants to read and update your Bagaj skills »), approval returned « Successfully authenticated with bagaj », and a later `copilot -p` listed `get_settings`, `get_skill`, `list_skills`, `save_skill` and read the account's skills. VS Code (`code --add-mcp`) is not listed: it could not be run with a Copilot sign-in on this VM._

---

## 4. What stays yours

Section title: Your skills stay readable

One sentence: Each skill is a plain `SKILL.md` file in the open Agent Skills format. Read it, edit it or delete it on bagaj.io.

Second line (settings, real options): Choose whether your AI saves changes right away or asks first. Choose whether it may quote short passages from your texts.

Third line: Take them all out as a ZIP whenever you want.

Fourth line: Already have skills? Bring them in from a ZIP, a folder or a public GitHub repository.

**Visual:** the `/settings` page, two toggles.

Footer link row: Privacy · Terms · Support.

### Optional lines

Add one only where the layout has room. Each is complete on its own.

- Claude loads the right skill by itself. (Live, not used on the page: no room.)
- Send a skill with a link. The other person reads it and adds their own copy. **[NEEDS SHARE]**
- Keep a skill for one AI or one project. It stays out of the way everywhere else. **[NEEDS CONTEXT]**

---

## 4b. Pricing

Section title: Free for you. Let's talk for your business.

**Personal**: Free
Your own skills, in every AI you connect.
25 skills · 150,000 characters
Button: Create your account

**Plus**: €4 /month
100 skills · 1,000,000 characters
Button: Coming soon (the code switches it to Upgrade)

**Business**: Let's talk
Bagaj for your team or your clients. We set it up with you.
Button: Talk to us → `mailto:z@havesomecode.io?subject=Bagaj%20for%20business`

Line under the cards: Free and unlimited on your own server. → `docs/self-host.md` on GitHub.

Note: Only the current version of each skill counts. Version history is free. Link: Terms → `/terms`.

---

## 5. Closing band

**Kicker:** BAGAJ / YOUR SKILLS
**Title:** Keep the skills that help.
**Button:** Create your account
**Link:** Install in your AI

---

## 6. In the app

- Skills, empty state, title: `No skills yet.`
- Skills, empty state, text: `Connect Bagaj to your AI, then ask it to save how you do a task. Your writing voice is a good first one.`
- Connect page, eyebrow: `Take your skills with you`

---

## 7. README and plugin lines that wait

**README, under « Every change is a version you can read » [NEEDS TESTS]:** A correction can also become a test: the situation and the result you expect. Your AI replays the tests on a later version, and the skill's page shows which ones pass.

**README, under « Skills that stay short » [NEEDS TESTS]:** A skill supplied with Bagaj does the same work at each correction, and asks before it removes or merges anything.

**README, new section « Share a skill with a link » [NEEDS SHARE]:** Pick the skills and send the link. The other person reads them and adds their own copy. You can revoke the link; copies already added stay with their owner. State, history, tests and image are never included.

**README, new section « Use a skill only where it applies » [NEEDS CONTEXT]:** Tie a skill to one AI or one project, and it is not offered elsewhere. Without a context, it stays available everywhere.

**ChatGPT plugin, the check.** It works in Claude Code and Codex and has not been run in ChatGPT, so `plugin/plugin.json` does not mention it. Once a check has run to the end there, on a plan that can save:

- `shortDescription`: `Skills you can check yourself` · fr-FR `subtitle`: `Des skills que vous vérifiez`
- `longDescription`, before « Every change is a new version »: To know whether a skill helps, ChatGPT does a real task without it, then with it. You choose between A and B before you know which is which. Bagaj keeps your choice, the version of the skill, the AI and the date, never the two results. A skill that makes no difference is shown that way.
- fr-FR `description`, same place: Pour savoir si un skill est utile, ChatGPT fait une vraie tâche sans lui, puis avec lui. Vous choisissez entre A et B avant de savoir lequel est lequel. Bagaj garde votre choix, la version du skill, l'IA et la date, jamais les deux résultats. Un skill qui ne change rien est affiché comme tel.
- `capabilities`: add `Check a skill with and without it`
- `defaultPrompt`: `Check one of my Bagaj skills with me, on a real task.` replaces « What skills do I have in Bagaj? »
- `release_notes`: add `Check a skill on a real task, with and without it.`
- Review case, in place of « Read an earlier version » (the package needs exactly five): description `Check a skill on a real task`; prompt `Check my-voice with me. The task: a two-sentence email telling a client the delivery moves to Thursday.`; tools_triggered `skill_check`; expected_behavior `Writes the email without reading my-voice, then with it. Shows both as A and B without saying which used the skill, and waits for the user's choice. Records the choice.`

---

## Notes for the builder

- Keep each screen to its title, its sentence and one visual. No paragraphs added.
- All visuals are real captures of the app. If a capture is missing, ask copywriter for a text-only fallback; do not mock UI.
- Mobile 390 px: tool buttons wrap onto several lines, the code block wraps, the Copy button stays under the block full width.
- Desktop (1280) and mobile (390) screenshots of the live page go on the builder card.
