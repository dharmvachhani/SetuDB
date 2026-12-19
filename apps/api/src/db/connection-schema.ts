import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';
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
