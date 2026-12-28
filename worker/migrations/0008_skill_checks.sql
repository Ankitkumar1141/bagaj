CREATE TABLE skill_checks (id TEXT PRIMARY KEY NOT NULL, skillId TEXT NOT NULL REFERENCES skills(id) ON DELETE CASCADE, version INTEGER, skillIsA INTEGER CHECK(skillIsA IN (0,1)), tool TEXT NOT NULL, result TEXT CHECK(result IN ('helps','no_difference','worse')), createdAt INTEGER NOT NULL, checkedAt INTEGER);
-- statement-breakpoint
CREATE INDEX skill_checks_skill ON skill_checks(skillId);
