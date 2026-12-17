import type { IncomingMessage, ServerResponse } from 'node:http';
import { authHttp } from '../src/modules/auth/http.ts';
import { expect, it } from 'vitest';
import { randomBytes } from 'node:crypto';
import { openMetadataDatabase } from '../src/db/index.ts';
import { bootstrapOwner } from '../src/modules/auth/bootstrap.ts';
import { createAuth, parseAuthEnvironment } from '../src/modules/auth/service.ts';
import { session } from '../src/db/schema.ts';
const origin = 'https://setudb.test';
const token = 'a'.repeat(40);
const input = {
  name: 'Owner',
  email: 'owner@example.test',
  password: 'unique-test-password-123',
  token,
};
it('requires explicit safe auth configuration', () => {
  expect(() => parseAuthEnvironment({})).toThrow();
  expect(() =>
    parseAuthEnvironment({ AUTH_SECRET: token, AUTH_ORIGIN: 'http://remote.test' }),
  ).toThrow();
  expect(() =>
    parseAuthEnvironment({
      AUTH_SECRET: token,
      AUTH_ORIGIN: 'http://localhost:4000',
      NODE_ENV: 'production',
    }),
  ).toThrow();
  expect(parseAuthEnvironment({ AUTH_SECRET: token, AUTH_ORIGIN: origin })).toEqual({
    secret: token,
    origin,
  });
});
it('logs in the bootstrapped owner, uses secure cookies, expires and revokes sessions', async () => {
  const store = openMetadataDatabase(':memory:');
  try {
    await bootstrapOwner(store, input, token);
    const auth = createAuth(store, { origin, secret: randomBytes(32).toString('hex') });
    const request = (path: string, body?: unknown, cookie?: string) =>
      auth.handler(
        new Request(origin + '/api/auth/' + path, {
          method: body ? 'POST' : 'GET',
          headers: { origin, 'content-type': 'application/json', ...(cookie ? { cookie } : {}) },
          ...(body ? { body: JSON.stringify(body) } : {}),
        }),
      );
    expect((await request('sign-up/email', input)).status).not.toBe(200);
    expect(
      (await request('sign-in/email', { email: input.email, password: 'wrong-password' })).status,
    ).toBe(401);
    const login = await request('sign-in/email', input);
    expect(login.status).toBe(200);
    const cookies = login.headers.getSetCookie();
    expect(cookies.join(';')).toMatch(/HttpOnly/i);
    expect(cookies.join(';')).toMatch(/Secure/i);
    expect(cookies.join(';')).toMatch(/SameSite=Lax/i);
    const cookie = cookies.map((c) => c.split(';')[0]).join('; ');
    const current = await request('get-session', undefined, cookie);
    expect(current.status).toBe(200);
    expect((await current.json()).user.email).toBe(input.email);
    const logout = await request('sign-out', {}, cookie);
    expect(logout.status).toBe(200);
    expect(await (await request('get-session', undefined, cookie)).json()).toBeNull();
    const again = await request('sign-in/email', input);
    const second = again.headers
      .getSetCookie()
      .map((c) => c.split(';')[0])
      .join('; ');
    store.db
      .update(session)
      .set({ expiresAt: new Date(0) })
      .run();
    expect(await (await request('get-session', undefined, second)).json()).toBeNull();
    // Repeated authentication attempts are throttled by the library.
    expect((await request('sign-in/email', input)).status).toBe(429);
  } finally {
    store.close();
  }
});

it('rejects missing or foreign origin and hides signup at the HTTP boundary', async () => {
  const store = openMetadataDatabase(':memory:');
  try {
    const handler = authHttp(
      createAuth(store, { origin, secret: randomBytes(32).toString('hex') }),
      origin,
    );
    for (const [url, requestOrigin, expected] of [
      ['/api/auth/sign-in/email', 'https://evil.test', 403],
      ['/api/auth/sign-out', undefined, 403],
      ['/api/auth/sign-up/email', origin, 404],
    ] as const) {
      let status = 0;
      await handler(
        { url, method: 'POST', headers: { origin: requestOrigin } } as IncomingMessage,
        {
          setHeader: () => {},
          writeHead: (code: number) => {
            status = code;
          },
          end: () => {},
        } as unknown as ServerResponse,
      );
      expect(status).toBe(expected);
    }
  } finally {
    store.close();
  }
});
