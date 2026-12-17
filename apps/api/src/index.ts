import { createServer } from 'node:http';
import { openMetadataDatabase } from './db/index.ts';
import { handleRequest } from './app.ts';
import { parseEnvironment } from './config/env.ts';

const config = parseEnvironment(process.env);
const metadata = openMetadataDatabase(config.databasePath);
const server = createServer({ requestTimeout: 15_000, headersTimeout: 10_000 }, handleRequest);
server.once('error', () => {
  metadata.close();
  process.stderr.write('HTTP server startup failed\n');
  process.exitCode = 1;
});
server.listen(config.port, config.host);
for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.once(signal, () => {
    server.close((error) => {
      metadata.close();
      process.exitCode = error ? 1 : 0;
    });
    setTimeout(() => {
      server.closeAllConnections();
    }, 5_000).unref();
  });
}
