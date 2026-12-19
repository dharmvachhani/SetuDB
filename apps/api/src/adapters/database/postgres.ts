import { isIP } from 'node:net';
import { Client } from 'pg';
import { bounded, type Adapter } from './contract.ts';
export const postgres: Adapter = {
  capabilities: { tls: true, cancellation: 'process', readOnly: true },
  async open(t, limits) {
    if (t.engine !== 'postgres') throw new Error();
    const db = new Client({
      host: t.address,
      port: t.port,
      user: t.user,
      password: t.password,
      database: t.database,
      connectionTimeoutMillis: limits.connectMs,
      statement_timeout: limits.queryMs,
      query_timeout: limits.queryMs,
      ssl: t.tls
        ? { rejectUnauthorized: true, ...(!isIP(t.host) ? { servername: t.host } : {}) }
        : false,
    });
    try {
      await db.connect();
      await db.query('BEGIN READ ONLY');
      const execute = async (sql: string) => bounded((await db.query(sql)).rows, limits.maxRows);
      const read = (sql: string) => execute(sql + ' LIMIT ' + (limits.maxRows + 1));
      const scope =
        "table_schema NOT IN ('information_schema','pg_catalog') AND table_schema !~ '^pg_'";
      return {
        execute,
        close: () => db.end(),
        discover: async () => ({
          tables: await read(
            'SELECT table_schema AS namespace,table_name,table_type AS kind FROM information_schema.tables WHERE ' +
              scope,
          ),
          columns: await read(
            'SELECT table_schema AS namespace,table_name,column_name,data_type,is_nullable FROM information_schema.columns WHERE ' +
              scope,
          ),
          relationships:
            await read(`SELECT n.nspname AS namespace,c.relname AS table_name,a.attname AS column_name,
 rn.nspname AS target_namespace,r.relname AS target_table,b.attname AS target_column
 FROM pg_catalog.pg_constraint f
 JOIN pg_catalog.pg_class c ON c.oid=f.conrelid JOIN pg_catalog.pg_class r ON r.oid=f.confrelid
 JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace JOIN pg_catalog.pg_namespace rn ON rn.oid=r.relnamespace
 CROSS JOIN LATERAL unnest(f.conkey,f.confkey) AS k(src,dst)
 JOIN pg_catalog.pg_attribute a ON a.attrelid=c.oid AND a.attnum=k.src
 JOIN pg_catalog.pg_attribute b ON b.attrelid=r.oid AND b.attnum=k.dst
 WHERE f.contype='f' AND has_table_privilege(c.oid,'SELECT') AND has_table_privilege(r.oid,'SELECT')`),
        }),
      };
    } catch (error) {
      await db.end();
      throw error;
    }
  },
};
