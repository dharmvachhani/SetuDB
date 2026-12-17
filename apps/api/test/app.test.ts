import { test } from 'vitest';
import assert from 'node:assert/strict';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleRequest } from '../src/app.ts';

function request(url: string, method = 'GET') {
  const headers = new Map<string, string>();
  let status = 0;
  let body = '';
  handleRequest(
    { url, method } as IncomingMessage,
    {
      setHeader: (key: string, value: string) => headers.set(key, value),
      writeHead: (value: number) => {
        status = value;
      },
      end: (value: string) => {
        body = value;
      },
    } as unknown as ServerResponse,
  );
  return { status, body: JSON.parse(body), headers };
}
test('liveness returns minimal non-cacheable service status', () => {
  const result = request('/api/health');
  assert.equal(result.status, 200);
  assert.deepEqual(result.body, { status: 'ok', service: 'setudb-api' });
  assert.equal(result.headers.get('Cache-Control'), 'no-store');
});
test('unknown routes and methods expose no gateway functionality', () => {
  for (const result of [request('/api/health', 'POST'), request('/api/v1/connections')]) {
    assert.equal(result.status, 404);
    assert.deepEqual(result.body, { error: 'not_found' });
  }
});
