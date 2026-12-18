import pino from 'pino';
import type { DestinationStream } from 'pino';
import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

export function createLogger(destination?: DestinationStream) {
  return pino(
    {
      level: 'info',
      base: undefined,
      redact: ['password', 'token', 'secret', 'authorization', 'cookie'],
    },
    destination,
  );
}
export function observeRequest(
  logger: ReturnType<typeof createLogger>,
  handler: (req: IncomingMessage, res: ServerResponse) => void | Promise<void>,
) {
  return (req: IncomingMessage, res: ServerResponse) => {
    const requestId = randomUUID();
    const start = performance.now();
    res.setHeader('X-Request-ID', requestId);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.once('finish', () =>
      logger.info({
        event: 'http_request',
        requestId,
        status: res.statusCode,
        durationMs: Math.round(performance.now() - start),
      }),
    );
    // Never pass request, URL, body, headers or raw errors to the logger.
    void Promise.resolve()
      .then(() => handler(req, res))
      .catch(() => {
        logger.error({ event: 'http_error', requestId });
        if (res.headersSent) {
          res.end();
          return;
        }
        res.writeHead(500, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify({ error: 'internal_error', requestId }));
      });
  };
}
