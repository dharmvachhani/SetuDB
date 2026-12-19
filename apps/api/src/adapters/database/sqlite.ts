import Database from 'better-sqlite3';
import { bounded, type Adapter, type Row } from './contract.ts';
export const sqlite: Adapter = {
  capabilities: { tls: false, cancellation: 'process', readOnly: true },
  async open(t, limits) {
    if (t.engine !== 'sqlite') throw new Error();
    const db = new Database(t.path, {
      readonly: true,
      fileMustExist: true,
      timeout: limits.connectMs,
    });
    try {
      db.pragma('trusted_schema=OFF');
      db.pragma('query_only=ON');
      db.exec('BEGIN');
      const read = (sql: string) =>
        bounded(db.prepare(sql + ' LIMIT ?').all(limits.maxRows + 1) as Row[], limits.maxRows);
      const tables =
        " FROM main.sqlite_schema s WHERE s.type IN ('table','view') AND s.name NOT GLOB 'sqlite_*'";
      db.prepare('SELECT count(*) FROM main.sqlite_schema').get();
      return {
        execute: async (sql) => bounded(db.prepare(sql).all() as Row[], limits.maxRows),
        close: async () => {
          db.close();
        },
        discover: async () => ({
          database: 'main',
          schemas: [{ namespace: 'main' }],
          indexes: read(
            `SELECT 'main' AS namespace,s.name AS table_name,i.name AS index_name,i."unique" AS is_unique,i.origin,i.partial,k.seqno+1 AS position,k.name AS column_name FROM main.sqlite_schema s JOIN pragma_index_list(s.name) i JOIN pragma_index_xinfo(i.name) k WHERE s.type='table' AND s.name NOT GLOB 'sqlite_*' AND k.key=1`,
          ),
          tables: read("SELECT 'main' AS namespace,s.name AS table_name,s.type AS kind" + tables),
          columns: read(
            `SELECT 'main' AS namespace,s.name AS table_name,p.name AS column_name,p.type AS data_type,(p."notnull" OR (p.pk AND upper(p.type)='INTEGER' AND NOT EXISTS (SELECT 1 FROM pragma_index_list(s.name) i WHERE i.origin='pk'))) AS required,p.pk AS pk FROM main.sqlite_schema s JOIN pragma_table_xinfo(s.name) p WHERE s.type IN ('table','view') AND s.name NOT GLOB 'sqlite_*'`,
          ),
          relationships: read(
            `SELECT 'main' AS namespace,'main' AS target_namespace,p.id AS constraint_id,p.seq AS position,s.name AS table_name,p."from" AS column_name,p."table" AS target_table,p."to" AS target_column FROM main.sqlite_schema s JOIN pragma_foreign_key_list(s.name) p WHERE s.type='table' AND s.name NOT GLOB 'sqlite_*'`,
          ),
        }),
      };
    } catch (error) {
      db.close();
      throw error;
    }
  },
};
