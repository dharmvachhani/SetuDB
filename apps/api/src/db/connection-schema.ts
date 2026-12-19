import { integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { workspace } from './workspace-schema.ts';
export const connections = sqliteTable('connections', {
  id: text('id').primaryKey(),
  workspaceId: text('workspace_id')
    .notNull()
    .references(() => workspace.id, { onDelete: 'cascade' }),
  name: text('label').notNull(),
  engine: text('engine').notNull(),
  config: text('config').notNull(),
  enabled: integer('enabled', { mode: 'boolean' }).notNull().default(true),
  status: text('status').notNull().default('untested'),
  lastSuccess: integer('last_success'),
  syncedAt: integer('synced_at'),
  catalog: text('catalog'),
  revision: integer('revision').notNull().default(1),
});

export const versions = sqliteTable(
  'context_versions',
  {
    connectionId: text('connection_id')
      .notNull()
      .references(() => connections.id, { onDelete: 'cascade' }),
    version: integer('version').notNull(),
    schemaId: text('schema_id').notNull(),
    status: text('status', { enum: ['draft', 'approved'] }).notNull(),
    document: text('document').notNull(),
  },
  (row) => [primaryKey({ columns: [row.connectionId, row.version] })],
);
