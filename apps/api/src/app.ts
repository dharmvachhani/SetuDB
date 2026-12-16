import type { IncomingMessage, ServerResponse } from 'node:http';

// Liveness only: does not imply database or gateway readiness.
export function handleRequest(request: IncomingMessage, response: ServerResponse) {
  response.setHeader('Content-Type', 'application/json; charset=utf-8');
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  if (request.url === '/api/health' && request.method === 'GET') {
    response.writeHead(200);
    response.end(JSON.stringify({ status: 'ok', service: 'setudb-api' }));
    return;
  }
  response.writeHead(404);
  response.end(JSON.stringify({ error: 'not_found' }));
}
