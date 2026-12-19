import type { IncomingMessage, ServerResponse } from 'node:http';
import { ConnectionError, type manager } from './service.ts';
import { WorkspaceError } from '../workspaces/service.ts';

export async function connectionHttp(
  service: ReturnType<typeof manager>,
  actor: string,
  origin: string,
  req: IncomingMessage,
  res: ServerResponse,
) {
  const send = (code: number, data: unknown) => {
    res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(data));
  };
  const match =
    /^\/api\/v1\/workspaces\/([a-f0-9-]{36})\/connections(?:\/([a-f0-9-]{36})(?:\/(test|sync|schema))?)?$/.exec(
      req.url ?? '',
    );
  if (!match) return send(404, { error: 'not_found' });
  const [, workspace, id, action] = match;
  if (req.method !== 'GET' && req.headers.origin !== origin)
    return send(403, { error: 'forbidden' });
  try {
    const api = service.scope(actor, workspace);
    if (!id && req.method === 'GET') return send(200, api.list());
    if (id && action === 'schema' && req.method === 'GET') return send(200, api.schema(id));
    if (id && (action === 'test' || action === 'sync') && req.method === 'POST')
      return send(200, await api.run(id, action === 'test' ? 'test' : 'sync'));
    if (action) return send(405, { error: 'invalid_method' });
    if (id && req.method === 'DELETE') {
      api.remove(id);
      return send(200, { deleted: true });
    }
    if ((!id && req.method === 'POST') || (id && ['PUT', 'PATCH'].includes(req.method ?? ''))) {
      if (req.headers['content-type']?.split(';')[0] !== 'application/json')
        return send(415, { error: 'json_required' });
      const chunks: Buffer[] = [];
      let size = 0;
      for await (const chunk of req) {
        const bytes = Buffer.from(chunk);
        size += bytes.length;
        if (size > 16384) return send(413, { error: 'too_large' });
        chunks.push(bytes);
      }
      const body: unknown = JSON.parse(Buffer.concat(chunks).toString());
      return send(
        id ? 200 : 201,
        req.method === 'PATCH' ? api.toggle(id, body) : api.save(body, id),
      );
    }
    send(405, { error: 'invalid_method' });
  } catch (err) {
    if (err instanceof WorkspaceError)
      return send(err.status, { error: err.status === 404 ? 'not_found' : 'forbidden' });
    if (err instanceof ConnectionError)
      return send(err.message === 'key_required' ? 503 : 409, { error: err.message });
    send(400, { error: 'configuration_rejected' });
  }
}
