CREATE TABLE shares(token TEXT PRIMARY KEY NOT NULL, userId TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE, createdAt INTEGER NOT NULL);
-- statement-breakpoint
CREATE INDEX shares_user ON shares(userId);
-- statement-breakpoint
CREATE TABLE share_skills(token TEXT NOT NULL REFERENCES shares(token) ON DELETE CASCADE, skillId TEXT NOT NULL, version INTEGER NOT NULL, PRIMARY KEY(token, skillId), FOREIGN KEY(skillId, version) REFERENCES skill_versions(skillId, version) ON DELETE CASCADE);
-- statement-breakpoint
CREATE INDEX share_skills_version ON share_skills(skillId, version);
