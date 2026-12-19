CREATE TABLE context_versions (
  connection_id TEXT NOT NULL REFERENCES connections(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  schema_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('draft','approved')),
  document TEXT NOT NULL,
  PRIMARY KEY(connection_id,version)
);
