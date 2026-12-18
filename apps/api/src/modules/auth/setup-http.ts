import type { IncomingMessage, ServerResponse } from 'node:http';
import type { openMetadataDatabase } from '../../db/index.ts';
import { user } from '../../db/schema.ts';
import { bootstrapOwner } from './bootstrap.ts';
export function setupHttp(
  store: ReturnType<typeof openMetadataDatabase>,
  origin: string,
  token: string | undefined,
) {
  let attempts = 0;
  let windowStart = Date.now();
  return async (req: IncomingMessage, res: ServerResponse) => {
    const send = (status: number, body: unknown) => {
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(body));
    };
    const initialized = !!store.db.select({ id: user.id }).from(user).get();
    if (req.method === 'GET') {
      send(200, {
        initialized,
        setupEnabled: !initialized && !!token && token.length >= 32 && token.length <= 256,
      });
      return;
    }
    if (req.method !== 'POST') {
      send(405, { error: 'method_not_allowed' });
      return;
    }
    if (req.headers.origin !== origin) {
      send(403, { error: 'forbidden' });
      return;
    }
    if (initialized) {
      send(409, { error: 'already_initialized' });
      return;
    }
    if (!token || token.length < 32 || token.length > 256) {
      send(403, { error: 'setup_disabled' });
      return;
    }
    if (Date.now() - windowStart >= 60_000) {
      attempts = 0;
      windowStart = Date.now();
    }
    if (++attempts > 5) {
      send(429, { error: 'try_later' });
      return;
    }
    let body = '';
    for await (const chunk of req) {
      body += String(chunk);
      if (Buffer.byteLength(body) > 8192) {
        send(413, { error: 'too_large' });
        return;
      }
    }
    try {
      await bootstrapOwner(store, JSON.parse(body), token);
      send(201, { initialized: true });
    } catch {
      send(400, { error: 'setup_rejected' });
    }
  };
}
