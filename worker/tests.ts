import { DomainError, getSkill } from "./skills";

export const testLimit = () =>
  new DomainError(
    409,
    "limit_reached",
    "This skill already holds 30 tests. Save the correction without a test, then ask the user which test to delete on the skill's page.",
  );
export function parseTest(value: unknown) {
  const v = value as { situation?: unknown; expected?: unknown } | null;
  const parse = (s: unknown) => {
    if (
      typeof s !== "string" ||
      /[\0\p{Surrogate}]/u.test(s) ||
      !s.trim() ||
      [...s.trim()].length > 500
    )
      throw new DomainError(
        400,
        "invalid_request",
        "Situation and expected must be text of 1 to 500 characters.",
      );
    return s.trim();
  };
  return { situation: parse(v?.situation), expected: parse(v?.expected) };
}
export async function getTests(db: D1Database, userId: string, name: string) {
  await getSkill(db, userId, name);
  const tests = (
    await db
      .prepare(
        "SELECT t.number,t.situation,t.expected,t.createdAt FROM skill_tests t JOIN skills s ON s.id=t.skillId WHERE s.userId=? AND s.name=? ORDER BY t.number",
      )
      .bind(userId, name)
      .all<{ number: number; situation: string; expected: string; createdAt: number }>()
  ).results;
  const rows = (
    await db
      .prepare(
        "SELECT r.number,r.version,r.passed,r.tool,r.checkedAt FROM skill_test_results r JOIN skills s ON s.id=r.skillId WHERE s.userId=? AND s.name=? ORDER BY r.version DESC",
      )
      .bind(userId, name)
      .all<{ number: number; version: number; passed: number; tool: string; checkedAt: number }>()
  ).results;
  return tests.map((t) => ({
    ...t,
    results: rows
      .filter((r) => r.number === t.number)
      .map(({ number, passed, ...r }) => ({ ...r, passed: Boolean(passed) })),
  }));
}
export async function addTest(
  db: D1Database,
  userId: string,
  name: string,
  test: ReturnType<typeof parseTest>,
) {
  const write = await db
    .prepare(
      "INSERT INTO skill_tests(skillId,number,situation,expected,createdAt) SELECT s.id,COALESCE((SELECT MAX(number) FROM skill_tests WHERE skillId=s.id),0)+1,?,?,? FROM skills s WHERE s.userId=? AND s.name=? AND (SELECT COUNT(*) FROM skill_tests WHERE skillId=s.id)<30 AND NOT EXISTS (SELECT 1 FROM skill_tests WHERE skillId=s.id AND situation=? AND expected=?)",
    )
    .bind(test.situation, test.expected, Date.now(), userId, name, test.situation, test.expected)
    .run();
  const tests = await getTests(db, userId, name);
  const found = tests.find((t) => t.situation === test.situation && t.expected === test.expected);
  if (!found) throw testLimit();
  return { number: found.number, added: write.meta.changes === 1 };
}
export async function recordResults(
  db: D1Database,
  userId: string,
  name: string,
  version: number,
  results: { test: number; passed: boolean }[],
  tool: string,
) {
  const skill = await getSkill(db, userId, name);
  if (!Number.isSafeInteger(version) || version < 1 || version > skill.version)
    throw new DomainError(400, "invalid_request", "Invalid skill version.");
  const tests = await getTests(db, userId, name);
  const missing = results.filter((r) => !tests.some((t) => t.number === r.test)).map((r) => r.test);
  if (missing.length)
    throw new DomainError(404, "not_found", `Tests not found: ${missing.join(", ")}.`);
  if (results.length)
    await db.batch(
      results.map((r) =>
        db
          .prepare(
            "INSERT INTO skill_test_results(skillId,number,version,passed,tool,checkedAt) SELECT s.id,?,?,?,?,? FROM skills s JOIN skill_tests t ON t.skillId=s.id AND t.number=? WHERE s.userId=? AND s.name=? ON CONFLICT(skillId,number,version) DO UPDATE SET passed=excluded.passed,tool=excluded.tool,checkedAt=excluded.checkedAt",
          )
          .bind(r.test, version, r.passed ? 1 : 0, tool, Date.now(), r.test, userId, name),
      ),
    );
}
export async function deleteTest(db: D1Database, userId: string, name: string, number: number) {
  const r = await db
    .prepare(
      "DELETE FROM skill_tests WHERE number=? AND skillId=(SELECT id FROM skills WHERE userId=? AND name=?)",
    )
    .bind(number, userId, name)
    .run();
  if (!r.meta.changes) throw new DomainError(404, "not_found", "Test not found.");
}
