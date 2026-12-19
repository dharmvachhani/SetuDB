import { connectionHttp } from '../connections/http.ts';
import type { manager } from '../connections/service.ts';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { fromNodeHeaders } from 'better-auth/node';
import type { createAuth } from '../auth/service.ts';
import type { openMetadataDatabase } from '../../db/index.ts';
import { createWorkspace, getWorkspace, listWorkspaces, WorkspaceError } from './service.ts';
export function workspaceHttp(
  store: ReturnType<typeof openMetadataDatabase>,
  auth: ReturnType<typeof createAuth>,
  origin: string,
  connections: ReturnType<typeof manager>,
) {
  return async (req: IncomingMessage, res: ServerResponse) => {
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'no-store');
    const send = (status: number, body: unknown) => {
      res.writeHead(status);
      res.end(JSON.stringify(body));
    };
    const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
    if (!session) {
      send(401, { error: 'unauthenticated' });
      return;
    }
    const path = (req.url ?? '').split('?')[0];
    if (path.includes('/connections'))
      return connectionHttp(connections, session.user.id, origin, req, res);
    try {
      if (path === '/api/v1/workspaces' && req.method === 'GET') {
        send(200, listWorkspaces(store, session.user.id));
        return;
      }
      if (path === '/api/v1/workspaces' && req.method === 'POST') {
        if (req.headers.origin !== origin) {
          send(403, { error: 'forbidden' });
          return;
        }
        let body = '';
        for await (const chunk of req) {
          body += String(chunk);
          if (Buffer.byteLength(body) > 4096) {
            send(413, { error: 'too_large' });
            return;
          }
        }
        let input: unknown;
        try {
          input = JSON.parse(body);
        } catch {
          send(400, { error: 'invalid_input' });
          return;
        }
        send(201, createWorkspace(store, session.user.id, input));
        return;
      }
      const match = /^\/api\/v1\/workspaces\/([a-f0-9-]{36})$/.exec(path);
      if (match && req.method === 'GET') {
        send(200, getWorkspace(store, session.user.id, match[1]));
        return;
      }
      send(404, { error: 'not_found' });
    } catch (error) {
      if (error instanceof WorkspaceError) {
        send(error.status, { error: error.status === 404 ? 'not_found' : 'request_rejected' });
        return;
      }
      throw error;
    }
  };
}
