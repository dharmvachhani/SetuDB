import { randomUUID, timingSafeEqual, createHash } from 'node:crypto';
import { hashPassword } from 'better-auth/crypto';
import { z } from 'zod';
import type { openMetadataDatabase } from '../../db/index.ts';
import { user, account, settings } from '../../db/schema.ts';
import { eq } from 'drizzle-orm';
const inputSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    email: z.email().toLowerCase(),
    password: z.string().min(12).max(128),
    token: z.string().min(32).max(256),
  })
  .strict();
export async function bootstrapOwner(
  store: ReturnType<typeof openMetadataDatabase>,
  input: unknown,
  expectedToken: string | undefined,
) {
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success || !expectedToken || expectedToken.length < 32 || expectedToken.length > 256)
    throw new Error('Bootstrap rejected');
  const digest = (s: string) => createHash('sha256').update(s).digest();
  if (!timingSafeEqual(digest(parsed.data.token), digest(expectedToken)))
    throw new Error('Bootstrap rejected');
  const password = await hashPassword(parsed.data.password);
  const id = randomUUID();
  const now = new Date();
  store.db.transaction(
    (tx) => {
      if (
        tx.select().from(settings).where(eq(settings.key, 'owner_id')).get() ||
        tx.select().from(user).get()
      )
        throw new Error('Instance already initialized');
      tx.insert(user)
        .values({
          id,
          name: parsed.data.name,
          email: parsed.data.email,
          emailVerified: false,
          createdAt: now,
          updatedAt: now,
        })
        .run();
      tx.insert(account)
        .values({
          id: randomUUID(),
          accountId: id,
          providerId: 'credential',
          userId: id,
          password,
          createdAt: now,
          updatedAt: now,
        })
        .run();
      tx.insert(settings).values({ key: 'owner_id', value: id }).run();
    },
    { behavior: 'immediate' },
  );
  return { id };
}
