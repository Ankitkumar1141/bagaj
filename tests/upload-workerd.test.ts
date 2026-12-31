import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { test } from "node:test";
import { build } from "esbuild";
import { Miniflare } from "miniflare";

test("workerd rejects a deflate bomb with a lying size before saving", async (t) => {
  const zip = execFileSync("python3", [
    "-c",
    `
import io, sys, zipfile
b = io.BytesIO()
with zipfile.ZipFile(b, 'w', compression=zipfile.ZIP_DEFLATED) as z:
    z.writestr('tool/SKILL.md', '---\\nname: tool\\ndescription: test\\n---\\nx\\n')
    z.writestr('tool/bomb', b'x' * 2000000)
a = bytearray(b.getvalue())
p = a.rfind(b'PK\\x01\\x02')
a[p+24:p+28] = (10).to_bytes(4, 'little')
sys.stdout.buffer.write(a)
`,
  ]);
  const bundled = await build({
    stdin: {
      contents: `import { saveUpload } from './worker/upload';
        export default { async fetch(request) {
          globalThis.DecompressionStream = class { constructor() { throw new Error('unbounded stream used'); } };
          let writes = 0;
          const DB = { prepare(sql) { return { bind() { return this }, async first() {
            if (sql.startsWith('SELECT 1 FROM skill_uploads')) return { live: 1 };
            if (sql.startsWith('DELETE FROM skill_uploads')) return { skillId: 's', version: 1, expiresAt: Date.now()+60000 };
            return { userId: 'u', name: 'tool', version: 1, content: '', files: '[]' };
          }, async run() { writes++; return {} } } }, async batch() { writes++; return [] } };
          try { await saveUpload({ DB, APP_ORIGIN: 'http://localhost' }, 'token', request); return Response.json({ writes, saved: true }); }
          catch (e) { return Response.json({ writes, message: e.message, status: e.status }); }
        } }`,
      resolveDir: process.cwd(),
      loader: "ts",
    },
    bundle: true,
    write: false,
    format: "esm",
    platform: "neutral",
    external: ["node:*"],
  });
  const mf = new Miniflare({
    modules: true,
    script: bundled.outputFiles[0].text,
    compatibilityDate: "2026-07-01",
    compatibilityFlags: ["nodejs_compat"],
  });
  t.after(() => mf.dispose());
  const response = await mf.dispatchFetch("http://localhost/upload", { method: "PUT", body: zip });
  const result = (await response.json()) as { writes: number; message: string; status: number };
  assert.equal(result.writes, 0);
  assert.equal(result.status, 400);
  assert.match(result.message, /tool\/bomb:.*(larger|too large)/i);
});
