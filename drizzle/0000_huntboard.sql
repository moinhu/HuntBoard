CREATE TABLE huntboard_jobs (
  id TEXT PRIMARY KEY NOT NULL,
  revision INTEGER NOT NULL,
  record TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE huntboard_profile (
  id TEXT PRIMARY KEY NOT NULL,
  revision INTEGER NOT NULL,
  record TEXT NOT NULL
);
