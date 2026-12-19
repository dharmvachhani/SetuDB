import { connect } from 'node:net';
import { createConnection, type RowDataPacket } from 'mysql2/promise';
import { bounded, type Adapter } from './contract.ts';
export const mysql: Adapter = {
  capabilities: { tls: true, cancellation: 'process', readOnly: true },
  async open(t, limits) {
    if (t.engine !== 'mysql') throw new Error();
    const db = await createConnection({
      host: t.host,
      port: t.port,
      user: t.user,
      password: t.password,
      database: t.database,
      stream: connect(t.port, t.address),
      ssl: t.tls ? { rejectUnauthorized: true, verifyIdentity: true } : undefined,
      connectTimeout: limits.connectMs,
      multipleStatements: false,
      flags: ['-LOCAL_FILES'],
    });
    try {
      await db.query('START TRANSACTION READ ONLY');
      const execute = async (sql: string) => {
        const [rows] = await db.query<RowDataPacket[]>({ sql, timeout: limits.queryMs });
        return bounded(rows, limits.maxRows);
      };
      const read = (projection: string) =>
        execute('SELECT ' + projection + ' LIMIT ' + (limits.maxRows + 1));
      return {
        execute,
        close: () => db.end(),
        discover: async () => ({
          database: t.database,
          schemas: [{ namespace: t.database }],
          indexes: await read(
            'TABLE_SCHEMA AS namespace,TABLE_NAME AS table_name,INDEX_NAME AS index_name,NON_UNIQUE=0 AS is_unique,SEQ_IN_INDEX AS position,COLUMN_NAME AS column_name FROM information_schema.statistics WHERE TABLE_SCHEMA=DATABASE()',
          ),
          tables: await read(
            'TABLE_SCHEMA AS namespace,TABLE_NAME AS table_name,TABLE_TYPE AS kind,TABLE_COMMENT AS comment FROM information_schema.tables WHERE TABLE_SCHEMA=DATABASE()',
          ),
          columns: await read(
            'TABLE_SCHEMA AS namespace,TABLE_NAME AS table_name,COLUMN_NAME AS column_name,COLUMN_TYPE AS data_type,COLUMN_KEY AS column_key,COLUMN_COMMENT AS comment, IS_NULLABLE AS is_nullable FROM information_schema.columns WHERE TABLE_SCHEMA=DATABASE()',
          ),
          relationships: await read(
            'TABLE_SCHEMA AS namespace,REFERENCED_TABLE_SCHEMA AS target_namespace,CONSTRAINT_NAME AS constraint_id,ORDINAL_POSITION AS position,TABLE_NAME AS table_name,COLUMN_NAME AS column_name,REFERENCED_TABLE_NAME AS target_table,REFERENCED_COLUMN_NAME AS target_column FROM information_schema.key_column_usage WHERE TABLE_SCHEMA=DATABASE() AND REFERENCED_TABLE_SCHEMA=DATABASE()',
          ),
        }),
      };
    } catch (error) {
      db.destroy();
      throw error;
    }
  },
};
