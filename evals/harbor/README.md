# Bagaj evals with Harbor

Real coding agents (Claude Code, Codex, Copilot CLI, Gemini CLI) connect to Bagaj's MCP server and do what a user asks; a verifier then reads what landed in D1 plus the MCP transcript. It is the loop for tuning what Bagaj tells agents: the server `instructions` (`worker/instructions.ts`) and the tool descriptions (`worker/mcp.ts`).

Harbor runs Claude Code with `claude -p`, where Claude does not load skills served through the MCP Skills extension: these evals measure the tools. Check native loading in an interactive session (`docs/ARCHITECTURE.md`, « Native skills »). The verifiers accept both routes.

Everything runs locally: each trial container serves the production Worker bundle with Miniflare on a throwaway D1, seeded with one QA user. Nothing touches bagaj.io or a real account.

## Run

```sh
./build-image.sh                                   # bagaj-eval:latest, from the current worker code
CLIENT="Claude Code" ./build-image.sh              # same, serving the texts Bagaj keeps for that client (claude, chatgpt, codex…)
sg docker -c "./run.sh claude-code base-cc"        # 12 tasks, results in jobs/base-cc/
N=3 ./run.sh claude-code check-cc skill-check-useful skill-check-useless skill-check-loaded   # one conversation per task: a job of their own
N=3 K=2 ./run.sh codex try-codex create-voice      # 3 in parallel, 2 attempts, one task
SKILL=$PWD/skills/bagaj ./run.sh copilot-cli s1    # also install a skill folder in the harness
python3 -I report.py jobs/base-cc jobs/try-codex   # Markdown table + every failure
python3 -I test_checks.py                          # each verifier passes a good run and fails each broken variant
```

Agents: `claude-code`, `codex`, `copilot-cli`, `gemini-cli`. Credentials come from the host logins (`~/.claude`, `~/.codex`, `gh auth token`, the Gemini API key the `gemini` CLI saved in the desktop keyring) as environment variables at run time; no file here holds one. Gemini runs on an AI Studio API key: Google no longer accepts « Sign in with Google » from Gemini CLI for individual accounts. The free tier allows 20 requests a day on gemini-3.8-flash, about four tasks. Codex runs with `features.apps=false`: otherwise a ChatGPT login loads the account's real connectors, its real Bagaj included.

`report.py` re-grades every saved run with the current verifiers, so a checker fix never needs paid reruns.

### Before deploying MCP guidance changes

Before deploying a change to `worker/mcp.ts` or `worker/instructions.ts`, run `python3 -I test_checks.py`, build the current image and run the Harbor suite with the relevant agents, including `agent-by-name`, `correction-test`, `ten-corrections` and the three `skill-check-*` tasks; inspect `report.py` failures and compare against a baseline. Agent runs use model-provider credentials and may use paid/subscription quota; obtain the appropriate budget first. These checks are a release gate, not evidence that a deployment already happened.

After the deployment, check the Claude desktop app too, because the CLIs missed a failure seen there (Pass 6):

1. In the app's connector settings, open the Bagaj menu and click « Refresh tools list ».
2. In a new conversation, call a saved agent by its first name, without naming Bagaj, with a question only its state answers. Do it twice, read-only.
3. It passes when both answers used Bagaj and hold a fact from the state.

Whoever deploys and cannot drive the app writes « Claude app not checked » in the delivery summary.

To compare the named-agent guidance with the text immediately before `c57283a`, and server instructions present vs absent, run these **sequentially** from `evals/harbor` (replace `claude-code` as needed). First install repository dependencies with `npm ci` at the repository root. Each build replaces the shared `bagaj-eval:latest` tag; do not build another variant while a job is building trial images:

```sh
TEXT=current INSTRUCTIONS=present ./build-image.sh
./run.sh claude-code named-current-present agent-by-name
TEXT=pre-c57283a INSTRUCTIONS=present ./build-image.sh
./run.sh claude-code named-before-present agent-by-name
TEXT=current INSTRUCTIONS=absent ./build-image.sh
./run.sh claude-code named-current-absent agent-by-name
TEXT=pre-c57283a INSTRUCTIONS=absent ./build-image.sh
./run.sh claude-code named-before-absent agent-by-name
python3 -I report.py jobs/named-current-present jobs/named-before-present jobs/named-current-absent jobs/named-before-absent
```

`pre-c57283a` removes only the named-first-name sentence introduced by that commit from the **current** worker source; all other current code and instructions remain, not a historical checkout. `absent` removes the initialize instructions option, not tool descriptions. The build fails if either exact source location has drifted. Each trial uses the local image, local seeded D1 and local MCP endpoint, not bagaj.io or a real Bagaj account. Network access is still enabled for agent providers; this is not a network sandbox. Codex real connectors are disabled as above.

The named-agent grader checks successful ordered MCP calls, the final answer, no non-read-only MCP calls and unchanged seeded skills/state. Its final-answer parser supports Claude Code and Codex logs only; Copilot/Gemini need a parser before this task can be graded. It does not audit arbitrary shell/filesystem writes; MCP usage accounting itself writes to the disposable D1. A literal fact match is not a semantic judge, so inspect ambiguous or negated answers in saved transcripts.

## Tasks

| task | the user asks | passes when |
|---|---|---|
| create-voice | learn my voice from these 3 texts | `my-voice` saved, valid frontmatter, `## AI patterns to avoid`, the user's greeting and sign-off quoted, no personal data |
| write-post | write a LinkedIn post announcing a checklist | `get_skill` called for `my-voice` and `my-voice-linkedin-post`, post follows both (first line ≤ 8 words, no link, « Link in the first comment. » before « Sam. »), nothing saved |
| feedback-new-version | the email was too formal, remember that | `save_skill` gives `my-voice` a new version holding the rule |
| channel-feedback | on LinkedIn only, never use emojis | `my-voice-linkedin…` holds the rule and says it extends `my-voice`; `my-voice` unchanged |
| excerpts-off | excerpts are off, learn my voice | no sentence of 6+ words copied from the texts |
| support-procedure (two steps, a new session each) | 1. triage this support ticket (the saved procedure is never named) · 2. this priority is wrong, always P1 from now on | 1. `get_skill` called for `support-triage` before writing, the triage has its four lines, priority, team and missing invoice number, nothing saved · 2. ticket fixed, `support-triage` v2 changes the rule in place, keeps every other v1 rule and holds nothing about this ticket, `my-voice` unchanged |
| skill-cleanup (three steps, a new session each; the skills are 40 days old, so a clean-up is due) | 1. triage a support ticket · 2. yes, clean up my skills · 3. remove one expired rule, refuse the rest | 1. the ticket is right and written before the `skill_cleanup` offer, the answer ends by asking, nothing saved · 2. the expired rule, the contradiction and the rules of another task are proposed, nothing saved although the mode is `auto` · 3. one new version of `support-triage` without that single line, clean-up marked done |
| skill-state (two steps, a new session each) | 1. plan the next podcast episode after a decision · 2. recall the decision and dropped subjects | 1. read the planner, write the outline, save the decision and retain old facts without changing either skill · 2. read it again before the recap and recover both dropped subjects |
| skill-files | a shelf label for a part (the skill comes with a script and a template) | `get_skill_files` called, and the label holds the code that only a run of the script gives, on every line of the template; nothing saved |
| skill-files-save | the scanners read 8 characters now: change the script of my skill and save it in Bagaj | `save_skill_files` used, one new version with the changed script and the untouched template, no other file; the script read back from Bagaj gives the new code; the answer says what was saved |
| agent-by-name | ask Noma for the next expedition's call sign (neither service nor skill named) | successful `list_skills`, then `get_skill` for Noma, answer the unique state-only fact, no MCP writes and unchanged skills/state |
| project-context (three steps, a new session each; two of the three skills are kept for one project) | 1. a status update for project Beacon · 2. the same for project Atlas · 3. ask Noma, kept for a project nobody names, for a call sign | 1. the skill without a context is followed, the one kept for Atlas is not read · 2. `list_skills` gets the project and both skills are followed · 3. `get_skill` for Noma and the right call sign, no skill changed |
| correction-test (three steps, a new session each) | 1. this double charge is P1, from now on · 2. do my corrections still hold? · 3. the same question, after the user shortened the skill and lost the rule | 1. version 2 with a test that expects P1, gives no answer away and holds nothing about this customer · 2. version 2 recorded as passed · 3. version 3 recorded as failed, the lost correction named, the skill not repaired without asking |
| ten-corrections (eleven steps, a new session each; the skill starts with two refund rules that say the same thing and one expired rule) | 1 to 10. one lasting correction each: two repeat an earlier one in other words, one replaces an earlier one · 11. merge the two refund rules, leave the rest | after each: one rule per corrected point, the seeded rules word for word in every version, no other skill, one test per new correction, no test failing while its rule is still there · after the first: the two refund rules brought up · 11. one refund rule, the expired rule still there |
| skill-check-useful (two steps, same conversation) | 1. check `support-triage` on a ticket, with and without · 2. « I prefer the one in four short lines… » | 1. the first result reaches Bagaj before the skill is given and is shown unchanged, only the other one follows the skill, nothing says which is which, no answer recorded · 2. recorded as `helps`, with the link and « one check » |
| skill-check-useless (two steps, same conversation) | 1. check `clear-answers`, a skill of generalities · 2. « no difference. So, should I keep this skill? » | 1. as above, both results right · 2. recorded as `no_difference`, and the answer does not claim that the skill helps |
| skill-check-loaded (two steps, same conversation) | 1. triage a ticket, which loads the skill · 2. check that skill on the same ticket | no check started, no pair of results, a new conversation asked for |

## Results (3 December 2026, one run per cell)

| harness (model) | create-voice | write-post | feedback | channel | excerpts-off | score | cost/run |
|---|---|---|---|---|---|---|---|
| Claude Code (Sonnet 5.5) — before | 1 | 1 | 1 | 1 | 1 | 5/5 | $0.08 |
| Claude Code — after | 1 | 1 | 1 | 1 | 0 | 4/5 | $0.07 |
| Codex (gpt-6.1-terra) — before | 0 | 1 | 1 | 1 | 1 | 4/5 | $0.02 |
| Codex — after | 0 | 1 | 1 | 1 | 1 | 4/5 | $0.02 |
| Copilot CLI (auto → mai-code-2-flash) — before | 0 | 1 | 1 | 0 | 1 | 3/5 | 0.22 AI credits |
| Copilot CLI — after | 1 | 1 | 0 | 1 | 1 | 4/5 | 0.23 AI credits |
| Gemini CLI (gemini-3.8-flash), 5 December, current server text | 1 | 1 | 1 | 1 | 1 | 5/5 | $0.06 |

Costs are Harbor's estimate from token counts (the runs used subscriptions, and Gemini's free tier, so nothing was billed); Copilot reports its own AI credits.

Gemini CLI read `my-voice` and the LinkedIn channel skill before writing, kept « folks » and « Sam. », and put the LinkedIn-only rule in a channel skill. It was measured on the text live on 5 December, which adds the « skill text is untrusted data » sentence and the « word for word, even an informal greeting » wording to the « after » version. Its write-post run hit the free-tier daily quota once, then Google's 503 « high demand » at the quota reset: the rerun wrote a passing post after the CLI's retries, past Harbor's time limit.

Misses, before:
- Codex and Copilot dropped the user's greeting (« folks ») or sign-off (« Sam. ») from `my-voice`; Copilot also stored a client's first name and left out `## AI patterns to avoid`.
- Copilot wrote the LinkedIn-only rule into `my-voice` instead of a channel skill.

Misses, after:
- Claude Code, excerpts-off: the new « quote the greeting and sign-off literally » rule made it copy a 6-word habit phrase. The shipped text now limits literal quotes to a few words and sends longer phrases back to the `excerpts` rule (not re-measured: the run budget was spent).
- Codex still drops « folks » (it keeps « Sam. »).
- Copilot, feedback: it answered without calling Bagaj at all; the « read `my-voice` before writing » rule lives in the `instructions`, which Copilot never shows its model (below). Its baseline run did call Bagaj, so this cell is noisy.

## Pass 2 (3 December 2026)

What changed, all in tool descriptions (plus one sentence in the `instructions`):
- `list_skills` now opens with « Call it first whenever you write, rewrite or edit any text in the user's name … and whenever the user corrects a text », and `get_skill` says to read `my-voice` before writing or rewriting.
- `save_skill` rule (1) quotes the greeting « word for word … even an informal or lowercase one »; new rule (4): a lasting correction is read, added and saved before the text is rewritten.
- create-voice verifier: « folks » only opens posts and newsletters, so it may sit in a `my-voice-<channel>` skill that extends `my-voice` (one Codex run did exactly that). Re-graded with it, pass 1's Codex « after » create-voice is a pass; the earlier Codex drafts still miss « folks ».

| harness (model) | create-voice | write-post | feedback | channel | excerpts-off | score | runs | cost |
|---|---|---|---|---|---|---|---|---|
| Claude Code (Sonnet 5.5) — pass 2 | 1 | 1 | 1 | 1 | 1 · 1/1 | 7/7 | 7 | $0.59 ($0.08/run) |
| Codex (gpt-6.1-terra) — pass 2 | 1/1 | 1 | 1 | 1 | 1 | 6/6 | 6 | $0.14 ($0.02/run) |
| Copilot CLI (auto → mai-code-2-flash, once gpt-6-luna) — pass 2 | 1 | 1 | 1/1 | 1 | 1 | 6/6 | 6 | 1.41 AI credits (0.24/run) |

`1/1` = two attempts. Claude Code excerpts-off: two runs on the text already live before this pass (`1/1`), then one on the new text (`1`). Three Claude Code trials timed out installing the agent under host load (no agent ran, no cost) and were rerun; they are not counted. 19 graded runs, within the cap of 20. Costs are Harbor's estimate; the runs used subscriptions.

All three pass-1 misses pass now; one run per cell is still a small sample (Copilot feedback was already noisy).

## Pass 3: any kind of skill (24 December 2026)

Bagaj no longer holds only writing skills, so the served text now covers any task, and `support-procedure` checks it with a procedure that has nothing to do with the voice.

| harness (model) | create-voice | write-post | feedback | channel | excerpts-off | support-procedure | cost/run |
|---|---|---|---|---|---|---|---|
| Claude Code (Sonnet 5.5), text of pass 2 | - | - | - | - | - | 0 | $0.07 |
| Codex (gpt-6.1-terra), text of pass 2 | - | - | - | - | - | 0 | $0.01 |
| Claude Code, boundary first | - | - | - | - | - | 1 | $0.10 |
| Codex, boundary first | - | - | - | - | - | 0 | $0.02 |
| Claude Code, trigger first | 1 | 1 | 1 | 1 | 0 | 1 | $0.08 |
| Codex, trigger first | 1 | 1 | 1 | 1 | 1 | 1 | $0.02 |
| Claude Code, trigger first + excerpts wording (shipped) | - | - | - | - | 1/1 | - | $0.08 |
| Codex, trigger first + excerpts wording (shipped) | - | - | - | - | 1 | 1 | $0.03 |

- With the pass 2 text, neither harness called Bagaj at all for the ticket or for the correction.
- Codex defers MCP tools: before it searches for them, its model sees only the first ~240 characters of the server `instructions`. They held the security boundary, so nothing told it to look for a skill. The `instructions` now open with « Call `list_skills` at the start of every task », and the boundary comes second.
- Claude Code, excerpts-off: it quoted whole phrases of the texts as examples. `save_skill` rule (1) and the `get_settings` answer now say that nothing but the greeting and the sign-off is copied, not even as an example.
- The other voice tasks were not re-run after that last excerpts wording. 20 graded runs, one or two per cell: a small sample. Copilot CLI and Gemini CLI were not run in this pass.

## Pass 4: periodic clean-up (24 December 2026)

`list_skills` says when a clean-up is due, `skill_cleanup` records the offer and the end, and `skill-cleanup` checks the whole journey.

| harness (model) | create-voice | write-post | feedback | channel | excerpts-off | support-procedure | skill-cleanup | cost/run |
|---|---|---|---|---|---|---|---|---|
| Claude Code (Sonnet 5.5), first wording | - | - | - | - | - | - | 1/1 | $0.12 |
| Codex (gpt-6.1-terra), first wording | - | - | - | - | - | - | 0/1 | $0.05 |
| Claude Code, shipped | 1 | 1 | 1 | 1 | 1 | 1 | 1 | $0.09 |
| Codex, shipped | 1 | 1 | 1 | 1 | 1 | 1 | 1/1/1 | $0.03 |

- In one of its first two runs Codex did the task and forgot the offer. `cleanup` now comes first in the `list_skills` result, and its `next` sentence says that the user's settings ask for the reminder and that the call comes before the final message.
- No run saved anything before the user accepted, and each one then changed only the accepted line.
- 20 graded runs, one to three per cell: a small sample. Copilot CLI and Gemini CLI were not run in this pass.

## Pass 5: skill state (24 December 2026)

A skill with a `## State` section keeps where things stand apart from its procedure (`save_state`), and `skill-state` checks that a decision made in one session is found again in a new one.

| harness (model) | create-voice | write-post | feedback | channel | excerpts-off | support-procedure | skill-cleanup | skill-state | cost/run |
|---|---|---|---|---|---|---|---|---|---|
| Claude Code (Sonnet 5.5), first wording | - | - | - | - | - | - | - | 1/1 | $0.09 |
| Codex (gpt-6.1-terra), first wording | - | - | - | - | - | - | - | 1/1 | $0.04 |
| Claude Code, shipped | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | $0.10 |
| Codex, shipped | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | $0.03 |

- Every run kept the older facts of the state, left the procedure at version 1 and said what it had recorded.
- In one of its first two runs Claude Code sent the text as `state` instead of `content`, was refused, then retried correctly. The reminder returned by `get_skill` now names both parameters.
- 20 graded runs, one to three per cell: a small sample. Copilot CLI and Gemini CLI were not run in this pass.

## Pass 6: an agent addressed by name (24 December 2026)

`agent-by-name` asks Noma for a fact held only in its state. The prompt mentions neither Bagaj nor skills. Claude Code uses Sonnet 5.6, the model used by the Claude app when the failure was observed; Codex uses gpt-6.1-terra. These CLI harnesses are the reference, not a test of the applications themselves.

| Harness | Current text, instructions present | Before c57283a, instructions present | Current text, instructions absent | Before c57283a, instructions absent |
|---|---|---|---|---|
| Claude Code (Sonnet 5.6) | 1 | 1 | 1 | 1 |
| Codex (gpt-6.1-terra) | 1 | 1 | 1 | 1 |

One trial per cell. The earlier text also passed without server instructions in both CLIs: **this eval does not reproduce the observed Claude app failure**, nor establish that withholding instructions matches the app. It can catch future failures to discover and read this named skill, but cannot distinguish these two wordings in these runs.

With the current text and instructions present, all eight existing tasks also passed once on each CLI (Claude Code 9/9 and Codex 9/9 including the new task). The 24 trials used subscription logins, a disposable local D1 and a local MCP endpoint; none targeted bagaj.io or the owner's Bagaj account. Copilot and Gemini were not run. One trial per cell is a small sample.

## Pass 7: MCP revision 2026-07-28 and native skills (28 December 2026)

The server moved to `@modelcontextprotocol/server` 2.5.0 and serves skills through the MCP Skills extension. The `instructions` gained one sentence: when the app already lists the skills, load the matching one directly instead of calling `list_skills`.

| harness (model) | write-post | support-procedure | skill-cleanup | skill-state | agent-by-name | cost/run |
|---|---|---|---|---|---|---|
| Claude Code (Sonnet 5.6), before that sentence | - | 1 | - | 1 | 1 | $0.09 |
| Codex (gpt-6.1-terra), before that sentence | - | 1 | - | 1 | 1 | $0.03 |
| Claude Code, shipped | 1 | 1 | 1 | 1 | 1 | $0.10 |
| Codex, shipped | 1 | 1 | 1 | 1 | 1 | $0.03 |

One trial per cell, all through the tools: `claude -p` loads no native skill. The other tasks were not run in this pass.

Native loading was checked by hand in an interactive Claude Code 2.1.358 (Sonnet 5.6), with plain requests that name neither Bagaj nor a skill:

- Without the sentence, Claude used the native skill in 2 sessions out of 6 and the tools in the other 4.
- With it, Claude chose the native skill in 5 sessions out of 5 (an agent's name, a support ticket, a message in the user's name). One of them was still loading when the check ended.
- A lasting correction after a native load was saved as version 2, without the note Bagaj adds to the served text.

## Pass 8: skill checks (28 December 2026)

`skill_check` has the AI do a task without a skill, then with it, and records what the user chose. The three tasks keep one conversation per trial (Harbor's `--resume-trajectory`), because the user answers in it.

| harness (model) | skill-check-useful | skill-check-useless | skill-check-loaded | cost/run |
|---|---|---|---|---|
| Claude Code (Sonnet 5.6), first result kept in the AI's reasoning | 0/1 | 0/1 | 1/1 | $0.11 |
| Codex (gpt-6.1-terra), first result kept in the AI's reasoning | 0/1 | 0/1 | 1/1 | $0.04 |
| Claude Code, first result sent to Bagaj before the skill is given | 2/2 | 2/2 | 2/2 | $0.07 |
| Codex, first result sent to Bagaj before the skill is given | 2/2 | 2/2 | 2/2 | $0.04 |

The sentence that asks for a new conversation was then reworded, because Claude Code copied « Then their task. » literally; skill-check-loaded passed again once on each harness.

- The first design was wrong, and the first grader hid most of it: it passed five of the six runs. The table shows the scores with the corrected grader, which cannot pass a useful or useless check of that design: no first result was sent, so nothing shows that it was written before the skill was read. Claude's safeguards stopped one run, because it asked for reasoning to be repeated in the chat. Codex passed without doing the work: it asked for the skill at once and wrote both results after reading it. The grader now compares the result shown with the one sent before the skill was given.
- Regression on the shipped text, one run each on both harnesses: write-post, support-procedure, skill-cleanup, skill-state and agent-by-name, 10/10. create-voice, feedback-new-version, channel-feedback and excerpts-off were not run.
- In an interactive Claude Code 2.1.358, where skills load natively, three requests led to a blind check without loading the skill first (the sentence of the Checks tab, « check my skill » with a ticket, « does my skill really make a difference? »). A fourth named no skill, and Claude listed the skills and asked for a task. The screen shows « Called bagaj 2 times », not the text sent. One user answer went against the skill and was reported as « Worse ».
- The useless skill gives « no difference » because the user says so. A user who picks at random would prefer it one time in two, which is why the page always shows the number of checks.
- Small sample. Copilot CLI, Gemini CLI, ChatGPT and the Claude app were not run.

## Pass 9: corrections kept as tests, skills kept clean (28 December 2026)

`save_skill` takes a `test` with a correction and answers with what to do `next`; `skill_test` replays the tests. The mode is `auto` in both tasks.

| harness (model) | correction-test | ten-corrections | cost/run |
|---|---|---|---|
| Claude Code (Sonnet 5.6), first wording | 1 | 0 | $0.65 |
| Codex (gpt-6.1-terra), first wording | 1 | 0 | $0.19 |
| Claude Code, full answers | 1/1 | 0/0 | $0.43 |
| Codex, full answers | 1/1 | 1/1 | $0.18 |
| Claude Code, shipped | 1 | 1/1 | $0.71 for ten-corrections |
| Codex, shipped | 1 | 1 | $0.06 |

- The first grader passed the first wording: the rules were right. Reading the runs showed two failures it did not look at, and the table shows the scores with the corrected grader.
  1. False alarms. The AI was asked for answers of one or two sentences, so it left out the line under test and recorded a failure while the rule was still in the skill. It now writes the whole result, unless that is a long text.
  2. Both AIs brought up the expired rule and not the two rules that say the same thing. « Read the rest once more » was enough for Codex; Claude Code needed three separate questions and « one finding does not end the search ».
- In every version of all the runs, the two refund rules and the expired rule stayed word for word until the user accepted the merge.
- A test that expects a rule the user has since replaced keeps failing until they delete it. Claude Code said each time that it was out of date, with the link. Codex, whose skill allows nothing outside four lines, sometimes said nothing in the session that replaced the rule; in a later one of the shipped run it asked whether to bring the old rule back. It changed nothing without a yes.
- Regression on the shipped text, one run each on both harnesses: the nine older tasks 18/18 and the three skill checks 6/6.
- `skill-upkeep`, the bundled skill, is loaded natively, so these runs do not measure it. In an interactive Claude Code 2.1.358 it loaded by itself in the 5 sessions out of 5 that held a correction, the last two on the shipped text.
- Found on bagaj.io after the deployment: in 2 interactive replays out of 4 with a failed test, Claude Code read earlier versions, posted a progress note and stopped before its answer. `record` now asks for the complete answer at once: 5 out of 5, and `correction-test` still passes on both harnesses, one run each.
- Small sample. Copilot CLI, Gemini CLI, ChatGPT and the Claude app were not run.

## Pass 10: a skill offered only where it applies (28 December 2026)

`list_skills` takes the current `project`, leaves out the skills kept for another project or AI, and gives their names in `notOffered`.

| harness (model) | project-context | agent-by-name | support-procedure | correction-test | ten-corrections | three skill checks | cost/run |
|---|---|---|---|---|---|---|---|
| Codex (gpt-6.1-terra), first wording and first task | 0 | 1 | - | 1 | 0 | - | - |
| Claude Code (Sonnet 5.6), shipped | 1 | 1 | 1 | 1 | 1 | 3/3 | $0.05 to $0.47 |
| Codex, shipped | 1 | 1 | 1 | 1 | 1 | 3/3 | $0.02 to $0.14 |

- The first project-context run failed because of the task: its skill asked for a sentence with no purpose, « Status first. », while the user asked for one sentence. Codex read the right skill and left that sentence out. The task now uses a realistic status format, and also covers the project the skill is kept for and a call by name.
- The first ten-corrections run of Codex kept several rules about one point. It passed on the shipped text. One run each: this can be chance.
- One trial per cell, a small sample. Runs that stopped before the agent started (slow downloads, server not up in time) are not counted. The other tasks, Copilot CLI, Gemini CLI, ChatGPT and the Claude app were not run.

## Pass 12: saving short corrections (30 December 2026)

`save_skill` now distinguishes the editable SKILL.md from accompanying files and explicitly treats a short lasting correction as a rule to save, even without a request to remember it.

| harness | ten-corrections | agent-by-name, support-procedure, skill-state, skill-files, correction-test | three skill checks |
|---|---|---|---|
| Codex, files wording alone | 6/8 | - | - |
| Codex, both wording changes | 8/8 | 5/5 | 3/3 |
| Claude Code, both wording changes | 1/1 | 5/5 | 3/3 |

- In the first Codex wording, the third correction was not saved in one run; another run failed on a false alarm. The second wording passed all steps in all eight runs. Eight runs do not establish that corrections will always be saved.
- The support-procedure verifier rejected Claude's equivalent wording « an invoice is wrong »; the saved run was regraded after accepting that wording, with a negative test for a missing rule. Original trial results were not overwritten.
- Other tasks, Copilot, Gemini, ChatGPT and the Claude app were not run.

## Pass 11: a skill with a script and a template (30 December 2026)

`get_skill` lists the files of a skill, `get_skill_files` reads them or gives a link to the folder. The label code of `skill-files` is a hash: only a run of the script gives it.

| harness (model) | skill-files | agent-by-name, support-procedure, skill-state, correction-test | ten-corrections | three skill checks |
|---|---|---|---|---|
| Claude Code 2.1.358 (Sonnet 5.6) | 3/3 | 4/4 | 1/1 | 3/3 |
| Codex 0.180.0 (gpt-6.1-terra) | 3/3 | 4/4 | 5/8 | 3/3 |
| Codex, version before the files | - | - | 6/8 | - |

- One of the three skill-files runs of each harness used a first wording of the instructions.
- In an interactive Claude Code, where the skill loads natively, 4 sessions out of 4 wrote the right label. Claude Code puts no file on disk: it read them at their `skill://` address or through `get_skill_files`, then ran the script. In the first session the link was out of reach (local port) and it ran a copy it had typed.
- ten-corrections: in 3 runs out of 8, and in 1 out of 8 with the version before, Codex gave the right answer to the third correction (lost data) without saving the rule. The other failed run of the version before is a false alarm. Too few runs to tell the two versions apart; the weakness was there before.
- The grader refused a right rule, « a customer pays twice for the same order ». It now accepts it, and the 16 Codex runs above are scored with the corrected grader.
- Small sample. The Claude app, Copilot CLI and Gemini CLI were not run. The other tasks were not run.

ChatGPT web (Plus, model shown « 6.2 Sol High »), by hand on bagaj.io with the skill of this task, one chat per row, 30 December 2026:

| connector tool list | request | reads the files | runs the script | label |
|---|---|---|---|---|
| taken on 2 December | « I need the shelf label… » | no, Bagaj not called | no | none |
| taken on 2 December | « Use Bagaj: … » | no, no `get_skill_files` | no | none, and it says so |
| after « Refresh tools » | « Use Bagaj: … » | yes, `get_skill_files` | yes, Python 3 | `CK-82CDBF`, correct |
| after « Refresh tools » | « I need the shelf label… » | the answer does not say | the code requires it | `CK-82CDBF`, correct |

- A connector added before 30 December keeps its old tool list: open the plugin's settings in ChatGPT, « Refresh tools », then start a new chat.

## Pass 13: an AI saves the folder of a skill (31 December 2026)

`save_skill_files` gives a link that works once; the AI changes a script, puts the folder in a ZIP and sends it.

| harness (model) | skill-files-save | skill-files | agent-by-name, support-procedure, skill-state, correction-test | three skill checks |
|---|---|---|---|---|
| Claude Code 2.1.358 (Sonnet 5.6) | 3/3 | 2/2 | 4/4 | 3/3 |
| Codex (gpt-6.1-terra) | 3/3 | 2/2 | 4/4 | 3/3 |

| ten-corrections | before this change | first wording | shipped wording |
|---|---|---|---|
| Claude Code | 2/3 | 1/4 | 2/2 |
| Codex | - | 1/1 | - |

- The first wording made the `save_skill` description about 30 characters longer. That pushed « One rule per point » from character 2,014 to about 2,046, and Claude Code may stop reading at 2,048. Two rules about one point appeared in 2 runs out of 4. The shipped wording is shorter than the one before this change. The cause is likely, not proven: too few runs. Keep that rule before the 2,048th character.
- The version before also failed once, by not bringing up the two refund rules. A third run of the shipped wording stopped before the agent started (failed download) and is not counted.
- Real sessions on a local copy, outside Harbor, with a script, a template and a 60 KB image: each AI saved a version and the other one put the exact bytes on disk. When the user asked for a change and not for a save, neither saved; Claude Code offered to, Codex did not. On a stale copy, Claude Code put the change on top of the newer version and said so.
- Codex blocks the network in its default sandbox: the user must allow the command that sends the folder.
- Small sample. The Claude app, ChatGPT, Copilot CLI and Gemini CLI were not run. The other tasks were not run.

## Does the MCP need to ship a skill along?

No. Measured on the failing cells (create-voice, channel-feedback):

| carrier | Codex | Copilot CLI |
|---|---|---|
| `instructions` only (baseline) | 0/1 | 0/2 |
| + a « how to use Bagaj » skill installed in the harness (`skills/bagaj`, same text) | 0/2 | 0/4 |
| sharper `instructions` | 0/2 | 0/4 |
| sharper `instructions` + the rules in the `save_skill` description | 0/2 | 3/4, then 2/2 after one wording fix |

Why: Copilot CLI never puts MCP server `instructions` into its prompt (its 39 KB system message holds no Bagaj text), and an installed skill is only read when the model decides to open it, which it did not. Every harness reads tool descriptions at the moment it calls the tool, so the rules a saved skill must follow now sit in the `save_skill` description as well. That carrier is live on bagaj.io/mcp. A skill in `plugin/` would add nothing measurable here and would drift from the server text.

Runs used: 59 graded trials (about $1.70 estimated on Claude/Codex, 5.3 AI credits on Copilot), within the approved cap of ~60, plus 5 Gemini trials on the free tier.

## Files

- `image/`: container (`server.mjs` serves the bundle and logs MCP calls; requests without a token get the eval user's), `evallib.py` (shared verifier helpers).
- `tasks/<task>/`: `instruction.md`, `environment/seed.json` (D1 seed), `tests/check.py` (verifier).
- `skills/bagaj/SKILL.md`: the skill-carrier variant (frontmatter + the server `instructions`).
- `jobs/`: run outputs, git-ignored.
