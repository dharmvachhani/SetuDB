import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { mkdirSync, chmodSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as schema from './schema.ts';

export function openMetadataDatabase(filename: string) {
  const memory = filename === ':memory:';
  const path = memory ? filename : resolve(filename);
  if (!memory) mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  const sqlite = new Database(path, { timeout: 5000 });
  try {
    if (!memory) chmodSync(path, 0o600);
    sqlite.pragma('foreign_keys = ON');
    sqlite.pragma('busy_timeout = 5000');
    if (!memory) sqlite.pragma('journal_mode = WAL');
    sqlite.pragma('synchronous = FULL');
    const db = drizzle(sqlite, { schema });
    // Relative to module, not shell cwd; same path works from src and dist.
    migrate(db, { migrationsFolder: fileURLToPath(new URL('../../migrations', import.meta.url)) });
    return { db, close: () => sqlite.close() };
  } catch {
    sqlite.close();
    throw new Error('Metadata database initialization failed');
  }
}
