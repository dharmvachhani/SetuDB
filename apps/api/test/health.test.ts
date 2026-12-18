import { it, expect } from 'vitest';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { readiness } from '../src/lib/health.ts';
it('returns readiness only when storage probe succeeds and hides failure details', () => {
  for (const fail of [false, true]) {
    let status = 0,
      body = '';
    readiness(() => {
      if (fail) throw new Error('secret database path');
    })(
      { method: 'GET' } as IncomingMessage,
      {
        setHeader: () => {},
        writeHead: (code: number) => {
          status = code;
        },
        end: (data: string) => {
          body = data;
        },
      } as unknown as ServerResponse,
    );
    expect(status).toBe(fail ? 503 : 200);
    expect(body).not.toContain('secret');
    expect(JSON.parse(body).status).toBe(fail ? 'unavailable' : 'ready');
  }
});
