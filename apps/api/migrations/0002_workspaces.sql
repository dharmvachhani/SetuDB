CREATE TABLE workspace (id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE membership (workspaceId TEXT NOT NULL REFERENCES workspace(id) ON DELETE CASCADE, userId TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE, role TEXT NOT NULL CHECK (role IN ('owner','admin','analyst','developer','viewer')), PRIMARY KEY(workspaceId,userId));
--> statement-breakpoint
CREATE INDEX membership_user ON membership(userId);
