-- One link per skill: asking for a new one cancels the one before.
CREATE TABLE skill_uploads(skillId TEXT PRIMARY KEY REFERENCES skills(id) ON DELETE CASCADE, tokenHash TEXT NOT NULL UNIQUE, version INTEGER NOT NULL, note TEXT, secretsConfirmed INTEGER NOT NULL, expiresAt INTEGER NOT NULL);
