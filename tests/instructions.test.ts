import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { makeServer } from "../worker/mcp";

test("ARCHITECTURE.md quotes the served instructions word for word", () => {
  const doc = readFileSync(new URL("../docs/ARCHITECTURE.md", import.meta.url), "utf8");
  const quoted = doc
    .split("The text below shows Claude without the project notice:\n\n")[1]
    .split("\n\n## ")[0]
    .split("\n")
    .map((line) => line.replace(/^> ?/, ""))
    .join("\n");
  const server = makeServer({} as Parameters<typeof makeServer>[0], "test", "claude");
  assert.equal(quoted, (server.server as unknown as { _instructions: string })._instructions);
});
