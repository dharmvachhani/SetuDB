import { generate } from './generate.ts';
import { z } from 'zod';
import { and, desc, eq } from 'drizzle-orm';
import { versions } from '../../db/connection-schema.ts';
import type { openMetadataDatabase } from '../../db/index.ts';
import type { vault } from './vault.ts';
import type { Snapshot } from './snapshot.ts';

export const fields = [
  'Business description',
  'Database purpose',
  'Table descriptions',
  'Column descriptions',
  'Business terminology',
  'Metric definitions',
  'Relationships',
  'Business rules',
  'Example questions',
  'Example SQL queries',
  'Default timezone',
  'Currency information',
  'Data exclusion rules',
  'Custom AI instructions',
] as const;
const document = z.record(z.enum(fields), z.string().max(16000));
const edit = z.strictObject({
  expectedVersion: z.int().nonnegative(),
  schemaId: z.uuid(),
  status: z.enum(['draft', 'approved']),
  document,
});
export class ContextConflict extends Error {}
export function studio(
  store: ReturnType<typeof openMetadataDatabase>,
  box: ReturnType<typeof vault>,
  workspace: string,
  id: string,
  current: Snapshot,
) {
  const where = eq(versions.connectionId, id);
  const latest = () =>
    store.db.select().from(versions).where(where).orderBy(desc(versions.version)).limit(1).get();
  const scope = (version: number) => workspace + ':' + id + ':context:' + version;
  function read(version?: number) {
    const head = latest();
    const row =
      version === undefined
        ? head
        : store.db
            .select()
            .from(versions)
            .where(and(where, eq(versions.version, version)))
            .get();
    if (version !== undefined && !row) throw new ContextConflict();
    return {
      fields,
      version: row?.version ?? 0,
      latestVersion: head?.version ?? 0,
      schemaId: current.schemaId,
      status: row ? (row.schemaId === current.schemaId ? row.status : 'needs_review') : 'draft',
      document: row
        ? document.parse(box.open(scope(row.version), row.document))
        : Object.fromEntries(fields.map((key) => [key, ''])),
    };
  }
  function save(input: unknown) {
    const value = edit.parse(input);
    if (!Object.values(value.document).some((text) => text.trim()))
      throw new Error('Empty context');
    return store.db.transaction(
      () => {
        const version = (latest()?.version ?? 0) + 1;
        if (value.schemaId !== current.schemaId || version !== value.expectedVersion + 1)
          throw new ContextConflict();
        store.db
          .insert(versions)
          .values({
            connectionId: id,
            version,
            schemaId: current.schemaId,
            status: value.status,
            document: box.seal(scope(version), value.document),
          })
          .run();
        return read();
      },
      { behavior: 'immediate' },
    );
  }
  function generatePreview(input: unknown) {
    const { schemaId, rules } = z
      .strictObject({ schemaId: z.uuid(), rules: z.string().max(16000) })
      .parse(input);
    if (schemaId !== current.schemaId) throw new ContextConflict();
    return generate(current, rules);
  }
  return { read, save, generatePreview };
}
