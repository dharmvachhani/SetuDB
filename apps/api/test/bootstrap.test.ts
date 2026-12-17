import { expect, it } from 'vitest';
import { openMetadataDatabase } from '../src/db/index.ts';
import { bootstrapOwner } from '../src/modules/auth/bootstrap.ts';
import { user, account, settings } from '../src/db/schema.ts';
const token = 'a'.repeat(40);
const input = {
  name: 'Owner',
  email: 'owner@example.test',
  password: 'unique-test-password-123',
  token,
};
it('requires explicit authorization and leaves no partial identity', async () => {
  const s = openMetadataDatabase(':memory:');
  try {
    await expect(bootstrapOwner(s, input, undefined)).rejects.toThrow('Bootstrap rejected');
    await expect(bootstrapOwner(s, { ...input, token: 'b'.repeat(40) }, token)).rejects.toThrow();
    expect(s.db.select().from(user).all()).toEqual([]);
  } finally {
    s.close();
  }
});
it('creates one owner atomically and prevents racing or repeated claims', async () => {
  const s = openMetadataDatabase(':memory:');
  try {
    const outcomes = await Promise.allSettled([
      bootstrapOwner(s, input, token),
      bootstrapOwner(s, input, token),
    ]);
    expect(outcomes.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(s.db.select().from(user).all()).toHaveLength(1);
    expect(s.db.select().from(account).all()).toHaveLength(1);
    expect(s.db.select().from(account).get()?.password).not.toBe(input.password);
    expect(s.db.select().from(settings).get()?.key).toBe('owner_id');
    await expect(bootstrapOwner(s, input, token)).rejects.toThrow('already initialized');
  } finally {
    s.close();
  }
});
