import { sqliteTable, text } from 'drizzle-orm/sqlite-core';

// Internal application metadata only; never customer query results or credentials.
export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});

export * from './auth-schema.ts';
export * from './workspace-schema.ts';
