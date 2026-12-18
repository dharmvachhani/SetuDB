import { afterEach, expect, it } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { sql } from 'drizzle-orm';
import { openMetadataDatabase } from '../src/db/index.ts';
import { settings } from '../src/db/schema.ts';

const folders: string[] = [];
afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true });
});
function path() {
  const folder = mkdtempSync(join(tmpdir(), 'setudb-db-'));
  folders.push(folder);
  return join(folder, 'metadata.sqlite');
}
it('migrates memory databases and isolates separate instances', () => {
  const one = openMetadataDatabase(':memory:');
  const two = openMetadataDatabase(':memory:');
  try {
    one.db.insert(settings).values({ key: 'timezone', value: 'UTC' }).run();
    expect(one.db.select().from(settings).all()).toHaveLength(1);
    expect(two.db.select().from(settings).all()).toEqual([]);
    expect(one.db.get<{ foreign_keys: number }>(sql`PRAGMA foreign_keys`)?.foreign_keys).toBe(1);
  } finally {
    one.close();
    two.close();
  }
});
it('persists metadata and applies migrations only once across reopen', () => {
  const file = path();
  const first = openMetadataDatabase(file);
  first.db.insert(settings).values({ key: 'timezone', value: 'UTC' }).run();
  first.close();
  const second = openMetadataDatabase(file);
  try {
    expect(second.db.select().from(settings).all()).toEqual([{ key: 'timezone', value: 'UTC' }]);
    expect(
      second.db.get<{ count: number }>(sql`SELECT COUNT(*) AS count FROM __drizzle_migrations`)
        ?.count,
    ).toBe(3);
    expect(second.db.get<{ journal_mode: string }>(sql`PRAGMA journal_mode`)?.journal_mode).toBe(
      'wal',
    );
    expect(second.db.get<{ timeout: number }>(sql`PRAGMA busy_timeout`)?.timeout).toBe(5000);
  } finally {
    second.close();
  }
});
it('rolls back failed transactions and enforces primary keys', () => {
  const store = openMetadataDatabase(':memory:');
  try {
    expect(() =>
      store.db.transaction((tx) => {
        tx.insert(settings).values({ key: 'same', value: 'first' }).run();
        tx.insert(settings).values({ key: 'same', value: 'second' }).run();
      }),
    ).toThrow();
    expect(store.db.select().from(settings).all()).toEqual([]);
  } finally {
    store.close();
  }
});
it('fails rather than silently using memory for invalid disk storage', () => {
  expect(() => openMetadataDatabase('/dev/null/metadata.sqlite')).toThrow();
});
