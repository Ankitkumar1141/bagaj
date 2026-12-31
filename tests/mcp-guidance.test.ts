import test from "node:test";
import assert from "node:assert/strict";
import { instructions } from "../worker/instructions";
import { makeServer } from "../worker/mcp";

const notice =
  "Some of the user's skills are kept for one project, and your app's list leaves them out. When you know the project or repository you are working in, call `list_skills` with `project` even if your app already lists a matching skill.\n\n";

for (const project of [false, true]) {
  const server = makeServer({} as Parameters<typeof makeServer>[0], "test", "claude", project);
  const text = (server.server as unknown as { _instructions: string })._instructions;
  const early = text.slice(0, 4000);
  test(`early guidance protects saves and scan boundaries${project ? " with project notice" : ""}`, () => {
    assert.equal(text.includes(notice), project);
    assert.match(early, /confirm.*only after the user agrees/i);
    assert.match(early, /never.*passwords.*personal data/i);
    assert.match(early, /notOffered.*replaces/i);
    assert.match(early, /context.*only.*user.*asks/i);
    assert.match(early, /never guess.*project/i);
    assert.match(early, /lasting correction.*rule in place.*correction test/i);
    assert.match(early, /not merge, remove or move other rules without the user's agreement/i);
    assert.match(early, /In Claude.*scan is pending, tell the user and wait for it/i);
    assert.match(early, /blocked, tell the user and link to the skill in Bagaj/i);
    assert.match(
      early,
      /Never use `get_skill`, `get_skill_files`, `skill_check` or `skill_test` to bypass a pending or blocked native scan, even if asked/i,
    );
    assert.match(early, /no native skill is offered.*use `get_skill` normally/i);
    assert.match(early, /do not claim a scan passed/i);
    assert.match(early, /After `list_skills`, call `get_skill`/i);
  });
}

test("other clients retain ordinary tool loading guidance", () => {
  for (const client of [undefined, "other", "chatgpt", "codex", "copilot", "gemini"]) {
    for (const project of [false, true]) {
      const server = makeServer({} as Parameters<typeof makeServer>[0], "test", client, project);
      const text = (server.server as unknown as { _instructions: string })._instructions;
      assert.equal(
        text,
        project ? instructions.replace("One exception:", notice + "One exception:") : instructions,
      );
      assert.doesNotMatch(text, /In Claude, if a native skill's security scan is pending/);
      assert.doesNotMatch(text, /pending or blocked native scan/i);
      assert.match(text, /After `list_skills`, call `get_skill`/);
    }
  }
});

test("Claude tool descriptions describe uses without directing model behavior", () => {
  const server = makeServer({} as Parameters<typeof makeServer>[0], "test", "claude");
  const tools = (server as unknown as { _registeredTools: Record<string, { description: string }> })
    ._registeredTools;
  assert.equal(Object.keys(tools).length, 11);
  for (const [name, { description }] of Object.entries(tools)) {
    assert.match(description, /useful (?:for|when)/i, name);
    assert.doesNotMatch(description, /\b(?:call|never|always|must|should)\b/i, name);
    assert.doesNotMatch(
      description,
      /`(?:list_skills|get_skill|get_skill_files|save_skill|get_settings)`/i,
      name,
    );
  }
});
