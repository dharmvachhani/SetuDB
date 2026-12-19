import { randomUUID } from 'node:crypto';
import { and, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { sensitiveName } from './generate.ts';
import { studio } from './context.ts';
import { connections as table, versions } from '../../db/connection-schema.ts';
import type { openMetadataDatabase } from '../../db/index.ts';
import { requireWorkspace, WorkspaceError } from '../workspaces/service.ts';
import { ConnectionPool, type Operation } from '../../adapters/database/contract.ts';
import { normalize, stored, destinations } from './config.ts';
import { nextSnapshot, type Snapshot } from './snapshot.ts';
import { vault } from './vault.ts';

type RecordRow = typeof table.$inferSelect;
export class ConnectionError extends Error {}
export function manager(
  store: ReturnType<typeof openMetadataDatabase>,
  env: NodeJS.ProcessEnv,
  metadata: string,
) {
  const pool = new ConnectionPool();
  const box = env.CONNECTION_KEY ? vault(env.CONNECTION_KEY) : null;
  const resolve = destinations(env, metadata);
  return {
    close: () => pool.close(),
    scope(actor: string, workspaceId: string) {
      const authorize = () => requireWorkspace(store, actor, workspaceId, 'manage');
      authorize();
      if (!box) throw new ConnectionError('key_required');
      const workspace = eq(table.workspaceId, workspaceId);
      const where = (id: string) => and(workspace, eq(table.id, id));
      function get(id: string) {
        authorize();
        const row = store.db.select().from(table).where(where(id)).get();
        if (!row) throw new WorkspaceError(404);
        return row;
      }
      const aad = (id: string) => workspaceId + ':' + id;
      const decode = (row: RecordRow) => stored.parse(box.open(aad(row.id), row.config));
      const snapshot = (row: RecordRow) =>
        row.catalog ? (box.open(aad(row.id) + ':catalog', row.catalog) as Snapshot) : null;
      const summary = (row: RecordRow) => {
        const { source, limits } = decode(row);
        return {
          id: row.id,
          name: row.name,
          engine: row.engine,
          enabled: row.enabled,
          status: row.enabled ? row.status : 'disabled',
          lastSuccess: row.lastSuccess,
          syncedAt: row.syncedAt,
          limits,
          tls: source.engine === 'sqlite' ? null : source.tls,
        };
      };
      return {
        context(id: string) {
          const ownerStudio = () => {
            if (authorize().role !== 'owner') throw new WorkspaceError(403);
            const row = get(id);
            if (!row.enabled) throw new ConnectionError('disabled');
            const current = snapshot(row);
            if (!current?.schemaId) throw new ConnectionError('sync_required');
            return studio(store, box, workspaceId, id, current);
          };
          return {
            read: (version?: number) => ownerStudio().read(version),
            save: (input: unknown) => ownerStudio().save(input),
            generate: (input: unknown) => ownerStudio().generatePreview(input),
          };
        },
        schema(id: string) {
          const row = get(id);
          if (!row.enabled) throw new ConnectionError('disabled');
          const value = snapshot(row);
          if (!value?.schemaId) throw new ConnectionError('sync_required');
          return {
            ...value,
            syncedAt: row.syncedAt,
            columns: value.columns.map((col) => ({
              ...col,
              sensitiveHint: sensitiveName(col.column_name),
            })),
          };
        },
        list() {
          authorize();
          return store.db.select().from(table).where(workspace).all().map(summary);
        },
        save(input: unknown, existing?: string) {
          authorize();
          const id = existing ?? randomUUID();
          const row = existing ? get(existing) : undefined;
          const partial = z.strictObject({
            name: z.string(),
            limits: z.unknown(),
            tls: z.boolean().optional(),
          });
          let value = input;
          if (row && partial.safeParse(input).success) {
            const patch = partial.parse(input);
            const { source } = decode(row);
            if (source.engine !== 'sqlite' && patch.tls !== undefined) source.tls = patch.tls;
            value = { name: patch.name, limits: patch.limits, source };
          }
          const config = normalize(value);
          resolve(config.source);
          const fields = {
            name: config.name,
            engine: config.source.engine,
            config: box.seal(aad(id), config),
            status: 'untested',
            catalog: null,
            lastSuccess: null,
            syncedAt: null,
          };
          if (row) {
            store.db.transaction((tx) => {
              if (!partial.safeParse(input).success)
                tx.delete(versions).where(eq(versions.connectionId, id)).run();
              tx.update(table)
                .set({ ...fields, revision: row.revision + 1 })
                .where(where(id))
                .run();
            });
            pool.cancel(id);
          } else
            store.db
              .insert(table)
              .values({ ...fields, id, workspaceId })
              .run();
          return summary(get(id));
        },
        toggle(id: string, input: unknown) {
          get(id);
          const { enabled } = z.strictObject({ enabled: z.boolean() }).parse(input);
          store.db
            .update(table)
            .set({ enabled, revision: sql`revision+1`, status: 'untested' })
            .where(where(id))
            .run();
          pool.cancel(id);
          return summary(get(id));
        },
        remove(id: string) {
          get(id);
          store.db.delete(table).where(where(id)).run();
          pool.cancel(id);
        },
        async run(id: string, operation: Operation) {
          const row = get(id);
          if (!row.enabled) throw new ConnectionError('disabled');
          const { source, limits } = decode(row);
          const target = resolve(source);
          const current = and(where(id), eq(table.revision, row.revision), eq(table.enabled, true));
          let catalog;
          try {
            catalog = await pool.run(id, { target, limits, operation });
          } catch {
            authorize();
            store.db.update(table).set({ status: 'failed' }).where(current).run();
            throw new ConnectionError('operation_failed');
          }
          authorize();
          const now = Date.now();
          const result = store.db
            .update(table)
            .set({
              status: 'connected',
              lastSuccess: now,
              ...(catalog
                ? {
                    catalog: box.seal(aad(id) + ':catalog', nextSnapshot(snapshot(row), catalog)),
                    syncedAt: now,
                    revision: row.revision + 1,
                  }
                : {}),
            })
            .where(current)
            .run();
          if (!result.changes) throw new ConnectionError('changed');
          return summary(get(id));
        },
      };
    },
  };
}
