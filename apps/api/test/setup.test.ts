import { expect, it } from 'vitest';
import { Readable } from 'node:stream';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { setupHttp } from '../src/modules/auth/setup-http.ts';
import { openMetadataDatabase } from '../src/db/index.ts';
it('requires operator token and exact origin, then permanently rejects reclaim', async () => {
  const store = openMetadataDatabase(':memory:');
  const origin = 'https://setudb.test';
  const token = 'test-only-token-'.repeat(4);
  const handler = setupHttp(store, origin, token);
  async function request(method: string, body: unknown = {}, source = origin) {
    let status = 0,
      result = '';
    const req = Object.assign(Readable.from([JSON.stringify(body)]), {
      method,
      headers: { origin: source },
    });
    await handler(
      req as unknown as IncomingMessage,
      {
        writeHead: (code: number) => {
          status = code;
        },
        end: (data: string) => {
          result = data;
        },
      } as unknown as ServerResponse,
    );
    return { status, body: JSON.parse(result) };
  }
  try {
    expect((await request('GET')).body).toEqual({ initialized: false, setupEnabled: true });
    const input = {
      name: 'Owner',
      email: 'setup@example.test',
      password: 'unique-test-password-123',
      token,
    };
    expect((await request('POST', input, 'https://evil.test')).status).toBe(403);
    expect((await request('POST', { ...input, token: 'wrong' })).status).toBe(400);
    expect((await request('POST', input)).status).toBe(201);
    expect((await request('POST', input)).status).toBe(409);
    expect((await request('GET')).body).toEqual({ initialized: true, setupEnabled: false });
  } finally {
    store.close();
  }
});
it('bounds brute-force attempts even without a valid token', async () => {
  const store = openMetadataDatabase(':memory:');
  const handler = setupHttp(store, 'https://setudb.test', 'x'.repeat(40));
  try {
    for (let i = 0; i < 6; i++) {
      let status = 0;
      await handler(
        Object.assign(Readable.from(['{}']), {
          method: 'POST',
          headers: { origin: 'https://setudb.test' },
        }) as unknown as IncomingMessage,
        {
          writeHead: (c: number) => {
            status = c;
          },
          end: () => {},
        } as unknown as ServerResponse,
      );
      expect(status).toBe(i === 5 ? 429 : 400);
    }
  } finally {
    store.close();
  }
});
