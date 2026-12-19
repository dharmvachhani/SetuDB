CREATE TABLE connections (
 id TEXT PRIMARY KEY NOT NULL,
 workspace_id TEXT NOT NULL REFERENCES workspace(id) ON DELETE CASCADE,
 label TEXT NOT NULL, engine TEXT NOT NULL,
 config TEXT NOT NULL, enabled INTEGER NOT NULL DEFAULT 1,
 status TEXT NOT NULL DEFAULT 'untested', last_success INTEGER, synced_at INTEGER,
 catalog TEXT, revision INTEGER NOT NULL DEFAULT 1,
 UNIQUE(workspace_id,label)
);
