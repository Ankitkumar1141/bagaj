import test from "node:test";
import assert from "node:assert/strict";
import { fixture } from "./helpers";
import { makeServer } from "../worker/mcp";

type Tools = Record<
  string,
  {
    description: string;
    annotations: { readOnlyHint: boolean; destructiveHint: boolean };
    handler: (args: unknown, extra: unknown) => Promise<{ structuredContent: any }>;
  }
>;

test("ChatGPT gets short descriptions for the tools that write, and the writing rules from get_settings", async (t) => {
  const f = await fixture(t),
    cookie = await f.account("chatgpt@example.test");
  const { user } = (await (await f.call("/api/me", "GET", undefined, cookie)).json()) as any;
  const tools = (tool: string) =>
    (makeServer(f.env, user.id, tool) as unknown as { _registeredTools: Tools })._registeredTools;
  const chatgpt = tools("chatgpt"),
    claude = tools("claude");
  // ChatGPT shows « Suspicious Instruction » before a save when the description reads as a list of orders.
  for (const [name, { description, annotations }] of Object.entries(chatgpt))
    if (!annotations.readOnlyHint) {
      assert.ok(description.length < 1500, `${name}: ${description.length} characters`);
      assert.doesNotMatch(description, /\bnever\b/i, name);
    }
  assert.equal(chatgpt.save_skill.description, claude.save_skill.description);
  assert.equal(chatgpt.save_state.annotations.destructiveHint, true);
  assert.equal(claude.save_state.annotations.destructiveHint, false);
  assert.equal(chatgpt.get_skill.description, claude.get_skill.description);
  const settings = async (tools: Tools) =>
    (await tools.get_settings.handler({}, {})).structuredContent;
  assert.match((await settings(chatgpt)).writing, /personal data.*AI patterns to avoid.*## State/);
  assert.equal("writing" in (await settings(claude)), false);
});
