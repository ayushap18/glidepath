CREATE TABLE IF NOT EXISTS attempts (
 contest TEXT NOT NULL,
 player TEXT NOT NULL,
 tries INTEGER NOT NULL DEFAULT 0,
 PRIMARY KEY (contest,player)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS pilot_best ON results(player,score);
