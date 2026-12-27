import test from "node:test";
import assert from "node:assert/strict";
import { fixture } from "./helpers";
import { planFor } from "../worker/plans";
import { homeRedirect } from "../web/src/lib/home";
import { installTools, setupPrompt } from "../web/src/landing/install";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build } from "vite";

test("self-hosted accounts can save 26 skills", async (t) => {
  const f = await fixture(t, { SELF_HOSTED: "true" });
  const cookie = await f.account("self-hosted@example.test");
  for (let i = 1; i <= 26; i++) {
    const name = `s${i}`;
    const response = await f.call(
      `/api/skills/${name}`,
      "PUT",
      { content: `---\nname: ${name}\ndescription: Test\n---\nx` },
      cookie,
    );
    assert.equal(response.status, 200, await response.clone().text());
  }
  const usage: any = await (await f.call("/api/usage", "GET", undefined, cookie)).json();
  assert.equal(usage.plan, "unlimited");
  assert.deepEqual(usage.limits, { skills: null, characters: null });
  assert.equal(usage.skills, 26);
  assert.equal(await planFor({ DB: f.DB, SELF_HOSTED: "false" }, "missing"), "free");
});

test("self-hosted mode disables billing even when Stripe is configured", async (t) => {
  const f = await fixture(t, {
    SELF_HOSTED: "true",
    STRIPE_SECRET_KEY: "sk_test_fake",
    STRIPE_WEBHOOK_SECRET: "whsec_fake",
  });
  const cookie = await f.account("billing-self-hosted@example.test");
  assert.deepEqual(await (await f.call("/api/plus")).json(), { available: false });
  const usage: any = await (await f.call("/api/usage", "GET", undefined, cookie)).json();
  assert.equal(usage.billing.enabled, false);
  const checkout = await f.call("/api/billing/checkout", "POST", {}, cookie);
  assert.equal(checkout.status, 404);
  assert.equal(((await checkout.json()) as any).error, "plus_unavailable");
  assert.equal((await f.call("/api/stripe/webhook", "POST", {})).status, 404);
});

test("install instructions use the instance origin", () => {
  const origin = "https://skills.example.com";
  const instructions = JSON.stringify(installTools(origin)) + setupPrompt(origin);
  assert.match(instructions, /https:\/\/skills\.example\.com\/mcp/);
  assert.doesNotMatch(instructions, /bagaj\.io/);
  assert.match(instructions, /edit your skills on skills\.example\.com/);
});

test("self-hosted home redirects signed-in visitors", () => {
  assert.equal(homeRedirect(true, "", true), "/skills");
  assert.equal(homeRedirect(true, "?next=/connect", true), "/connect");
  assert.equal(homeRedirect(true, "?next=//evil.example", true), "/skills");
  assert.equal(homeRedirect(false, "", true), null);
});

test("self-hosted and hosted builds contain only their respective integrations", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "bagaj-build-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const collect = async (path: string): Promise<string> => {
    let text = "";
    for (const entry of await readdir(path, { withFileTypes: true })) {
      const file = join(path, entry.name);
      if (entry.isDirectory()) text += await collect(file);
      else if (/\.(html|js|css)$/.test(entry.name)) text += await readFile(file, "utf8");
    }
    return text;
  };
  for (const mode of ["self-host", "production"]) {
    const outDir = join(dir, mode);
    await build({ mode, logLevel: "silent", build: { outDir, emptyOutDir: true } });
    const text = await collect(outDir);
    if (mode === "self-host") {
      for (const value of ["havesomecode.io", "cloudflareinsights", "bagaj.io/mcp"])
        assert.ok(!text.includes(value), value);
      assert.ok(text.includes("github.com/Zacaria/bagaj"));
      const entries = await readdir(outDir);
      assert.ok(!entries.includes("privacy") && !entries.includes("terms"));
    } else {
      for (const value of [
        "frictions.havesomecode.io",
        "cloudflareinsights",
        "havesome-feedback.havesomecode.io",
        "https://bagaj.io/icon.png",
      ])
        assert.ok(text.includes(value), value);
      assert.ok((await readFile(join(outDir, "privacy/index.html"), "utf8")).includes("Privacy"));
    }
  }
});
