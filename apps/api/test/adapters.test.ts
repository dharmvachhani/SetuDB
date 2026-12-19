import { it, expect } from 'vitest';
import { GenericContainer, Wait } from 'testcontainers';
import { randomBytes } from 'node:crypto';
import { mysql } from '../src/adapters/database/mysql.ts';
import { postgres } from '../src/adapters/database/postgres.ts';
import { sqlite } from '../src/adapters/database/sqlite.ts';
import { limits, ConnectionPool } from '../src/adapters/database/contract.ts';
import { destinations, normalize } from '../src/modules/connections/config.ts';
it('declares native capabilities and rejects invalid operational limits', () => {
  for (const adapter of [mysql, postgres, sqlite]) {
    expect(adapter.capabilities.readOnly).toBe(true);
    expect(adapter.capabilities.tls).toBe(adapter !== sqlite);
  }
  for (const key of ['maxRows', 'maxConnections', 'queryMs', 'connectMs'])
    expect(() => limits.parse({ [key]: 0 })).toThrow();
});
it('pins approved destinations and rejects unsafe options, plaintext and unlisted targets', () => {
  const source = normalize({
    name: 'db',
    source: { uri: 'postgresql://reader:a%40b@db.example/sales' },
  }).source;
  const rule = { engine: 'postgres', host: 'db.example', port: 5432, address: '10.0.0.5' };
  const policy = destinations({ CONNECTION_TARGETS: JSON.stringify([rule]) }, ':memory:');
  expect(policy(source)).toMatchObject({ address: rule.address, password: 'a@b', tls: true });
  if (source.engine === 'sqlite') throw new Error();
  expect(() => policy({ ...source, tls: false })).toThrow();
  expect(() => policy({ ...source, port: 80 })).toThrow();
  expect(() => destinations({}, ':memory:')(source)).toThrow();
  expect(() =>
    destinations(
      { CONNECTION_TARGETS: JSON.stringify([{ ...rule, address: '169.254.169.254' }]) },
      ':memory:',
    )(source),
  ).toThrow();
  for (const uri of [
    'mysql://u:p@db.example/db?socketPath=/tmp/a',
    'postgres://u:p@db.example/db?sslmode=disable',
    'sqlite:../metadata.db',
  ])
    expect(() => normalize({ name: 'db', source: { uri } })).toThrow();
});
it.runIf(process.env.SETU_INTEGRATION === '1').each(['mysql', 'postgres'] as const)(
  'reads %s catalogs and blocks writes',
  async (engine) => {
    const isMysql = engine === 'mysql';
    const port = isMysql ? 3306 : 5432;
    const password = randomBytes(24).toString('hex');
    const container = await new GenericContainer(isMysql ? 'mysql:8.4' : 'postgres:17-alpine')
      .withEnvironment(
        isMysql
          ? {
              MYSQL_ROOT_PASSWORD: password,
              MYSQL_DATABASE: 'fixture',
              MYSQL_USER: 'tester',
              MYSQL_PASSWORD: password,
            }
          : { POSTGRES_USER: 'tester', POSTGRES_PASSWORD: password, POSTGRES_DB: 'fixture' },
      )
      .withExposedPorts(port)
      .withWaitStrategy(Wait.forListeningPorts())
      .withStartupTimeout(120000)
      .start();
    try {
      const target = {
        engine,
        address: '127.0.0.1',
        host: 'localhost',
        port: container.getMappedPort(port),
        user: 'tester',
        database: 'fixture',
        password,
        tls: false,
      };
      const setup =
        'CREATE TABLE parent(id INTEGER PRIMARY KEY); CREATE TABLE child(id INTEGER PRIMARY KEY, parent_id INTEGER UNIQUE, FOREIGN KEY(parent_id) REFERENCES parent(id));';
      const comments = isMysql
        ? "ALTER TABLE parent COMMENT='Customer directory'; ALTER TABLE child MODIFY parent_id INTEGER COMMENT 'Owning parent';"
        : "COMMENT ON TABLE parent IS 'Customer directory'; COMMENT ON COLUMN child.parent_id IS 'Owning parent';";
      const ddl = setup + comments + ' CREATE VIEW parent_ids AS SELECT id FROM parent;';
      const result = await container.exec(
        isMysql
          ? ['mysql', '-utester', '-p' + password, 'fixture', '-e', ddl]
          : ['psql', '-U', 'tester', '-d', 'fixture', '-c', ddl],
      );
      expect(result.exitCode).toBe(0);
      const opts = limits.parse({});
      const pool = new ConnectionPool();
      const catalog = await pool.run('fixture', { operation: 'sync', target, limits: opts });
      expect(catalog?.tables.map((t) => t.table_name)).toContain('child');
      expect(catalog?.columns.map((t) => t.column_name)).toContain('parent_id');
      expect(catalog?.tables).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ table_name: 'parent', comment: 'Customer directory' }),
          expect.objectContaining({ table_name: 'parent_ids' }),
        ]),
      );
      expect(catalog?.columns).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ column_name: 'parent_id', comment: 'Owning parent' }),
        ]),
      );
      expect(catalog?.relationships).toHaveLength(1);
      expect(catalog?.indexes).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            table_name: 'child',
            column_name: 'parent_id',
            is_unique: isMysql ? 1 : true,
          }),
        ]),
      );
      const db = await (isMysql ? mysql : postgres).open(target, opts);
      try {
        await expect(db.execute('INSERT INTO parent VALUES (1)')).rejects.toThrow();
      } finally {
        await db.close();
      }
    } finally {
      await container.stop();
    }
  },
  180000,
);
