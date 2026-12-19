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
      await db.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
      const execute = async (sql: string) => bounded((await db.query(sql)).rows, limits.maxRows);
      const read = (sql: string) => execute(sql + ' LIMIT ' + (limits.maxRows + 1));
      const relations = ` FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace `;
      const visible = ` WHERE c.relkind IN ('r','p','v','m','f') AND n.nspname !~ '^pg_' AND n.nspname <> 'information_schema' AND has_schema_privilege(n.oid,'USAGE') AND has_table_privilege(c.oid,'SELECT')`;
      return {
        execute,
        close: () => db.end(),
        discover: async () => ({
          database: t.database,
          schemas: await read(
            "SELECT nspname AS namespace FROM pg_catalog.pg_namespace WHERE nspname !~ '^pg_' AND nspname <> 'information_schema' AND has_schema_privilege(oid,'USAGE')",
          ),
          tables: await read(
            `SELECT n.nspname AS namespace,c.relname AS table_name,CASE WHEN c.relkind IN ('v','m') THEN 'view' ELSE 'table' END AS kind,obj_description(c.oid,'pg_class') AS comment` +
              relations +
              visible,
          ),
          columns: await read(
            `SELECT n.nspname AS namespace,c.relname AS table_name,a.attname AS column_name,format_type(a.atttypid,a.atttypmod) AS data_type, a.attnotnull AS required,col_description(c.oid,a.attnum) AS comment` +
              relations +
              ' JOIN pg_catalog.pg_attribute a ON a.attrelid=c.oid' +
              visible +
              ' AND a.attnum>0 AND NOT a.attisdropped',
          ),
          indexes: await read(
            `SELECT n.nspname AS namespace,c.relname AS table_name,idx.relname AS index_name,i.indisunique AS is_unique,i.indisprimary AS pk,k.pos AS position,a.attname AS column_name` +
              relations +
              ` JOIN pg_catalog.pg_index i ON i.indrelid=c.oid JOIN pg_catalog.pg_class idx ON idx.oid=i.indexrelid CROSS JOIN LATERAL unnest(i.indkey) WITH ORDINALITY k(num,pos) LEFT JOIN pg_catalog.pg_attribute a ON a.attrelid=c.oid AND a.attnum=k.num` +
              visible +
              ' AND k.pos<=i.indnkeyatts',
          ),
          relationships:
            await read(`SELECT n.nspname AS namespace,c.relname AS table_name,a.attname AS column_name,
 f.conname AS constraint_id,k.pos AS position,rn.nspname AS target_namespace,r.relname AS target_table,b.attname AS target_column
 FROM pg_catalog.pg_constraint f
 JOIN pg_catalog.pg_class c ON c.oid=f.conrelid JOIN pg_catalog.pg_class r ON r.oid=f.confrelid
 JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace JOIN pg_catalog.pg_namespace rn ON rn.oid=r.relnamespace
 CROSS JOIN LATERAL unnest(f.conkey,f.confkey) WITH ORDINALITY AS k(src,dst,pos)
 JOIN pg_catalog.pg_attribute a ON a.attrelid=c.oid AND a.attnum=k.src
 JOIN pg_catalog.pg_attribute b ON b.attrelid=r.oid AND b.attnum=k.dst
 WHERE f.contype='f' AND n.nspname !~ '^pg_' AND has_schema_privilege(n.oid,'USAGE') AND has_schema_privilege(rn.oid,'USAGE') AND has_table_privilege(c.oid,'SELECT') AND has_table_privilege(r.oid,'SELECT')`),
        }),
      };
    } catch (error) {
      await db.end();
      throw error;
    }
  },
};
