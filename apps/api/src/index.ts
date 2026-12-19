import { manager } from './modules/connections/service.ts';
import { setupHttp } from './modules/auth/setup-http.ts';
import { sql } from 'drizzle-orm';
import { readiness } from './lib/health.ts';
import { createLogger, observeRequest } from './lib/logging.ts';
import { workspaceHttp } from './modules/workspaces/http.ts';
import { createAuth, parseAuthEnvironment } from './modules/auth/service.ts';
import { authHttp } from './modules/auth/http.ts';
import { createServer } from 'node:http';
import { openMetadataDatabase } from './db/index.ts';
import { handleRequest } from './app.ts';
import { parseEnvironment } from './config/env.ts';

const logger = createLogger();
function start() {
  const config = parseEnvironment(process.env);
  const authConfig = parseAuthEnvironment(process.env);
  const metadata = openMetadataDatabase(config.databasePath);
  const setupHandler = setupHttp(metadata, authConfig.origin, process.env.BOOTSTRAP_TOKEN);
  const auth = createAuth(metadata, authConfig);
  const authHandler = authHttp(auth, authConfig.origin);
  const connections = manager(metadata, process.env, config.databasePath);
  const workspaceHandler = workspaceHttp(metadata, auth, authConfig.origin, connections);
  let draining = false;
  const ready = readiness(() => {
    if (draining) throw new Error('draining');
    metadata.db.get(sql`SELECT 1`);
  });
  const server = createServer(
    { requestTimeout: 15_000, headersTimeout: 10_000 },
    observeRequest(logger, async (req, res) => {
      if (req.url?.split('?')[0] === '/api/setup') await setupHandler(req, res);
      else if (req.url?.split('?')[0] === '/api/ready') ready(req, res);
      else if (req.url?.startsWith('/api/v1/workspaces')) await workspaceHandler(req, res);
      else if (req.url?.startsWith('/api/auth/')) await authHandler(req, res);
      else handleRequest(req, res);
    }),
  );
  server.once('error', () => {
    metadata.close();
    logger.error({ event: 'startup_failed' });
    process.exitCode = 1;
  });
  server.listen(config.port, config.host);
  for (const signal of ['SIGTERM', 'SIGINT'] as const) {
    process.once(signal, () => {
      draining = true;
      connections.close();
      server.close((error) => {
        metadata.close();
        process.exitCode = error ? 1 : 0;
      });
      setTimeout(() => {
        server.closeAllConnections();
      }, 5_000).unref();
    });
  }
}
try {
  start();
} catch {
  logger.error({ event: 'startup_failed' });
  process.exitCode = 1;
}
