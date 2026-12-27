import { existsSync } from "node:fs";
import { join } from "node:path";
import { askPassword } from "../scripts/ask-password";
import { passwordSql } from "../scripts/password-sql";
import { openDatabase } from "./database";

const email = process.argv[2];
if (!email || process.argv.length !== 3) {
  console.error("Usage: node dist-server/set-password.js you@example.com");
  process.exit(1);
}
const dir = process.env.DATA_DIR || "/data";
if (!existsSync(join(dir, "bagaj.db"))) {
  console.error(`No Bagaj database in ${dir}. Start Bagaj once first.`);
  process.exit(1);
}
let sql: string;
try {
  sql = await passwordSql(email, await askPassword());
} catch (error) {
  console.error((error as Error).message);
  process.exit(1);
}
const db = openDatabase(dir);
try {
  const [insert, remove] = sql.split("\n");
  db.exec("BEGIN IMMEDIATE");
  const rows = db.prepare(insert).all();
  db.prepare(remove).run();
  db.exec("COMMIT");
  if (!rows.length) {
    console.error(`No account uses ${email}.`);
    process.exitCode = 1;
  } else
    console.log(
      `Password changed for ${email}. Every browser is signed out; connected AIs stay connected.`,
    );
} catch (error) {
  if (db.isTransaction) db.exec("ROLLBACK");
  console.error(`Could not change the password: ${(error as Error).message}`);
  process.exitCode = 1;
} finally {
  db.close();
}
