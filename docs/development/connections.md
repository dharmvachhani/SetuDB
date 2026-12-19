# Database connections

Use disposable databases during development. Only workspace owners and admins can manage connections. Give each database account read-only access to the minimum required objects.

## Configure the API

Generate a separate key with `openssl rand -hex 32` and set `CONNECTION_KEY` in the API environment. Keep this 64-character hex value stable across restarts and back it up separately from metadata. Losing it makes stored configurations and catalogs unreadable. There is no automatic rotation. A missing key disables connection management (HTTP 503). An invalid key format prevents startup.

Approve only the destinations you intend to expose to **all workspace administrators on this instance**. Both lists start empty. Restart the API after changes.

```dotenv
CONNECTION_TARGETS=[{"engine":"postgres","host":"db.example.org","port":5432,"address":"10.1.2.3"}]
CONNECTION_SQLITE_DIR=/srv/setudb/fixtures
```

- For `postgres` or `mysql`, enter the matching hostname and port. The API connects to the operator-supplied IPv4 address without resolving user input. Use a hostname covered by a trusted certificate. TLS defaults on. Plaintext requires both `"allowPlaintext":true` on that rule and disabling TLS in the console. Reserve this for isolated fixtures.
- For SQLite, use a dedicated operator-controlled directory containing only trusted, existing databases. Keep metadata elsewhere. Mount fixtures read-only and prevent replacement by other users. Provide a basename ending in `.db`, `.sqlite` or `.sqlite3`. Paths, symlinks, hard links and the metadata database are rejected.

## Use the console

Select a workspace, open **Connections** and choose **Add connection**. Use a descriptive name without secrets. Enter structured fields or a URI such as `sqlite:example.db`, `postgresql://reader:password@db.example.org/sales` or `mysql://reader:password@mysql.example.org/sales`. Percent-encode special characters in credentials. URI query options and fragments are unsupported.

Save, then select **Test** to run a fixed probe. **Sync schema** records the latest encrypted table, view, column and foreign key metadata. It does not sample table contents. Status reflects the last operation. Check the last success and sync timestamps for freshness. A failed sync leaves the previous snapshot in place.

Editing can retain the existing source without displaying credentials. Saving resets status, timestamps and the snapshot. Disabling prevents further operations. Editing, toggling and deletion cancel active jobs in the API process. Deleting removes the configuration and snapshot from live metadata. Revoke database credentials separately and follow your backup retention policy.

## Limits and verification

The API allows 1–10 concurrent jobs per connection (default 2) and 16 across one process. Each job opens a fresh read-only session. Connection timeout is 500–30000 ms (default 5000) with a further two seconds for worker startup. Query timeout is 500–60000 ms (default 10000) for the probe and discovery together. Terminating a worker closes its socket. Server-side cancellation timing depends on the database. Configure server timeouts as well.

The row limit applies to each catalog section (1–5000, default 500). Oversized sections and snapshots above 4 million serialized JavaScript string units fail instead of saving partial data. There is no arbitrary SQL endpoint.

Run `SETU_INTEGRATION=1 pnpm test` with local Docker for MySQL 8.4 and PostgreSQL 17 fixtures. Without that flag, those two tests are skipped. Run `pnpm --filter @setudb/web test:e2e` with Playwright Chromium for the SQLite console flow. Network fixtures use plaintext on loopback. Certificate negotiation against live TLS servers remains unverified.

Catalog synchronization includes the configured database, visible namespaces, tables, views, column types and nullability, primary keys, foreign keys and ordered index keys. PostgreSQL and MySQL include native comments. SQLite has no native comment catalog. Expression index positions can have a null column name. SQLite uses the logical database name main. Each catalog collection is bounded by the connection row limit. Raising it can increase memory and the size of the encrypted snapshot.

A successful sync stores the current encrypted catalog and the most recent change set. Repeated identical syncs preserve the schema revision. Changed objects, indexes and relationship metadata invalidate the revision. Phase 02 snapshots acquire their first revision on resync. Sync creates no query permissions. Consumers that rely on a reviewed schema must match its revision. Connection replacement clears the snapshot.

Open **Explore schema** on a synchronized connection to search qualified table names, inspect columns and follow foreign key relationships. The explorer is restricted to workspace managers. Sensitivity hints come from field names and require review. They confer no external access.

Workspace owners can open **Context Studio** on a synchronized connection. Save a draft or approve the reviewed content as a new immutable version. Previous versions remain available for review. A schema revision change marks earlier versions as needing review. Concurrent saves require reloading the latest version. Replacing a destination or deleting a connection removes its context history. Context text is encrypted with the connection key. Example SQL and custom instructions are stored as descriptive text.

**Generate descriptions and relationships** creates a local preview from visible catalog identifiers. Generation replaces those three editor fields. An owner must explicitly save or approve a version. Enter one exact JSON path per line in **Data exclusion rules**, for example `["main","events"]` or `["main","events","owner"]`. Generation rejects malformed rules and oversized output. It omits sensitive-name matches and relationships with a filtered endpoint. Name heuristics cannot classify every sensitive field. Review the preview and manually authored text. Generation uses no provider, table samples, comments or executable SQL.
