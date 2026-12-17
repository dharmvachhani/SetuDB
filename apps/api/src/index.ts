import { createServer } from 'node:http';
import { handleRequest } from './app.ts';

const port = Number(process.env.PORT ?? 4000);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be an integer between 1 and 65535');
}
const server = createServer({ requestTimeout: 15_000, headersTimeout: 10_000 }, handleRequest);
server.listen(port, process.env.HOST ?? '127.0.0.1');
for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.once(signal, () => {
    server.close((error) => {
      process.exitCode = error ? 1 : 0;
    });
    setTimeout(() => {
      server.closeAllConnections();
    }, 5_000).unref();
  });
}
