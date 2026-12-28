CREATE TABLE skill_tests (skillId TEXT NOT NULL REFERENCES skills(id) ON DELETE CASCADE, number INTEGER NOT NULL, situation TEXT NOT NULL, expected TEXT NOT NULL, createdAt INTEGER NOT NULL, PRIMARY KEY(skillId, number));
-- statement-breakpoint
CREATE TABLE skill_test_results (skillId TEXT NOT NULL, number INTEGER NOT NULL, version INTEGER NOT NULL, passed INTEGER NOT NULL CHECK(passed IN (0,1)), tool TEXT NOT NULL, checkedAt INTEGER NOT NULL, PRIMARY KEY(skillId, number, version), FOREIGN KEY(skillId, number) REFERENCES skill_tests(skillId, number) ON DELETE CASCADE);
