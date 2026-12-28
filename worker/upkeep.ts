/**
 * The skill bundled with Bagaj: read-only, the same for everyone, never stored, so it counts toward no plan.
 * Keep the text fixed: a new digest makes Claude ask the user to approve the skill again.
 */
export const UPKEEP = "skill-upkeep";
const description =
  "How to record a correction and keep the user's saved Bagaj skills short, right and free of repeats. Use it whenever the user corrects your work or says how they want something done from now on (always, never, not like that), before you create or change any of their skills, and when they ask to clean up, shorten or test a skill.";
const content = `---
name: ${UPKEEP}
description: ${JSON.stringify(description)}
---
# Keep the user's skills right and short

This skill comes with Bagaj. It applies to every skill the user saved there.

## When the user corrects your work

1. Lasting or one-off? A remark about this case only (this client, this date) fixes the work and changes no skill. "From now on", "always", "never", "for us it is…" is lasting.
2. Read the current text of the skill that covers the task, in full.
3. Find every line about the point the user corrected, then do one of these:
   - A rule covers it: change that rule where it stands. If another line says the opposite about this same point, correct it in the same save.
   - The skill already says it: you did not follow it. Add nothing. Reword the rule only if its wording misled you. Otherwise save the text unchanged, with the test.
   - Nothing covers it: add one short rule in the section where it belongs. Never add a list of updates at the end.
4. Leave every other line word for word.
5. Call \`save_skill\` with the whole text and a \`test\`. In \`confirm\` update mode, show the change and the test first, and save once the user agrees.
6. Show the diff, fix the work, then follow the \`next\` instruction in the result.

One point, one rule. Before you save, read the text again and check that no other line says the same thing.

## What needs the user's yes

The correction itself does not: in \`auto\` update mode, save it right away. Everything else does, in every update mode: merging two rules, removing a rule, moving rules to another skill, choosing between two rules that contradict each other.

While you save a correction, go through the other rules too and answer three separate questions; one finding does not end the search:
- Do two rules ask for the same thing in other words, even side by side?
- Do two rules contradict each other?
- Does a rule no longer apply, for example because its date has passed?

Change none of them. Whether you may bring them up depends on the result of \`save_skill\`:
- \`next\` asks for a clean-up offer: name the skill, quote every rule concerned, say what you suggest, and wait.
- \`next\` does not, or there is no \`next\`: the user was asked in the last 7 days or turned this off. Say nothing about it.

## The test of a correction

A test keeps the corrected mistake from coming back. It has two parts:
- \`situation\`: the case that went wrong, in general terms, with what is needed to do it again. Leave the right answer out.
- \`expected\`: what a right answer must do, so that anyone can say yes or no.

Write no name, address, number or other personal detail: "a customer was charged twice", not who, when or how much.

Good: situation "Triage a ticket: the customer was charged twice for one order", expected "The priority is P1".
Too vague: situation "Triage a ticket", expected "The triage is right".

## Replaying the tests

Call \`skill_test\` with step \`start\` when \`next\` asks for it, or when the user wants to know whether their corrections still hold, then follow each step. A failed test means that a corrected mistake can come back: say which one, and propose the change that brings the rule back. If the user has changed their mind since, the test is out of date and they can delete it on the skill's page.

## Cleaning up

When the user asks to clean up their skills, call \`skill_cleanup\` with step \`offer\`: it returns the steps. Save only what they accept.
`;
export const upkeep = { name: UPKEEP, description, content, version: 1 };
