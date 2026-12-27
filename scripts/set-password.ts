import { execFileSync } from "node:child_process";
import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import { passwordSql } from "./password-sql";

const email = process.argv[2];
if (!email || process.argv.length !== 3) {
  console.error("Usage: npm run set-password:self-host -- you@example.com");
  process.exit(1);
}
const tty = process.stdin.isTTY;
if (tty) process.stdout.write("New password (8 to 128 characters): ");
const rl = createInterface({
  input: process.stdin,
  output: tty
    ? new Writable({
        write(_chunk, _encoding, callback) {
          callback();
        },
      })
    : undefined,
  terminal: tty,
});
const password = await new Promise<string>((resolve) => {
  rl.once("line", resolve);
  rl.once("close", () => resolve(""));
});
rl.close();
if (tty) process.stdout.write("\n");
let sql: string;
try {
  sql = await passwordSql(email, password);
} catch (error) {
  console.error((error as Error).message);
  process.exit(1);
}
let output: string;
try {
  output = execFileSync(
    process.execPath,
    [
      "node_modules/wrangler/bin/wrangler.js",
      "d1",
      "execute",
      "DB",
      "--remote",
      "-y",
      "--json",
      "-c",
      "wrangler.self-host.jsonc",
      "--command",
      sql,
    ],
    { stdio: ["ignore", "pipe", "inherit"], encoding: "utf8" },
  );
} catch (error) {
  const stdout = (error as { stdout?: string }).stdout;
  console.error("Could not change password with Wrangler.");
  // Never echo the statement: it holds the password hash.
  if (stdout && !stdout.includes("INSERT OR REPLACE")) console.error(stdout);
  process.exit(1);
}
try {
  const results = JSON.parse(output)[0].results;
  if (!Array.isArray(results)) throw new Error();
  if (!results.length) {
    console.error(`No account uses ${email}.`);
    process.exit(1);
  }
  console.log(
    `Password changed for ${email}. Every browser is signed out; connected AIs stay connected.`,
  );
} catch {
  console.error("Could not read Wrangler's response.");
  process.exit(1);
}
