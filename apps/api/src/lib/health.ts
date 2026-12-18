import type { IncomingMessage, ServerResponse } from 'node:http';
export function readiness(probe: () => void) {
  return (req: IncomingMessage, res: ServerResponse) => {
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'GET') {
      res.writeHead(405, { Allow: 'GET' });
      res.end();
      return;
    }
    try {
      probe();
      res.writeHead(200);
      res.end(JSON.stringify({ status: 'ready' }));
    } catch {
      res.writeHead(503);
      res.end(JSON.stringify({ status: 'unavailable' }));
    }
  };
}
