import { expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { openMetadataDatabase } from '../src/db/index.ts';
import { user, settings, membership } from '../src/db/schema.ts';
import {
  createWorkspace,
  listWorkspaces,
  getWorkspace,
  requireWorkspace,
} from '../src/modules/workspaces/service.ts';
it('isolates memberships and immediately respects revocation and role changes', () => {
  const s = openMetadataDatabase(':memory:');
  try {
    for (const id of ['owner', 'other'])
      s.db
        .insert(user)
        .values({
          id,
          name: id,
          email: id + '@example.test',
          emailVerified: false,
          createdAt: new Date(),
          updatedAt: new Date(),
        })
        .run();
    s.db.insert(settings).values({ key: 'owner_id', value: 'owner' }).run();
    const w = createWorkspace(s, 'owner', { name: 'Private' });
    expect(listWorkspaces(s, 'owner')).toHaveLength(1);
    expect(listWorkspaces(s, 'other')).toEqual([]);
    expect(() => getWorkspace(s, 'other', w.id)).toThrow();
    expect(() => createWorkspace(s, 'other', { name: 'Escalation' })).toThrow();
    s.db.insert(membership).values({ workspaceId: w.id, userId: 'other', role: 'viewer' }).run();
    expect(getWorkspace(s, 'other', w.id)?.name).toBe('Private');
    expect(() => requireWorkspace(s, 'other', w.id, 'manage')).toThrow();
    s.db.delete(membership).where(eq(membership.userId, 'other')).run();
    expect(() => getWorkspace(s, 'other', w.id)).toThrow();
    expect(() => createWorkspace(s, 'owner', { name: '', role: 'admin' })).toThrow();
  } finally {
    s.close();
  }
});
