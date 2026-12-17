import type { IncomingMessage, ServerResponse } from 'node:http';
import type { createAuth } from './service.ts';
const allowed = new Map([
  ['/api/auth/sign-in/email', 'POST'],
  ['/api/auth/sign-out', 'POST'],
  ['/api/auth/get-session', 'GET'],
  ['/api/auth/list-sessions', 'GET'],
  ['/api/auth/revoke-session', 'POST'],
  ['/api/auth/revoke-sessions', 'POST'],
  ['/api/auth/revoke-other-sessions', 'POST'],
]);
export function authHttp(auth: ReturnType<typeof createAuth>, origin: string) {
  return async (req: IncomingMessage, res: ServerResponse) => {
    res.setHeader('Cache-Control', 'no-store');
    const path = (req.url ?? '').split('?')[0];
    if (allowed.get(path) !== req.method) {
      res.writeHead(404);
      res.end();
      return;
    }
    if (req.method === 'POST' && req.headers.origin !== origin) {
      res.writeHead(403);
      res.end();
      return;
    }
    // Buffer with a hard cap before handing the request to the library adapter.
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const chunk of req) {
      const bytes = Buffer.from(chunk);
      size += bytes.length;
      if (size > 8192) {
        res.writeHead(413);
        res.end();
        return;
      }
      chunks.push(bytes);
    }
    // Better Auth's Web handler accepts a bounded standard Request directly.
    const headers = new Headers();
    for (const [key, value] of Object.entries(req.headers))
      if (value && !['x-forwarded-for', 'x-real-ip', 'cf-connecting-ip', 'forwarded'].includes(key))
        headers.set(key, Array.isArray(value) ? value.join(',') : value);
    // Do not trust client-supplied proxy IPs for rate-limit identity.
    if (req.socket.remoteAddress) headers.set('x-forwarded-for', req.socket.remoteAddress);
    const response = await auth.handler(
      new Request(new URL(req.url ?? '/', origin), {
        method: req.method,
        headers,
        ...(req.method === 'POST' ? { body: Buffer.concat(chunks).toString('utf8') } : {}),
      }),
    );
    res.statusCode = response.status;
    response.headers.forEach((value, key) => {
      if (key !== 'set-cookie') res.setHeader(key, value);
    });
    const cookies = response.headers.getSetCookie();
    if (cookies.length) res.setHeader('Set-Cookie', cookies);
    res.end(Buffer.from(await response.arrayBuffer()));
  };
}
