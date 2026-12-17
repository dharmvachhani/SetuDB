import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { z } from 'zod';
import type { openMetadataDatabase } from '../../db/index.ts';
import * as schema from '../../db/auth-schema.ts';

export function parseAuthEnvironment(env: NodeJS.ProcessEnv) {
  const result = z
    .object({
      AUTH_SECRET: z.string().min(32).max(256),
      AUTH_ORIGIN: z.url().refine((value) => {
        const url = new URL(value);
        return (
          url.origin === value &&
          !url.username &&
          !url.password &&
          (url.protocol === 'https:' ||
            (env.NODE_ENV !== 'production' &&
              url.protocol === 'http:' &&
              ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)))
        );
      }),
    })
    .safeParse(env);
  if (!result.success) throw new Error('Invalid AUTH_SECRET or AUTH_ORIGIN configuration');
  return { secret: result.data.AUTH_SECRET, origin: result.data.AUTH_ORIGIN };
}
export function createAuth(
  store: ReturnType<typeof openMetadataDatabase>,
  config: ReturnType<typeof parseAuthEnvironment>,
) {
  return betterAuth({
    database: drizzleAdapter(store.db, { provider: 'sqlite', schema }),
    secret: config.secret,
    baseURL: config.origin,
    basePath: '/api/auth',
    trustedOrigins: [config.origin],
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      minPasswordLength: 12,
      maxPasswordLength: 128,
    },
    session: { expiresIn: 60 * 60 * 24, updateAge: 60 * 60, cookieCache: { enabled: false } },
    advanced: {
      useSecureCookies: config.origin.startsWith('https:'),
      defaultCookieAttributes: { httpOnly: true, sameSite: 'lax' },
    },
    rateLimit: { enabled: true, window: 60, max: 20, storage: 'memory' },
    logger: { disabled: true },
  });
}
