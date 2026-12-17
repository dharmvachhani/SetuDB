# Embedded metadata persistence

The backend opens SQLite before listening and applies committed SQL through Drizzle's better-sqlite3 migrator. The initial settings table stores non-sensitive internal application metadata. Authentication/workspace and other feature schemas are added by their owning tasks; customer rows and secrets do not belong in settings.

`DATABASE_PATH` defaults to `data/setudb.sqlite`, relative to the backend working directory. Use an absolute path for deployment and mount its containing directory persistently. `:memory:` explicitly selects disposable isolated storage for tests/demos. There is no implicit memory fallback after disk errors.

Disk mode enables WAL, foreign keys, a 5000ms busy timeout and FULL synchronous writes. Newly created directories use mode 0700; the database file uses 0600. Existing parent directories are not chmodded. Keep the entire storage directory private to the backend service account. Only one backend process per metadata file is supported initially; WAL is not distributed storage.

Migrations live in apps/api/migrations and ship alongside dist, not inside it. The path resolves from the module so normal development and compiled startup both use the same migration history. Keep SQL and meta/_journal.json together. New migrations must be additive where possible and tested against existing data; never edit previously applied SQL. Hand-authored SQL is supported by the Drizzle migrator; no schema-push command runs at startup. Schema generation/snapshot tooling is not configured yet.

Shutdown closes the SQLite connection after HTTP requests drain. Initialization failure stops startup. Synchronous SQLite is appropriate for small metadata transactions; do not execute large customer queries on this connection.

For a simple offline backup, stop the backend, copy the whole storage directory including any WAL/SHM files, and restart. Restore only while stopped and preserve ownership/permissions. Online backups, multi-process deployment and automated restore testing remain release-hardening tasks. Database files are not encrypted at rest by this task; credential encryption is implemented separately before credentials are stored.
