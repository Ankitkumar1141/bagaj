import { randomBytes } from "node:crypto";
import { inflateRawSync } from "node:zlib";
import type { Env } from "./index";
import { fileChanges, parseFiles, saveFiles, sha256, type SkillFile } from "./files";
import { importSkills } from "./import";
import { MAX_FILE, MAX_SKILL_BYTES, MAX_SKILL_FILES, MAX_UPLOAD } from "./import-limits";
import { MAX_SCAN, findSecrets, textOf } from "./secrets";
import { CURRENT, DomainError, getSkill, getVersion, parseSkill } from "./skills";
import { getTests } from "./tests";
import { readCapped, readZip, tooLarge, type ZipEntry } from "./zip";

const hash = (token: string) => sha256(new TextEncoder().encode(token));
const refuse = (message: string, status = 400, code = "invalid_request"): never => {
  throw new DomainError(status, code, `Nothing was saved. ${message}`);
};
const changed = (name: string, now: number, from: number) =>
  refuse(
    `${name} is at v${now} in Bagaj and your copy comes from v${from}. Get v${now} with get_skill_files, make your change in that copy, tell the user what v${now} already changed, then call save_skill_files with version ${now}.`,
    409,
    "conflict",
  );

/** A link that saves one new version of one skill, once, within 10 minutes. */
export async function uploadLink(
  env: Pick<Env, "DB" | "APP_ORIGIN">,
  userId: string,
  name: string,
  version: number,
  note: string | undefined,
  secretsConfirmed: boolean,
) {
  if (note !== undefined && note.length > 200) refuse("The note holds 200 characters at most.");
  const token = randomBytes(32).toString("base64url"),
    expiresAt = Date.now() + 600_000;
  const { meta } = await env.DB.prepare(
    "INSERT INTO skill_uploads(skillId,tokenHash,version,note,secretsConfirmed,expiresAt) SELECT id,?,version,?,?,? FROM skills WHERE userId=? AND name=? AND version=? ON CONFLICT(skillId) DO UPDATE SET tokenHash=excluded.tokenHash,version=excluded.version,note=excluded.note,secretsConfirmed=excluded.secretsConfirmed,expiresAt=excluded.expiresAt",
  )
    .bind(
      await hash(token),
      note ?? null,
      secretsConfirmed ? 1 : 0,
      expiresAt,
      userId,
      name,
      version,
    )
    .run();
  if (!meta.changes) changed(name, (await getSkill(env.DB, userId, name)).version, version);
  return {
    upload: `${env.APP_ORIGIN}/api/upload/${token}`,
    expiresAt: new Date(expiresAt).toISOString(),
  };
}
export const dropUploadLinks = (db: D1Database, userId: string) =>
  db
    .prepare("DELETE FROM skill_uploads WHERE skillId IN (SELECT id FROM skills WHERE userId=?)")
    .bind(userId);

async function read(entry: ZipEntry, limit: number) {
  try {
    return (await entry.read(limit)) as Uint8Array<ArrayBuffer>;
  } catch (e) {
    return refuse(`${entry.path.slice(0, 100)}: ${e instanceof Error ? e.message : "corrupted."}`);
  }
}

/** Reads the ZIP of a skill's folder. Nothing is left out in silence: one bad file refuses the whole. */
async function readFolder(zip: Uint8Array) {
  let entries: ZipEntry[] = [];
  try {
    entries = readZip(zip, (data, limit) => {
      try {
        // Older workerd refuses a valid file when the cap is its exact size; readZip checks the size itself.
        return new Uint8Array(inflateRawSync(data, { maxOutputLength: limit + 65536 }));
      } catch (e) {
        throw new Error(e instanceof RangeError ? tooLarge(limit) : "This ZIP entry is corrupted.");
      }
    });
  } catch (e) {
    refuse(e instanceof Error ? e.message : "This ZIP is invalid.");
  }
  const main =
    entries.find((e) => /^skill\.md$/i.test(e.path)) ??
    entries.find((e) => /^[^/]+\/skill\.md$/i.test(e.path));
  if (!main) return refuse("The ZIP must hold the folder of the skill, with its SKILL.md.");
  const root = main.path.slice(0, main.path.lastIndexOf("/") + 1),
    others = entries.filter((e) => e !== main);
  for (const { path, link, size } of [main, ...others]) {
    const shown = path.slice(0, 100);
    if (!path.startsWith(root)) refuse(`${shown} is outside the folder of the skill.`);
    if (link) refuse(`${shown} is a symbolic link: put the file itself in the folder.`);
    if (size > MAX_FILE) refuse(`${shown}: a file must be 10 MB or smaller.`, 413, "too_large");
  }
  if (others.length > MAX_SKILL_FILES) refuse("A skill holds 512 files at most.", 413, "too_large");
  if (entries.reduce((n, e) => n + e.size, 0) > MAX_SKILL_BYTES)
    refuse("A skill holds 16 MB at most.", 413, "too_large");
  const text = textOf(await read(main, 65536));
  if (text === null) return refuse("SKILL.md is not a UTF-8 text.");
  const files: { path: string; digest: string; bytes: Uint8Array<ArrayBuffer> }[] = [];
  for (const entry of others) {
    // Never more than the ZIP announced: the total above stays true.
    const bytes = await read(entry, entry.size);
    files.push({ path: entry.path.slice(root.length), digest: await sha256(bytes), bytes });
  }
  return { text, files };
}

/** Lines that look like a key or a password, in what this version brings. */
function secretsIn(
  folder: Awaited<ReturnType<typeof readFolder>>,
  before: { content: string; files: SkillFile[] },
) {
  const known = new Set(before.files.map((f) => f.digest)),
    lines = new Set(before.content.split(/\r?\n/)),
    text = folder.text.split(/\r?\n/);
  return [
    ...findSecrets(folder.text)
      .filter(({ line }) => !lines.has(text[line - 1]))
      .map(({ line }) => `SKILL.md line ${line}`),
    ...folder.files
      .filter((f) => !known.has(f.digest) && f.bytes.length <= MAX_SCAN)
      .flatMap((f) =>
        findSecrets(textOf(f.bytes) ?? "").map(({ line }) => `${f.path} line ${line}`),
      ),
  ];
}

export async function saveUpload(
  env: Pick<Env, "DB" | "SELF_HOSTED" | "APP_ORIGIN">,
  token: string,
  request: Request,
) {
  const db = env.DB;
  const tokenHash = await hash(token),
    drop = () => db.prepare("DELETE FROM skill_uploads WHERE tokenHash=?").bind(tokenHash).run();
  // The body is read only for a live link, and the link must still be live once it is read.
  const live = await db
    .prepare("SELECT 1 FROM skill_uploads WHERE tokenHash=? AND expiresAt>=?")
    .bind(tokenHash, Date.now())
    .first();
  const zip = live
    ? await readCapped(request.body ?? new Blob([]).stream(), MAX_UPLOAD).catch(async () => {
        await drop();
        return refuse(
          "The ZIP is larger than 17 MB. A skill holds 16 MB at most.",
          413,
          "too_large",
        );
      })
    : new Uint8Array();
  // Used from now on, whatever the outcome.
  const link = await db
    .prepare(
      "DELETE FROM skill_uploads WHERE tokenHash=? RETURNING skillId,version,note,secretsConfirmed,expiresAt",
    )
    .bind(tokenHash)
    .first<{
      skillId: string;
      version: number;
      note: string | null;
      secretsConfirmed: number;
      expiresAt: number;
    }>();
  if (!link || Date.now() > link.expiresAt)
    return refuse(
      "This link was already used, has expired or was replaced by a newer one. Call save_skill_files again.",
      404,
      "not_found",
    );
  const row = await db.prepare(`${CURRENT} WHERE s.id=?`).bind(link.skillId).first<{
    userId: string;
    name: string;
    content: string;
    version: number;
    files: string;
  }>();
  if (!row) return refuse("This skill was deleted.", 404, "not_found");
  const { userId, name } = row,
    before = { content: row.content, files: JSON.parse(row.files) as SkillFile[] };
  if (row.version !== link.version) return changed(name, row.version, link.version);
  const folder = await readFolder(zip);
  // Checked before a single file is kept.
  try {
    parseSkill(name, folder.text);
    parseFiles(folder.files);
  } catch (e) {
    if (e instanceof DomainError) return refuse(e.message, e.status, e.code);
    throw e;
  }
  const secrets = link.secretsConfirmed ? [] : secretsIn(folder, before);
  if (secrets.length)
    return refuse(
      `These lines look like a key or a password: ${secrets.slice(0, 20).join(", ")}${secrets.length > 20 ? ` and ${secrets.length - 20} more` : ""}. Take them out of the folder. If the user looks at them and says that they are not secret, call save_skill_files again with secretsConfirmed true.`,
      409,
      "possible_secret",
    );
  await saveFiles(
    env,
    userId,
    folder.files.map((f) => f.bytes),
    "mcp",
  );
  const { updated } = await importSkills(
    env,
    userId,
    [
      {
        name,
        content: folder.text,
        version: link.version,
        files: folder.files.map(({ path, digest }) => ({ path, digest })),
      },
    ],
    link.note ?? undefined,
    { skillId: link.skillId },
  );
  const url = `${env.APP_ORIGIN}/skills/${encodeURIComponent(name)}`;
  if (!updated)
    return {
      userId,
      changed: false,
      version: link.version,
      files: [],
      url,
      message: `No change: Bagaj already has this folder as ${name} v${link.version}. ${url}`,
    };
  const version = link.version + 1,
    files = fileChanges(before.files, folder.files),
    diff = folder.text === before.content ? "" : (await getVersion(db, userId, name, version)).diff,
    removed = files.filter((f) => f.change === "removed").map((f) => f.path),
    tests = diff ? (await getTests(db, userId, name)).length : 0;
  return {
    userId,
    changed: true,
    version,
    files,
    diff,
    url,
    message: [
      `Saved ${name} v${version}. Tell the user the version number, which files changed${diff ? ", the diff of the text in a diff code block" : ""} and this link: ${url}`,
      removed.length &&
        `This version no longer has ${removed.slice(0, 20).join(", ")}${removed.length > 20 ? ` and ${removed.length - 20} more` : ""}. If the user did not ask for that, say so: v${link.version} still has them and can be restored at ${url}?tab=history.`,
      tests &&
        `This skill has ${tests} ${tests === 1 ? "test" : "tests"} from earlier corrections, and its text changed. Before your final message, replay them: call skill_test with step \`start\` and name \`${name}\`.`,
    ]
      .filter(Boolean)
      .join(" "),
  };
}
