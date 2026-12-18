import { workspaceHttp } from './modules/workspaces/http.ts';
import { createAuth, parseAuthEnvironment } from './modules/auth/service.ts';
import { authHttp } from './modules/auth/http.ts';
import { createServer } from 'node:http';
import { openMetadataDatabase } from './db/index.ts';
import { handleRequest } from './app.ts';
import { parseEnvironment } from './config/env.ts';

const config = parseEnvironment(process.env);
const authConfig = parseAuthEnvironment(process.env);
const metadata = openMetadataDatabase(config.databasePath);
const auth = createAuth(metadata, authConfig);
const authHandler = authHttp(auth, authConfig.origin);
const workspaceHandler = workspaceHttp(metadata, auth, authConfig.origin);
const server = createServer({ requestTimeout: 15_000, headersTimeout: 10_000 }, (req, res) => {
  if (req.url?.startsWith('/api/v1/workspaces')) {
    void workspaceHandler(req, res).catch(() => {
      if (!res.headersSent) res.writeHead(500);
      res.end();
    });
  } else if (req.url?.startsWith('/api/auth/')) {
    void authHandler(req, res).catch(() => {
      if (!res.headersSent) res.writeHead(500);
      res.end();
    });
  } else handleRequest(req, res);
});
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
