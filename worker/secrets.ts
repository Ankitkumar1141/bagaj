// Shared with the browser: no server import here.

export type Secret = { line: number; kind: "key" | "password" };
/** Larger files are not searched for keys, passwords or contacts. */
export const MAX_SCAN = 1024 * 1024;

// Every repetition is bounded: these run on up to 5 MB of text nobody checked.
const KEY =
  /\bsk-[\w-]{20,}|\b(?:sk_live_|rk_live_|ghp_|gho_|ghs_|github_pat_|glpat-)[\w-]{10,}|\bAKIA[A-Z0-9]{16}\b|\bAIza[\w-]{30,}|\bxox[baprs]-[\w-]{10,}|(?<![\w-])eyJ[\w-]{5,2000}\.[\w-]{5,4000}\.[\w-]{5,}|-----BEGIN [A-Z ]{0,30}PRIVATE KEY-----/;
const URL_PASSWORD = /\b[a-z][a-z0-9+.-]{0,20}:\/\/[^\s/:@]{1,200}:[^\s/@]{1,200}@/i;
const ASSIGNMENT =
  /(?:^|[^a-z])(password|passwd|pwd|mdp|mot de passe|api[ _-]?key|cl[ée][ _-]api|token|secret)["'*`]{0,3}\s{0,20}[:=][\s*`]*("[^"]*"|'[^']*'|[^\s,;]+)/i;
const PLACEHOLDER = /^(?:<|\$|\{\{|your[-_ ]|xxx|\*{3}|\.{3}|example|process\.env|os\.environ)/i;

/** Lines that look like a key or a password. The value itself is never returned. */
export function findSecrets(text: string): Secret[] {
  return text.split(/\r?\n/).flatMap((line, i): Secret[] => {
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

/** The content of a text file; null when it is not one. */
export function textOf(bytes: Uint8Array) {
  if (bytes.includes(0)) return null;
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}
