-- No pilot tokens or raw control logs in the shared track.
CREATE TABLE IF NOT EXISTS race_tracks (
 contest TEXT NOT NULL,
 player TEXT NOT NULL,
 code TEXT NOT NULL UNIQUE,
 samples TEXT NOT NULL,
 PRIMARY KEY(contest,player)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS presence (
 player TEXT PRIMARY KEY,
 field TEXT,
 seen INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS presence_seen ON presence(seen);
