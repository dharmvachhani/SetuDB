import { randomUUID } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import type { openMetadataDatabase } from '../../db/index.ts';
import { workspace, membership, settings } from '../../db/schema.ts';
type Store = ReturnType<typeof openMetadataDatabase>;
export class WorkspaceError extends Error {
  readonly status: 403 | 404 | 400;
  constructor(status: 403 | 404 | 400) {
    super('Workspace request rejected');
    this.status = status;
  }
}
export function requireWorkspace(
  store: Store,
  userId: string,
  id: string,
  action: 'read' | 'manage' = 'read',
) {
  const grant = store.db
    .select()
    .from(membership)
    .where(and(eq(membership.workspaceId, id), eq(membership.userId, userId)))
    .get();
  if (!grant) throw new WorkspaceError(404);
  if (action === 'manage' && !['owner', 'admin'].includes(grant.role))
    throw new WorkspaceError(403);
  return grant;
}
export function listWorkspaces(store: Store, userId: string) {
  return store.db
    .select({ id: workspace.id, name: workspace.name, role: membership.role })
    .from(workspace)
    .innerJoin(membership, eq(workspace.id, membership.workspaceId))
    .where(eq(membership.userId, userId))
    .all();
}
export function createWorkspace(store: Store, userId: string, input: unknown) {
  const parsed = z
    .object({ name: z.string().trim().min(1).max(100) })
    .strict()
    .safeParse(input);
  if (!parsed.success) throw new WorkspaceError(400);
  const id = randomUUID();
  store.db.transaction(
    (tx) => {
      const owner = tx.select().from(settings).where(eq(settings.key, 'owner_id')).get();
      if (owner?.value !== userId) throw new WorkspaceError(403);
      tx.insert(workspace).values({ id, name: parsed.data.name }).run();
      tx.insert(membership).values({ workspaceId: id, userId, role: 'owner' }).run();
    },
    { behavior: 'immediate' },
  );
  return { id, name: parsed.data.name };
}
export function getWorkspace(store: Store, userId: string, id: string) {
  requireWorkspace(store, userId, id);
  return store.db.select().from(workspace).where(eq(workspace.id, id)).get();
}
