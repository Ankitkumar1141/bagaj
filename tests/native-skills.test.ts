import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  CLIENT_CAPABILITIES_META_KEY,
  CLIENT_INFO_META_KEY,
  PROTOCOL_VERSION_META_KEY,
} from "@modelcontextprotocol/server";
import { fixture, origin } from "./helpers";
import { instructions } from "../worker/instructions";

async function token(f: Awaited<ReturnType<typeof fixture>>, cookie: string, clientName = "Test") {
  const redirect_uri = "https://client.example/callback",
    verifier = "x".repeat(43);
  const client: any = await (
    await f.call("/oauth/register", "POST", {
      client_name: clientName,
      redirect_uris: [redirect_uri],
    })
  ).json();
  const p = {
    client_id: client.client_id,
    redirect_uri,
    response_type: "code",
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
    state: "test",
    resource: origin + "/mcp",
  };
  const { user }: any = await (await f.call("/api/me", "GET", undefined, cookie)).json();
  const approval = await f.call(
    "/api/oauth/approve",
    "POST",
    { ...p, expectedUserId: user.id },
    cookie,
  );
  assert.equal(approval.status, 200, await approval.clone().text());
  const { redirect }: any = await approval.json();
  const response = await f.call("/oauth/token", "POST", {
    grant_type: "authorization_code",
    client_id: client.client_id,
    redirect_uri,
    code: new URL(redirect).searchParams.get("code"),
    code_verifier: verifier,
  });
  assert.equal(response.status, 200, await response.clone().text());
  return { clientId: client.client_id, ...((await response.json()) as any) };
}

function rpc(
  f: Awaited<ReturnType<typeof fixture>>,
  access: string,
  method: string,
  params: Record<string, unknown> = {},
) {
  const name =
    typeof params.name === "string"
      ? params.name
      : typeof params.uri === "string"
        ? params.uri
        : "";
  return f.call(
    "/mcp",
    "POST",
    {
      jsonrpc: "2.0",
      id: 1,
      method,
      params: {
        ...params,
        _meta: {
          [PROTOCOL_VERSION_META_KEY]: "2026-07-28",
          [CLIENT_INFO_META_KEY]: { name: "test", version: "1" },
          [CLIENT_CAPABILITIES_META_KEY]: {},
        },
      },
    },
    undefined,
    {
      authorization: `Bearer ${access}`,
      accept: "application/json, text/event-stream",
      "mcp-protocol-version": "2026-07-28",
      "mcp-method": method,
      ...(name ? { "mcp-name": name } : {}),
    },
  );
}

test("context filters both catalogs without blocking explicit reads", async (t) => {
  const f = await fixture(t),
    cookie = await f.account("context@example.test"),
    auth = await token(f, cookie, "Claude Desktop"),
    codex = await token(f, cookie, "Codex"),
    unknown = await token(f, cookie);
  for (const name of ["global", "project"]) {
    const response = await f.call(
      `/api/skills/${name}`,
      "PUT",
      { content: `---\nname: ${name}\ndescription: Example\n---\nBody` },
      cookie,
    );
    assert.equal(response.status, 200);
  }
  const configured = await f.call(
    "/api/skills/project/context",
    "PUT",
    { projects: ["atlas"], ais: [] },
    cookie,
  );
  assert.equal(configured.status, 200, await configured.clone().text());
  assert.equal(
    (
      await f.call(
        "/api/skills/project/context",
        "PUT",
        { projects: ["atlas"], ais: ["unknown typo"] },
        cookie,
      )
    ).status,
    400,
  );
  const call = async (method: string, params: Record<string, unknown> = {}) => {
    const response = await rpc(f, auth.access_token, method, params);
    const body: any = await response.json();
    assert.ok(!body.error, JSON.stringify(body));
    return body.result;
  };
  const names = async () => (await call("skills/list")).skills.map((s: any) => s.frontmatter.name);
  assert.ok(!(await names()).includes("project"));
  assert.ok((await names()).includes("global"));
  const tools = await call("tools/call", { name: "list_skills", arguments: {} });
  assert.ok(!tools.structuredContent.skills.some((s: any) => s.name === "project"));
  assert.deepEqual(tools.structuredContent.notOffered, ["project"]);
  assert.ok(!JSON.stringify(tools.structuredContent.notOffered).includes("Example"));
  const schema = (await call("tools/list")).tools.find(
    (tool: any) => tool.name === "list_skills",
  ).inputSchema;
  assert.equal(schema.properties.project.type, "string");
  assert.equal(
    schema.properties.project.description,
    "Current project slug or repository name, when known for this task",
  );
  assert.ok(!schema.required?.includes("project"));
  for (const project of ["", "   ", null, "x".repeat(101)]) {
    const list = await call("tools/call", { name: "list_skills", arguments: { project } });
    assert.ok(!list.isError, JSON.stringify(list));
    assert.ok(list.structuredContent.skills.some((s: any) => s.name === "global"));
    assert.deepEqual(list.structuredContent.notOffered, ["project"]);
  }
  const explicit = await call("tools/call", { name: "get_skill", arguments: { name: "project" } });
  assert.equal(explicit.structuredContent.skill.name, "project");
  const projectList = async (project?: string, access = auth.access_token) => {
    const response = await rpc(f, access, "tools/call", {
      name: "list_skills",
      arguments: project ? { project } : {},
    });
    const data: any = await response.json();
    return data.result.structuredContent.skills.map((s: any) => s.name);
  };
  assert.ok((await projectList("atlas")).includes("project"));
  assert.ok((await projectList("Zacaria/ATLAS")).includes("project"));
  assert.equal(
    (
      await f.call(
        "/api/skills/project/context",
        "PUT",
        { projects: ["Zacaria/atlas"], ais: [] },
        cookie,
      )
    ).status,
    200,
  );
  assert.ok((await projectList("ATLAS")).includes("project"));
  assert.ok(!(await projectList("other/atlas")).includes("project"));
  assert.ok((await projectList("zacaria/ATLAS")).includes("project"));
  assert.ok(!(await projectList("other")).includes("project"));
  assert.ok((await projectList("other")).includes("global"));
  assert.ok(!(await projectList()).includes("project"));
  const updated = await call("tools/call", {
    name: "set_skill_context",
    arguments: { name: "project", projects: ["atlas"], ais: ["Claude"] },
  });
  assert.ok(!updated.isError, JSON.stringify(updated));
  const canonical = await call("tools/call", {
    name: "set_skill_context",
    arguments: {
      name: "project",
      ais: ["claude", "CHATGPT", "codex", "gemini", "copilot", "other", "Claude"],
    },
  });
  assert.deepEqual(canonical.structuredContent.context.ais, [
    "Claude",
    "ChatGPT",
    "Codex",
    "Gemini",
    "Copilot",
    "Other",
  ]);
  await call("tools/call", {
    name: "set_skill_context",
    arguments: { name: "project", ais: ["Claude"] },
  });
  assert.ok((await projectList("atlas")).includes("project"));
  assert.ok(!(await projectList("atlas", codex.access_token)).includes("project"));
  assert.ok(!(await projectList("atlas", unknown.access_token)).includes("project"));
  const legacy = await f.call(
    "/mcp",
    "POST",
    {
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: { name: "list_skills", arguments: { project: "atlas" } },
    },
    undefined,
    {
      authorization: `Bearer ${codex.access_token}`,
      accept: "application/json, text/event-stream",
      "mcp-protocol-version": "2025-03-26",
    },
  );
  assert.equal(legacy.status, 200, await legacy.clone().text());
  const legacyBody: any = await legacy.json();
  assert.ok(!legacyBody.result.structuredContent.skills.some((s: any) => s.name === "project"));
  assert.ok(!(await names()).includes("project"));
  const direct = await call("resources/read", { uri: "skill://project/SKILL.md" });
  assert.match(direct.contents[0].text, /Body/);
  const otherCookie = await f.account("other-context@example.test");
  const otherAuth = await token(f, otherCookie);
  const otherList: any = await (
    await rpc(f, otherAuth.access_token, "tools/call", { name: "list_skills", arguments: {} })
  ).json();
  assert.ok(!Object.hasOwn(otherList.result.structuredContent, "notOffered"));
  const initialize = async (access: string) => {
    const response = await f.call(
      "/mcp",
      "POST",
      {
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: {
          protocolVersion: "2025-03-26",
          capabilities: {},
          clientInfo: { name: "test", version: "1" },
        },
      },
      undefined,
      { authorization: `Bearer ${access}`, accept: "application/json, text/event-stream" },
    );
    const body: any = await response.json();
    return body.result.instructions as string;
  };
  const projectInstructions = await initialize(auth.access_token);
  assert.equal(await initialize(otherAuth.access_token), instructions);
  assert.equal(projectInstructions.slice(0, 240), instructions.slice(0, 240));
  assert.equal(
    projectInstructions,
    instructions.replace(
      "One exception:",
      "Some of the user's skills are kept for one project, and your app's list leaves them out. When you know the project or repository you are working in, call `list_skills` with `project` even if your app already lists a matching skill.\n\nOne exception:",
    ),
  );
  assert.equal(
    (await f.call("/api/skills/project/context", "GET", undefined, otherCookie)).status,
    404,
  );
  assert.equal(
    (await f.call("/api/skills/project/context", "PUT", { projects: [""], ais: [] }, cookie))
      .status,
    400,
  );
});

test("native skills discovery", async (t) => {
  const f = await fixture(t),
    cookie = await f.account("alice@example.test"),
    auth = await token(f, cookie);
  const r = await rpc(f, auth.access_token, "server/discover");
  assert.equal(r.status, 200, await r.clone().text());
  const data: any = await r.json();
  assert.ok(data.result.capabilities.extensions["io.modelcontextprotocol/skills"]);
  assert.ok(data.result.capabilities.resources);
  assert.ok(data.result.supportedVersions.includes("2026-07-28"));
});

test("native skills stay private, stable, and revocable", async (t) => {
  const f = await fixture(t);
  const alice = await f.account("alice@example.test"),
    bob = await f.account("bob@example.test");
  const a = await token(f, alice),
    b = await token(f, bob);
  const put = async (cookie: string, name: string, content: string) => {
    const r = await f.call(`/api/skills/${name}`, "PUT", { content }, cookie);
    assert.equal(r.status, 200, await r.clone().text());
  };
  const text = (name: string, description: string, body: string) =>
    `---\nname: ${name}\ndescription: ${description}\n---\n${body}`;
  const stateText = text("stateful", "Keeps state", "## State\nTrack progress\n");
  await put(alice, "shared", text("shared", "Use when: writing $& $1", "Alice body é\n"));
  await put(alice, "stateful", stateText);
  await put(alice, "anthropic-skills", text("anthropic-skills", "Reserved", "reserved body\n"));
  await put(bob, "shared", text("shared", "Bob description", "Bob body\n"));
  await put(bob, "bob-only", text("bob-only", "Private", "secret bob body\n"));
  const result = async (access: string, method: string, params: Record<string, unknown> = {}) => {
    const response = await rpc(f, access, method, params);
    assert.equal(response.status, 200, await response.clone().text());
    const data: any = await response.json();
    assert.ok(!data.error, JSON.stringify(data));
    return data.result;
  };
  const uri = (name: string) => `skill://${name}/SKILL.md`;
  const usage = async () =>
    (await f.DB.prepare("SELECT COALESCE(SUM(calls),0) AS calls FROM mcp_usage_days").first<{
      calls: number;
    }>())!.calls;
  assert.equal(await usage(), 0);
  const list = await result(a.access_token, "skills/list");
  assert.equal(list.skills[0].frontmatter.name, "skill-upkeep");
  assert.deepEqual(list.skills.map((s: any) => s.frontmatter.name).sort(), [
    "shared",
    "skill-upkeep",
    "stateful",
  ]);
  const bundled = await result(a.access_token, "resources/read", { uri: uri("skill-upkeep") });
  const bobBundled = await result(b.access_token, "resources/read", { uri: uri("skill-upkeep") });
  assert.equal(bundled.contents[0].text, bobBundled.contents[0].text);
  assert.equal(
    list.skills[0].resources[0].digest,
    "sha256:" + createHash("sha256").update(bundled.contents[0].text).digest("hex"),
  );
  const bundledGet = await result(a.access_token, "skills/get", { uri: uri("skill-upkeep") });
  assert.deepEqual(bundledGet.skill, list.skills[0]);
  const bundledTool = await result(a.access_token, "tools/call", {
    name: "get_skill",
    arguments: { name: "skill-upkeep" },
  });
  assert.equal(bundledTool.structuredContent.skill.content, bundled.contents[0].text);
  assert.equal(
    (
      await f.call(
        "/api/skills/skill-upkeep",
        "PUT",
        { content: text("skill-upkeep", "test", "x") },
        alice,
      )
    ).status,
    400,
  );
  const refused = await result(a.access_token, "tools/call", {
    name: "save_skill",
    arguments: { name: "skill-upkeep", content: text("skill-upkeep", "test", "x") },
  });
  assert.equal(refused.isError, true);
  assert.equal(list.cacheScope, "private");
  assert.equal(list.resultType, "complete");
  assert.equal(list.ttlMs, 0);
  assert.equal(await usage(), 4);
  const get = await result(a.access_token, "skills/get", { uri: uri("shared") });
  assert.equal(get.cacheScope, "private");
  assert.equal(get.ttlMs, 0);
  const read = await result(a.access_token, "resources/read", { uri: uri("shared") });
  assert.equal(await usage(), 5);
  const served = read.contents[0].text;
  assert.equal(read.contents[0].mimeType, "text/markdown");
  assert.match(served, /Alice body é\n$/);
  assert.match(served, /description: "Use when: writing \$& \$1"/);
  assert.deepEqual(
    get.skill,
    list.skills.find((s: any) => s.uri === uri("shared")),
  );
  assert.deepEqual(get.skill.frontmatter, {
    name: "shared",
    description: "Use when: writing $& $1",
  });
  assert.equal(get.skill.resources.length, 1);
  assert.equal(get.skill.resources[0].size, Buffer.byteLength(served));
  assert.equal(
    get.skill.resources[0].digest,
    "sha256:" + createHash("sha256").update(served).digest("hex"),
  );
  const bobRead = await result(b.access_token, "resources/read", { uri: uri("shared") });
  assert.match(bobRead.contents[0].text, /Bob body/);
  for (const name of ["bob-only", "anthropic-skills"])
    for (const method of ["skills/get", "resources/read"]) {
      const data: any = await (await rpc(f, a.access_token, method, { uri: uri(name) })).json();
      assert.equal(data.error.code, -32602, JSON.stringify(data));
    }
  for (const invalid of ["skill://shared/SKILL.md?x=1", "skill://shared/other.md"]) {
    for (const method of ["skills/get", "resources/read"]) {
      const data: any = await (await rpc(f, a.access_token, method, { uri: invalid })).json();
      assert.equal(data.error?.code, -32602, JSON.stringify(data));
    }
  }
  const before = await result(a.access_token, "skills/get", { uri: uri("stateful") });
  const stateRead = await result(a.access_token, "resources/read", { uri: uri("stateful") });
  assert.match(stateRead.contents[0].text, /Added by Bagaj.*get_skill/s);
  const save = await f.call(
    "/api/skills/stateful/state",
    "PUT",
    { content: "private progress", revision: 0 },
    alice,
  );
  assert.equal(save.status, 200, await save.clone().text());
  const after = await result(a.access_token, "skills/get", { uri: uri("stateful") });
  assert.equal(after.skill.resources[0].digest, before.skill.resources[0].digest);
  const readAfter = await result(a.access_token, "resources/read", { uri: uri("stateful") });
  assert.doesNotMatch(readAfter.contents[0].text, /private progress/);
  const stored: any = await (await f.call("/api/skills/stateful", "GET", undefined, alice)).json();
  assert.equal(stored.skill.content, stateText);
  const toolResult = await result(a.access_token, "tools/call", {
    name: "list_skills",
    arguments: {},
  });
  assert.ok(toolResult.structuredContent.skills.some((s: any) => s.name === "anthropic-skills"));
  assert.ok(!toolResult.structuredContent.skills.some((s: any) => s.name === "skill-upkeep"));
  const apiSkills: any = await (await f.call("/api/skills", "GET", undefined, alice)).json();
  assert.ok(!apiSkills.skills.some((s: any) => s.name === "skill-upkeep"));
  const apiUsage: any = await (await f.call("/api/usage", "GET", undefined, alice)).json();
  assert.equal(apiUsage.skills, 3);
  const listen = await rpc(f, a.access_token, "subscriptions/listen", {
    notifications: { toolsListChanged: true, resourcesListChanged: true },
  });
  assert.equal(listen.status, 200);
  const listenText = await Promise.race([
    listen.text(),
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error("subscription did not end")), 3000),
    ),
  ]);
  assert.match(listenText, /"resultType":"complete"/);
  const legacy = await f.call(
    "/mcp",
    "POST",
    {
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2025-03-26",
        capabilities: {},
        clientInfo: { name: "test", version: "1" },
      },
    },
    undefined,
    { authorization: `Bearer ${a.access_token}`, accept: "application/json, text/event-stream" },
  );
  assert.match(legacy.headers.get("content-type")!, /application\/json/);
  assert.equal(legacy.status, 200);
  assert.equal(
    (await f.call("/oauth/revoke", "POST", { token: a.access_token, client_id: a.clientId }))
      .status,
    200,
  );
  assert.equal(
    (await f.call(`/api/connections/${b.clientId}`, "DELETE", undefined, bob)).status,
    200,
  );
  for (const auth of [a, b])
    for (const [method, params] of [
      ["skills/list", {}],
      ["skills/get", { uri: uri("shared") }],
      ["resources/read", { uri: uri("shared") }],
      ["tools/list", {}],
    ] as const) {
      const response = await rpc(f, auth.access_token, method, params);
      assert.equal(response.status, 401);
      assert.doesNotMatch(await response.text(), /Alice body|Bob body|secret bob body/);
    }
});
