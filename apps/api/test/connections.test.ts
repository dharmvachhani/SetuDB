import { eq } from 'drizzle-orm';
import { expect, it } from 'vitest';
import { mkdtempSync, symlinkSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import Database from 'better-sqlite3';
import { openMetadataDatabase } from '../src/db/index.ts';
import { connections, versions } from '../src/db/connection-schema.ts';
import { user, membership, settings } from '../src/db/schema.ts';
import { createWorkspace } from '../src/modules/workspaces/service.ts';
import { manager } from '../src/modules/connections/service.ts';
import { sqlite } from '../src/adapters/database/sqlite.ts';
import { limits } from '../src/adapters/database/contract.ts';
import { vault } from '../src/modules/connections/vault.ts';
it('isolates connection state, excludes secrets, syncs metadata only and cancels on revocation', async () => {
  const root = mkdtempSync(join(tmpdir(), 'setudb-fixture-'));
  const metadata = join(root, 'internal.db');
  const path = join(root, 'example.db');
  const fixture = new Database(path);
  fixture.exec(
    "CREATE TABLE parent(id INTEGER PRIMARY KEY); CREATE TABLE events(owner INTEGER REFERENCES parent(id),title TEXT UNIQUE); CREATE INDEX by_owner ON events(owner,title); INSERT INTO events VALUES(NULL,'never-copy-this')",
  );
  fixture.close();
  symlinkSync(path, join(root, 'alias.db'));
  const store = openMetadataDatabase(metadata);
  const key = 'ab'.repeat(32);
  const service = manager(
    store,
    {
      CONNECTION_KEY: key,
      CONNECTION_SQLITE_DIR: root,
      CONNECTION_TARGETS:
        '[{"engine":"mysql","host":"db.example","port":3306,"address":"10.1.1.1"}]',
    },
    metadata,
  );
  try {
    for (const id of ['a', 'b'])
      store.db
        .insert(user)
        .values({
          id,
          name: id,
          email: id + '@example.test',
          emailVerified: false,
          createdAt: new Date(),
          updatedAt: new Date(),
        })
        .run();
    store.db.insert(settings).values({ key: 'owner_id', value: 'a' }).run();
    const one = createWorkspace(store, 'a', { name: 'one' }).id,
      two = createWorkspace(store, 'a', { name: 'two' }).id;
    store.db.insert(membership).values({ userId: 'b', workspaceId: one, role: 'viewer' }).run();
    expect(() => service.scope('b', one)).toThrow();
    expect(() => service.scope('b', two)).toThrow();
    const api = service.scope('a', one);
    expect(() => manager(store, {}, metadata).scope('a', one)).toThrow('key_required');
    for (const file of ['internal.db', 'alias.db', 'missing.db', '../example.db'])
      expect(() => api.save({ name: 'bad', source: { engine: 'sqlite', file } })).toThrow();
    const remote = api.save({
      name: 'remote',
      source: { uri: 'mysql://reader:secret-marker@db.example/data' },
    });
    expect(JSON.stringify([api.list(), store.db.select().from(connections).all()])).not.toContain(
      'secret-marker',
    );
    api.remove(remote.id);
    const c = api.save({
      name: 'sample',
      source: { engine: 'sqlite', file: 'example.db' },
      limits: { maxConnections: 1 },
    });
    expect(() => service.scope('a', two).remove(c.id)).toThrow();
    const session = await sqlite.open({ engine: 'sqlite', path }, limits.parse({}));
    try {
      await expect(session.execute('DELETE FROM events')).rejects.toThrow();
    } finally {
      await session.close();
    }
    const limited = await sqlite.open({ engine: 'sqlite', path }, limits.parse({ maxRows: 1 }));
    try {
      await expect(limited.discover()).rejects.toThrow('Catalog exceeds limit');
    } finally {
      await limited.close();
    }
    const running = api.run(c.id, 'sync');
    await expect(api.run(c.id, 'test')).rejects.toThrow();
    const synced = await running;
    expect(synced.syncedAt).toBeTruthy();
    const record = store.db.select().from(connections).get()!;
    const snapshot = vault(key).open(one + ':' + c.id + ':catalog', record.catalog!);
    expect(snapshot).toMatchObject({
      database: 'main',
      indexes: expect.arrayContaining([
        expect.objectContaining({ index_name: 'by_owner', position: 2, column_name: 'title' }),
        expect.objectContaining({ is_unique: 1, column_name: 'title' }),
      ]),
      relationships: [expect.objectContaining({ target_table: 'parent' })],
    });
    expect(JSON.stringify(snapshot)).not.toContain('never-copy-this');
    const latest = () =>
      vault(key).open(
        one + ':' + c.id + ':catalog',
        store.db.select().from(connections).get()!.catalog!,
      ) as import('../src/modules/connections/snapshot.ts').Snapshot;
    expect(api.schema(c.id).tables).toHaveLength(2);
    expect(api.schema(c.id).columns).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ table_name: 'parent', column_name: 'id', required: 1 }),
      ]),
    );
    expect(() => service.scope('a', two).schema(c.id)).toThrow();
    const studio = api.context(c.id);
    const empty = studio.read();
    expect(() => studio.generate({ schemaId: remote.id, rules: '' })).toThrow();
    expect(
      studio.generate({ schemaId: empty.schemaId, rules: '' })['Table descriptions'],
    ).toContain('events');
    expect(studio.read().version).toBe(0);
    const editContext = {
      expectedVersion: 0,
      schemaId: empty.schemaId,
      status: 'approved',
      document: { ...empty.document, 'Database purpose': 'private-purpose' },
    };
    expect(studio.save(editContext).status).toBe('approved');
    expect(JSON.stringify(store.db.select().from(versions).all())).not.toContain('private-purpose');
    expect(() => studio.save(editContext)).toThrow();
    expect(() => studio.save({ ...editContext, document: { unknown: 'field' } })).toThrow();
    store.db.update(membership).set({ role: 'admin' }).where(eq(membership.userId, 'b')).run();
    expect(() => service.scope('b', one).context(c.id).read()).toThrow();
    const firstId = latest().schemaId;
    await api.run(c.id, 'sync');
    expect(latest().schemaId).toBe(firstId);
    const edit = new Database(path);
    edit.exec(
      'DROP INDEX by_owner; ALTER TABLE events ADD COLUMN note TEXT; DROP TABLE parent; CREATE TABLE audit(time INTEGER)',
    );
    edit.close();
    await api.run(c.id, 'sync');
    expect(latest().schemaId).not.toBe(firstId);
    expect(studio.read(1).status).toBe('needs_review');
    expect(() => studio.save({ ...editContext, expectedVersion: 1 })).toThrow();
    expect(latest().changes).toEqual(
      expect.arrayContaining([
        { name: ['main', 'events'], kind: 'table', change: 'modified' },
        { name: ['main', 'events', 'note'], kind: 'column', change: 'added' },
        { name: ['main', 'parent'], kind: 'table', change: 'removed' },
      ]),
    );
    const pending = api.run(c.id, 'test');
    api.toggle(c.id, { enabled: false });
    expect(() => api.schema(c.id)).toThrow('disabled');
    await expect(pending).rejects.toThrow();
    await expect(api.run(c.id, 'test')).rejects.toThrow('disabled');
    api.toggle(c.id, { enabled: true });
    expect(api.save({ name: 'renamed', limits: {} }, c.id).syncedAt).toBeNull();
    const last = api.run(c.id, 'sync');
    api.remove(c.id);
    await expect(last).rejects.toThrow();
    expect(api.list()).toEqual([]);
  } finally {
    service.close();
    store.close();
    rmSync(root, { recursive: true, force: true });
  }
});
