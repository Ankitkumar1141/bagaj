export const MAX_SKILLS = 500;
export const MAX_TEXT_BYTES = 5 * 1024 * 1024;
export const MAX_FILE = 10 * 1024 * 1024;
export const MAX_SKILL_FILES = 511;
export const MAX_SKILL_BYTES = 16 * 1024 * 1024;
export const MAX_ZIP = 50 * 1024 * 1024;
export const MAX_SOURCE_BYTES = 100 * 1024 * 1024;
/** The ZIP of one skill: its files, and room for their names when nothing compresses. */
export const MAX_UPLOAD = MAX_SKILL_BYTES + 1024 * 1024;
