import { Buffer } from "node:buffer";
import type { Env } from "./index";
import { MAX_FILE, MAX_SKILL_FILES } from "./import-limits";
import { filePathProblem, pathCollisions, runnable } from "./file-paths";
import { planFor, PLANS, SETTINGS_PLAN_URL } from "./plans";
import { DomainError, getSkill, missing } from "./skills";
import { zipStream } from "./zip";

/** `run`: its first bytes say that a computer can run it, whatever its name. */
export type SkillFile = { path: string; digest: string; size: number; run?: true };
// D1 holds 2 MB at most per value. A multiple of 3, so the base64 parts have no padding inside.
const PART = 999_999;
// D1 stops at 10 GB, and the skills are in the same database.
const FULL = 8 * 1024 ** 3;
const UNUSED =
  "NOT IN (SELECT json_extract(j.value,'$.digest') FROM skills s JOIN skill_versions v ON v.skillId=s.id JOIN json_each(v.files) j WHERE s.userId=?)";

export const dropUnusedFiles = (db: D1Database, userId: string, before = Number.MAX_SAFE_INTEGER) =>
  db
    .prepare(`DELETE FROM files WHERE userId=? AND createdAt<? AND digest ${UNUSED}`)
    .bind(userId, before, userId);

/** The files a client says a skill has. Sizes are never read from the client. */
export function parseFiles(value: unknown): { path: string; digest: string }[] {
  if (
    !Array.isArray(value) ||
    value.some((f) => typeof f?.path !== "string" || !/^[0-9a-f]{64}$/.test(f.digest))
  )
    throw new DomainError(400, "invalid_request", "Each file needs a path and a SHA-256 digest.");
  if (value.length > MAX_SKILL_FILES)
    throw new DomainError(413, "too_large", "A skill holds 512 files at most.");
  const taken = pathCollisions();
  for (const { path } of value) {
    const problem =
      filePathProblem(path) ??
      (taken(path) ? "Another file has the same name on a Mac or Windows." : null);
    if (problem) throw new DomainError(400, "invalid_request", `${path.slice(0, 100)}: ${problem}`);
  }
  return value
    .map(({ path, digest }) => ({ path, digest: String(digest) }))
    .sort((a, b) => (a.path < b.path ? -1 : 1));
}

type Named = { path: string; digest: string };
export function fileChanges(before: Named[], after: Named[]) {
  const old = new Map(before.map((f) => [f.path, f.digest])),
    next = new Map(after.map((f) => [f.path, f.digest]));
  return [...new Set([...old.keys(), ...next.keys()])].sort().flatMap((path) =>
    old.get(path) === next.get(path)
      ? []
      : {
          path,
          change: !old.has(path) ? "added" : !next.has(path) ? "removed" : ("changed" as const),
        },
  );
}

export async function saveFile(
  env: Pick<Env, "DB" | "SELF_HOSTED">,
  userId: string,
  bytes: Uint8Array<ArrayBuffer>,
) {
  if (bytes.length > MAX_FILE)
    throw new DomainError(413, "too_large", "A file must be 10 MB or smaller.");
  const db = env.DB,
    digest = Buffer.from(await crypto.subtle.digest("SHA-256", bytes)).toString("hex"),
    saved = { digest, size: bytes.length };
  const stored = () =>
    db.prepare("SELECT 1 FROM files WHERE userId=? AND digest=?").bind(userId, digest).all();
  const known = await stored();
  if (known.results.length) return saved;
  if (known.meta.size_after > FULL)
    throw new DomainError(
      507,
      "storage_full",
      "Bagaj cannot store new files for now. Your skills still work.",
    );
  const plan = await planFor(env, userId),
    // D1 cannot bind Infinity.
    limit = Math.min(PLANS[plan].files, Number.MAX_SAFE_INTEGER);
  const statements = [
    db
      .prepare(
        "INSERT INTO files(userId,digest,size,run,createdAt) SELECT ?,?,?,?,? WHERE (SELECT COALESCE(SUM(size),0) FROM files WHERE userId=?)+?<=? ON CONFLICT DO NOTHING",
      )
      .bind(
        userId,
        digest,
        bytes.length,
        runnable(bytes) ? 1 : 0,
        Date.now(),
        userId,
        bytes.length,
        limit,
      ),
  ];
  for (let part = 0; part === 0 || part * PART < bytes.length; part++)
    statements.push(
      db
        .prepare(
          "INSERT INTO file_parts(userId,digest,part,data) SELECT userId,digest,?,? FROM files WHERE userId=? AND digest=? ON CONFLICT DO NOTHING",
        )
        .bind(
          part,
          Buffer.from(bytes.subarray(part * PART, (part + 1) * PART)).toString("base64"),
          userId,
          digest,
        ),
    );
  for (let attempt = 0; attempt < 2; attempt++) {
    await db.batch(statements);
    if ((await stored()).results.length) return saved;
    // Files sent for an import that never finished.
    await dropUnusedFiles(db, userId, Date.now() - 3_600_000).run();
  }
  // Nothing of this import will be saved: free what it already sent, so that a smaller one fits.
  await dropUnusedFiles(db, userId).run();
  const used = await db
    .prepare("SELECT COALESCE(SUM(size),0) AS size FROM files WHERE userId=?")
    .bind(userId)
    .first<{ size: number }>();
  const mb = (n: number) => (n / 1048576).toFixed(1).replace(/\.0$/, "");
  throw new DomainError(
    409,
    "limit_reached",
    `Nothing was imported. Your ${plan} plan holds ${mb(limit)} MB of files. You use ${mb(used!.size)} MB, and this import does not fit in what is left. Files of earlier versions count. Leave a skill out or delete one.${plan === "free" ? ` Or upgrade to Plus in Settings: ${SETTINGS_PLAN_URL}` : ""}`,
  );
}

/** Reads the parts by groups, so that a large file never comes in one answer of the database. */
export async function readFile(db: D1Database, userId: string, file: SkillFile) {
  const parts: Uint8Array[] = [];
  let size = 0;
  for (let part = 0; part === 0 || part * PART < file.size; part += 3)
    for (const { data } of (
      await db
        .prepare(
          "SELECT data FROM file_parts WHERE userId=? AND digest=? AND part>=? AND part<? ORDER BY part",
        )
        .bind(userId, file.digest, part, part + 3)
        .all<{ data: string }>()
    ).results) {
      const bytes = Buffer.from(data, "base64");
      parts.push(bytes);
      size += bytes.length;
    }
  if (!parts.length || size !== file.size) return missing();
  return new Uint8Array(Buffer.concat(parts));
}

type Folder = { name: string; content: string; files: SkillFile[] };
/** Every file of these skills, small files read together. */
async function* folderEntries(db: D1Database, userId: string, skills: Folder[]) {
  for (const { name, content, files } of skills) {
    yield { path: `${name}/SKILL.md`, bytes: new TextEncoder().encode(content) };
    for (let i = 0; i < files.length;) {
      const group: SkillFile[] = [];
      let size = 0;
      while (i < files.length && files[i].size <= PART && size + files[i].size <= 4 * PART) {
        size += files[i].size;
        group.push(files[i++]);
      }
      if (!group.length) {
        const file = files[i++];
        yield { path: `${name}/${file.path}`, bytes: await readFile(db, userId, file) };
        continue;
      }
      const found = new Map(
        (
          await db
            .prepare(
              "SELECT digest,data FROM file_parts WHERE userId=? AND part=0 AND digest IN (SELECT value FROM json_each(?))",
            )
            .bind(userId, JSON.stringify(group.map((f) => f.digest)))
            .all<{ digest: string; data: string }>()
        ).results.map((row) => [row.digest, row.data]),
      );
      for (const file of group) {
        const data = found.get(file.digest);
        if (data === undefined) return missing();
        yield {
          path: `${name}/${file.path}`,
          bytes: new Uint8Array(Buffer.from(data, "base64")),
        };
      }
    }
  }
}
export const folderZip = (db: D1Database, userId: string, skills: Folder[]) =>
  zipStream(folderEntries(db, userId, skills));

const signingKey = (env: Pick<Env, "AUTH_SECRET">) =>
  crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(env.AUTH_SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
const signed = (payload: string) => new TextEncoder().encode("download:" + payload);

/** A link an AI can open without the user's session, for one version of one skill, for 10 minutes. */
export async function downloadLink(
  env: Pick<Env, "AUTH_SECRET" | "APP_ORIGIN">,
  userId: string,
  name: string,
  version: number,
) {
  const expiresAt = Date.now() + 600_000,
    payload = Buffer.from(JSON.stringify([userId, name, version, expiresAt])).toString("base64url"),
    mac = await crypto.subtle.sign("HMAC", await signingKey(env), signed(payload));
  return {
    zip: `${env.APP_ORIGIN}/api/download/${payload}.${Buffer.from(mac).toString("base64url")}`,
    expiresAt: new Date(expiresAt).toISOString(),
  };
}
export async function openDownload(env: Pick<Env, "AUTH_SECRET" | "DB">, token: string) {
  const [, payload, mac] = /^([\w-]{1,1000})\.([\w-]{43})$/.exec(token) ?? [];
  if (
    !payload ||
    !(await crypto.subtle.verify(
      "HMAC",
      await signingKey(env),
      Buffer.from(mac, "base64url"),
      signed(payload),
    ))
  )
    return missing();
  const [userId, name, version, expiresAt] = JSON.parse(
    Buffer.from(payload, "base64url").toString(),
  ) as [string, string, number, number];
  if (Date.now() > expiresAt) return missing();
  return { name, zip: folderZip(env.DB, userId, [await getSkill(env.DB, userId, name, version)]) };
}
