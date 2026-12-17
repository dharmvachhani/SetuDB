import { createServer } from 'node:http';
import { handleRequest } from './app.ts';
import { parseEnvironment } from './config/env.ts';

const config = parseEnvironment(process.env);
const server = createServer({ requestTimeout: 15_000, headersTimeout: 10_000 }, handleRequest);
server.listen(config.port, config.host);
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
