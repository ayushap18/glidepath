CREATE TABLE IF NOT EXISTS flights (
  day TEXT PRIMARY KEY,
  spec TEXT NOT NULL,
  rev TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  player TEXT NOT NULL,
  contest TEXT NOT NULL,
  started INTEGER NOT NULL,
  used INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS expires ON sessions(started);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS results (
  contest TEXT NOT NULL,
  player TEXT NOT NULL,
  callsign TEXT NOT NULL,
  score INTEGER NOT NULL,
  data TEXT NOT NULL,
  ts INTEGER NOT NULL,
  PRIMARY KEY(contest,player)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS daily ON results(contest,score DESC,ts ASC);
