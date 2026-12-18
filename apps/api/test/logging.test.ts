import { expect, it } from 'vitest';
import { EventEmitter } from 'node:events';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { createLogger, observeRequest } from '../src/lib/logging.ts';
it('correlates generic errors without leaking request or exception secrets', async () => {
  let log = '';
  const logger = createLogger({
    write: (line: string) => {
      log += line;
    },
  });
  const res = Object.assign(new EventEmitter(), {
    headersSent: false,
    statusCode: 200,
    setHeader: () => {},
    writeHead: (code: number) => {
      res.statusCode = code;
    },
    end: (body: string) => {
      payload = body;
      res.emit('finish');
    },
  });
  let payload = '';
  observeRequest(logger, () => {
    throw new Error('private-marker');
  })(
    {
      url: '/?token=private-marker',
      headers: { authorization: 'private-marker' },
    } as IncomingMessage,
    res as unknown as ServerResponse,
  );
  await new Promise((r) => setTimeout(r, 0));
  expect(res.statusCode).toBe(500);
  expect(JSON.parse(payload).error).toBe('internal_error');
  expect(log).toContain(JSON.parse(payload).requestId);
  expect(log + payload).not.toContain('private-marker');
});
