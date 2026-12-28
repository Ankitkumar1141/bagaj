import { MAX_FILES, TOO_LARGE, ignored, readCapped, readZip } from "../../../worker/zip";
import { MAX_SKILLS, MAX_TEXT_BYTES } from "../../../worker/import-limits";

export type Found = {
  path: string;
  text: string | null;
  problem: string | null;
  files: string[];
  secrets: { line: number; kind: "key" | "password" }[];
};
type SourceFile = { path: string; size: number; read(): Promise<Uint8Array> };
class SourceError extends Error {}
const limit = 65536;
const skillPath = (path: string) => /(?:^|\/)skill\.md$/i.test(path);
const folder = (path: string) =>
  path.includes("/") ? path.slice(0, path.lastIndexOf("/") + 1) : "";

// Every repetition is bounded: these run on up to 5 MB of text nobody checked.
const KEY =
  /\bsk-[\w-]{20,}|\b(?:sk_live_|rk_live_|ghp_|gho_|ghs_|github_pat_|glpat-)[\w-]{10,}|\bAKIA[A-Z0-9]{16}\b|\bAIza[\w-]{30,}|\bxox[baprs]-[\w-]{10,}|\beyJ[\w-]{5,2000}\.[\w-]{5,4000}\.[\w-]{5,}|-----BEGIN [A-Z ]{0,30}PRIVATE KEY-----/;
const URL_PASSWORD = /\b[a-z][a-z0-9+.-]{0,20}:\/\/[^\s/:@]{1,200}:[^\s/@]{1,200}@/i;
const ASSIGNMENT =
  /(?:^|[^a-z])(password|passwd|pwd|mdp|mot de passe|api[ _-]?key|cl[ée][ _-]api|token|secret)["'*`]{0,3}\s{0,20}[:=][\s*`]*("[^"]*"|'[^']*'|[^\s,;]+)/i;
const PLACEHOLDER = /^(?:<|\$|\{\{|your[-_ ]|xxx|\*{3}|\.{3}|example|process\.env|os\.environ)/i;

/** Lines that look like a key or a password. The value itself is never returned. */
export function findSecrets(text: string): Found["secrets"] {
  return text.split(/\r?\n/).flatMap((line, i): Found["secrets"] => {
    if (KEY.test(line)) return [{ line: i + 1, kind: "key" }];
    if (URL_PASSWORD.test(line)) return [{ line: i + 1, kind: "password" }];
    const [, label, raw] = ASSIGNMENT.exec(line) ?? [];
    if (!raw) return [];
    const quoted = /^["']/.test(raw),
      value = quoted ? raw.slice(1, -1) : raw;
    if (!value || PLACEHOLDER.test(value)) return [];
    if (!quoted && (value.length < 6 || !/\d/.test(value))) return [];
    return [{ line: i + 1, kind: /^(?:p|m)/i.test(label) ? "password" : "key" }];
  });
}
const EMAIL = /(?<![\w.+-])[\w.+-]{1,64}@((?:[a-z0-9-]{1,63}\.){1,8}[a-z]{2,24})/gi;
const EXAMPLE_DOMAIN = /(?:^|\.)example\.(?:com|org|net)$|\.(?:example|test|invalid)$/i;
// International, French (one same separator throughout) and US ways of writing a number.
const PHONE = [
  /(?<![\w+])\+\d{1,3}(?:[ .-]?\(0\))?(?:[ .-]?\d){6,14}(?!\w)/g,
  /(?<![\w.,+-])0[1-9](?:([ .-])\d\d(?:\1\d\d){3}|\d{8})(?!\w|[.,-]\d)/g,
  /(?<![\w.+-])(?:\(\d{3}\) ?\d{3}[ .-]|\d{3}([.-])\d{3}\1)\d{4}(?!\w|[.-]\d)/g,
];

/** Lines that hold an email address or a phone number. */
export function findContacts(text: string): { line: number; kind: "email" | "phone" }[] {
  return text.split(/\r?\n/).flatMap((line, i) => {
    const found: { line: number; kind: "email" | "phone" }[] = [];
    if ([...line.matchAll(EMAIL)].some(([, domain]) => !EXAMPLE_DOMAIN.test(domain)))
      found.push({ line: i + 1, kind: "email" });
    const digits = (value: string) => value.replace(/\D/g, "").length;
    if (PHONE.some((way) => line.match(way)?.some((n) => digits(n) >= 9 && digits(n) <= 15)))
      found.push({ line: i + 1, kind: "phone" });
    return found;
  });
}

// Not U+200C, U+200D or U+FE00 to U+FE0F: emoji and several scripts need them.
const HIDDEN =
  /[\u00ad\u061c\u200b\u200e\u200f\u202a-\u202e\u2060-\u2064\u2066-\u2069\u3164\ufeff\u{e0000}-\u{e007f}\u{e0100}-\u{e01ef}]/gu;

/** The text with its invisible characters written out, for reading only: they can carry instructions. */
export const visible = (text: string) =>
  text.replace(
    HIDDEN,
    (c) => `[U+${c.codePointAt(0)!.toString(16).toUpperCase().padStart(4, "0")}]`,
  );

async function readSkill(file: SourceFile): Promise<Pick<Found, "text" | "problem" | "secrets">> {
  const refuse = (problem: string) => ({ text: null, problem, secrets: [] });
  if (file.size > limit) return refuse(TOO_LARGE);
  let bytes: Uint8Array;
  try {
    bytes = await file.read();
  } catch (e) {
    if (e instanceof SourceError) throw e;
    return refuse(e instanceof Error && e.name === "Error" ? e.message : "This file is corrupted.");
  }
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return { text, problem: null, secrets: findSecrets(text) };
  } catch {
    return refuse("Not a UTF-8 text.");
  }
}
async function collect(files: SourceFile[]): Promise<Found[]> {
  const skills = files.filter((f) => skillPath(f.path));
  if (!skills.length) throw new Error("No SKILL.md file was found.");
  if (skills.length > MAX_SKILLS)
    throw new Error("This source holds more than 500 skills. Import a smaller folder.");
  // Each other file belongs to the closest skill folder above it.
  const neighbours = new Map<string, string[]>(skills.map((f) => [folder(f.path), []]));
  for (const { path } of files) {
    if (skillPath(path)) continue;
    let dir = folder(path);
    while (dir && !neighbours.has(dir)) dir = folder(dir.slice(0, -1));
    neighbours.get(dir)?.push(path.slice(dir.length));
  }
  const found: Found[] = new Array(skills.length);
  let next = 0,
    total = 0;
  async function run() {
    while (next < skills.length) {
      const i = next++,
        read = await readSkill(skills[i]);
      total += read.text === null ? 0 : new TextEncoder().encode(read.text).length;
      if (total > MAX_TEXT_BYTES)
        throw new Error("The skill texts are larger than 5 MB. Import a smaller folder.");
      found[i] = { path: skills[i].path, files: neighbours.get(folder(skills[i].path))!, ...read };
    }
  }
  await Promise.all(Array.from({ length: 8 }, run));
  return found;
}
export async function readZipFile(file: Blob) {
  if (file.size > 20 * 1024 * 1024) throw new Error("This ZIP is larger than 20 MB.");
  return collect(
    readZip(new Uint8Array(await file.arrayBuffer())).map((entry) => ({
      path: entry.path,
      size: entry.size,
      read: () => entry.read(limit),
    })),
  );
}
export async function readFolder(files: Iterable<File>) {
  const sources: SourceFile[] = [];
  for (const file of files) {
    const path = file.webkitRelativePath || file.name;
    if (ignored(path)) continue;
    if (sources.length >= MAX_FILES)
      throw new Error("This folder holds more than 5,000 files. Choose the one with your skills.");
    sources.push({
      path,
      size: file.size,
      read: async () => new Uint8Array(await file.arrayBuffer()),
    });
  }
  return collect(sources);
}
const invalidGitHub =
  "Enter the address of a public GitHub repository, for example https://github.com/anthropics/skills.";
export async function readGitHub(input: string): Promise<{ label: string; found: Found[] }> {
  let parts: string[];
  const value = input.trim();
  if (
    /(?:^|\/)(?:\.{1,2}|%2e(?:%2e|\.)?|\.%2e)(?:\/|$)/i.test(value) ||
    /[\\\x00-\x1f\x7f]/.test(value)
  )
    throw new Error(invalidGitHub);
  if (/^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/.test(value)) parts = value.split("/");
  else {
    let url: URL;
    try {
      url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `https://${value}`);
    } catch {
      throw new Error(invalidGitHub);
    }
    if (
      url.protocol !== "https:" ||
      !["github.com", "www.github.com"].includes(url.hostname) ||
      url.username ||
      url.password ||
      url.port
    )
      throw new Error(invalidGitHub);
    try {
      parts = url.pathname.split("/").filter(Boolean).map(decodeURIComponent);
    } catch {
      throw new Error(invalidGitHub);
    }
  }
  const [owner, repoRaw, type, ref, ...rest] = parts,
    repo = repoRaw?.replace(/\.git$/, "");
  if (
    !owner ||
    !/^[A-Za-z0-9-]+$/.test(owner) ||
    !repo ||
    !/^[A-Za-z0-9._-]+$/.test(repo) ||
    repo === "." ||
    repo === ".." ||
    (type && !["tree", "blob"].includes(type)) ||
    (type && !ref) ||
    rest.some((s) => !s || s === "." || s === "..") ||
    (type === "blob" && !skillPath(rest.join("/")))
  )
    throw new Error(invalidGitHub);
  // shortcut: branch names containing a slash are not recognised; use a ZIP for those branches.
  const branch = ref || "HEAD",
    label = `${owner}/${repo}`,
    enc = encodeURIComponent;
  async function get(url: string) {
    const response = await fetch(url, {
      credentials: "omit",
      referrerPolicy: "no-referrer",
    }).catch(() => {
      throw new SourceError("GitHub could not be reached. Try again or import a ZIP.");
    });
    if (response.url) {
      const result = new URL(response.url);
      if (
        result.protocol !== "https:" ||
        !["api.github.com", "raw.githubusercontent.com"].includes(result.hostname) ||
        result.port ||
        result.username ||
        result.password
      )
        throw new SourceError("GitHub redirected to an unsafe address.");
    }
    if (response.status === 404)
      throw new SourceError(
        `${label} was not found, or private. Download it as a ZIP and import the ZIP.`,
      );
    if (response.status === 403 || response.status === 429)
      throw new SourceError(
        "GitHub limits anonymous reads to 60 an hour. Try later or import the ZIP from GitHub.",
      );
    if (!response.ok) throw new Error("GitHub could not be read. Try again or import the ZIP.");
    return response;
  }
  const tree = (await (
    await get(
      `https://api.github.com/repos/${enc(owner)}/${enc(repo)}/git/trees/${enc(branch)}?recursive=1`,
    )
  ).json()) as {
    truncated?: boolean;
    tree?: { type: string; mode: string; path: string; size?: number }[];
  };
  if (tree.truncated)
    throw new Error(
      "This repository is too large to list. Download its skills folder and import that folder.",
    );
  if (!Array.isArray(tree.tree)) throw new Error("GitHub returned an invalid tree.");
  const prefix = rest.join("/");
  const files = tree.tree
    .filter(
      (entry) =>
        entry.type === "blob" &&
        entry.mode !== "120000" &&
        (type === "blob"
          ? entry.path === prefix || entry.path.startsWith(folder(prefix))
          : !prefix || entry.path.startsWith(prefix + "/")) &&
        !ignored(entry.path),
    )
    .map((entry) => ({
      path: entry.path,
      size: entry.size ?? 0,
      read: async () => {
        const response = await get(
          `https://raw.githubusercontent.com/${enc(owner)}/${enc(repo)}/${enc(branch)}/${entry.path.split("/").map(enc).join("/")}`,
        );
        if (!response.body) throw new Error("Could not read this file.");
        return readCapped(response.body, limit);
      },
    }));
  return { label, found: await collect(files) };
}
