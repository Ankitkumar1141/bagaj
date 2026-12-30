import { DomainError } from "./skills";
import { readFile, type SkillFile } from "./files";
import { mint } from "./oauth";
import { MAX_SKILLS, MAX_TEXT_BYTES } from "./import-limits";
import { FRONT_MATTER, frontValue } from "./frontmatter";

const missing = (): never => {
  throw new DomainError(404, "not_found", "This link does not exist or was revoked.");
};
const limit = (): never => {
  throw new DomainError(
    409,
    "limit_reached",
    "You have 100 active links. Revoke one to create another.",
  );
};

export async function createShare(db: D1Database, userId: string, skills: unknown) {
  if (!Array.isArray(skills) || !skills.length)
    throw new DomainError(400, "invalid_request", "Select at least one skill.");
  if (skills.length > MAX_SKILLS) throw new DomainError(413, "too_large", "Too many skills.");
  if (
    skills.some(
      (s) =>
        !s ||
        typeof s !== "object" ||
        typeof s.name !== "string" ||
        !Number.isSafeInteger(s.version) ||
        s.version < 1,
    ) ||
    new Set(skills.map((s) => s.name)).size !== skills.length
  )
    throw new DomainError(400, "invalid_request", "Invalid skill selection.");
  const selected = JSON.stringify(skills);
  const rows = (
    await db
      .prepare(
        "SELECT s.name,s.version,length(CAST(s.content AS BLOB)) AS bytes FROM skills s JOIN json_each(?) j ON s.name=json_extract(j.value,'$.name') AND s.version=json_extract(j.value,'$.version') WHERE s.userId=? ORDER BY s.name",
      )
      .bind(selected, userId)
      .all<{ name: string; version: number; bytes: number }>()
  ).results;
  const found = new Set(rows.map((s) => s.name));
  const changed = skills.filter((s) => !found.has(s.name)).map((s) => s.name);
  if (changed.length)
    throw new DomainError(
      409,
      "conflict",
      `These skills changed since the preview: ${changed.join(", ")}. Nothing was shared.`,
      changed,
    );
  if (rows.reduce((n, s) => n + s.bytes, 0) > MAX_TEXT_BYTES)
    throw new DomainError(413, "too_large", "Skill texts are too large.");
  const token = mint(),
    createdAt = Date.now();
  const result = await db.batch([
    db
      .prepare(
        "INSERT INTO shares(token,userId,createdAt) SELECT ?,?,? WHERE (SELECT COUNT(*) FROM shares sh WHERE sh.userId=? AND EXISTS (SELECT 1 FROM share_skills ss WHERE ss.token=sh.token)) < 100",
      )
      .bind(token, userId, createdAt, userId),
    db
      .prepare(
        "INSERT INTO share_skills(token,skillId,version) SELECT ?,s.id,s.version FROM skills s JOIN json_each(?) j ON s.name=json_extract(j.value,'$.name') AND s.version=json_extract(j.value,'$.version') WHERE s.userId=? AND EXISTS (SELECT 1 FROM shares WHERE token=?)",
      )
      .bind(token, selected, userId, token),
  ]);
  if (!result[0].meta.changes) return limit();
  const inserted = (
    await db
      .prepare(
        "SELECT s.name,ss.version FROM share_skills ss JOIN skills s ON s.id=ss.skillId WHERE ss.token=? ORDER BY s.name",
      )
      .bind(token)
      .all<{ name: string; version: number }>()
  ).results;
  return { token, createdAt, skills: inserted };
}

export async function listShares(db: D1Database, userId: string) {
  const rows = (
    await db
      .prepare(
        "SELECT sh.token,sh.createdAt,s.name,ss.version FROM shares sh JOIN share_skills ss ON ss.token=sh.token JOIN skills s ON s.id=ss.skillId WHERE sh.userId=? ORDER BY sh.createdAt DESC,sh.rowid DESC,s.name",
      )
      .bind(userId)
      .all<{ token: string; createdAt: number; name: string; version: number }>()
  ).results;
  const shares: {
    token: string;
    createdAt: number;
    skills: { name: string; version: number }[];
  }[] = [];
  for (const row of rows) {
    if (!shares.length || shares[shares.length - 1].token !== row.token)
      shares.push({ token: row.token, createdAt: row.createdAt, skills: [] });
    shares[shares.length - 1].skills.push({ name: row.name, version: row.version });
  }
  return shares;
}

export async function revokeShare(db: D1Database, userId: string, token: string) {
  const result = await db
    .prepare("DELETE FROM shares WHERE token=? AND userId=?")
    .bind(token, userId)
    .run();
  if (!result.meta.changes) return missing();
}

export async function readShare(db: D1Database, token: string) {
  if (!/^[\w-]{43}$/.test(token)) return missing();
  const rows = (
    await db
      .prepare(
        "SELECT s.name,v.content,v.files FROM share_skills ss JOIN skills s ON s.id=ss.skillId JOIN skill_versions v ON v.skillId=ss.skillId AND v.version=ss.version WHERE ss.token=? ORDER BY s.name",
      )
      .bind(token)
      .all<{ name: string; content: string; files: string }>()
  ).results;
  if (!rows.length) return missing();
  return {
    skills: rows.map(({ name, content, files }) => ({
      name,
      description: frontValue(content.match(FRONT_MATTER)?.[1] ?? "", "description"),
      content,
      files: JSON.parse(files) as SkillFile[],
    })),
  };
}

export async function readSharedFile(
  db: D1Database,
  token: string,
  skill: string | null,
  path: string | null,
) {
  const row = await db
    .prepare(
      "SELECT s.userId,v.files FROM share_skills ss JOIN skills s ON s.id=ss.skillId JOIN skill_versions v ON v.skillId=ss.skillId AND v.version=ss.version WHERE ss.token=? AND s.name=?",
    )
    .bind(token, skill)
    .first<{ userId: string; files: string }>();
  const file = row && (JSON.parse(row.files) as SkillFile[]).find((f) => f.path === path);
  if (!file) return missing();
  return readFile(db, row.userId, file);
}
