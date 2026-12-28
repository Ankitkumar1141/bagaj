// Real data from one Claude Code session (demo account « Maya », a ceramics studio, 28 Dec 2026)
// on a local copy of Bagaj running the same code as bagaj.io. Source: Claude Code stream-json transcript.
// Nothing here is written for the page: do not edit by hand, re-capture instead.
export const checkPrompt =
  "Check one of my Bagaj skills with me. Ask me for a real task, do it without the skill, then with it, and let me choose.";
export const checkTask =
  'order-problem. Here is the task, sort this customer message: "Hi, the blue serving bowl arrived this morning with a crack down one side. It is a birthday present for Saturday. What can you do? Claire"';
/** Written with the skill. */
export const resultA =
  "Priority: today\nDecision: send a new blue serving bowl from stock, free; Claire keeps the cracked one\nAsk: one photo of the cracked bowl in its box\nReply: Hi Claire, I'm so sorry: a new bowl leaves on Tuesday 29 December at no cost, you can keep the cracked one, and could you send me a photo of it in its box (no need to wait for that, the new one goes anyway)?";
/** Written without it. */
export const resultB =
  "Subject: Your blue serving bowl\n\nHi Claire,\n\nI'm so sorry your bowl arrived cracked, especially with a birthday on Saturday.\n\nCould you send me a photo of the crack and one of the packaging? In the meantime I'm checking whether we have another blue serving bowl that can reach you before Saturday. If we don't, we can talk about another piece or a refund, whichever you prefer.\n\nPlease don't use the cracked bowl for food. Keep it and the box for now.\n\nI'll come back to you as soon as I've checked.\n\nWarm wishes,\nMaya";
export const checkQuestion = "Which do you prefer: A, B or no difference?";
export const choice = "A";
/** The AI's answer once the choice was recorded (first paragraph). */
export const checkVerdict =
  'You chose **A, which used your `order-problem` skill**, so I recorded "helps" for version 1. That\'s its only check so far, so treat it as a hint rather than proof; another check needs a different real task in a new conversation.';
export const checked = { skill: "order-problem", version: 1, status: "Helps", checks: 1 };
