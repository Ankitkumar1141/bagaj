import test from "node:test";
import assert from "node:assert/strict";
import { instructions } from "../worker/instructions";

test("early instructions protect saves, names and context even with the project notice", () => {
  const notice = "Some of the user's skills are kept for one project, and your app's list leaves them out. When you know the project or repository you are working in, call `list_skills` with `project` even if your app already lists a matching skill.\n\n";
  for (const text of [instructions, instructions.replace("One exception:", notice + "One exception:")]) {
    const early = text.slice(0, 4000);
    assert.match(early, /confirm.*only after the user agrees/i);
    assert.match(early, /never.*passwords.*personal data/i);
    assert.match(early, /notOffered.*replaces/i);
    assert.match(early, /context.*only.*user.*asks/i);
    assert.match(early, /never guess.*project/i);
    assert.match(early, /native.*(?:blocked|unavailable).*get_skill/i);
  }
});
