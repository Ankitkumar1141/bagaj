ALTER TABLE skill_versions ADD COLUMN files TEXT NOT NULL DEFAULT '[]';
-- statement-breakpoint
CREATE TABLE files(userId TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE, digest TEXT NOT NULL, size INTEGER NOT NULL, run INTEGER NOT NULL, createdAt INTEGER NOT NULL, PRIMARY KEY(userId,digest));
-- statement-breakpoint
CREATE TABLE file_parts(userId TEXT NOT NULL, digest TEXT NOT NULL, part INTEGER NOT NULL, data TEXT NOT NULL, PRIMARY KEY(userId,digest,part), FOREIGN KEY(userId,digest) REFERENCES files(userId,digest) ON DELETE CASCADE);
