# Frontend shell and health

The Next.js frontend provides Overview, Workspaces and Settings views with keyboard-focus indicators, a skip link and a collapsible mobile menu. Settings stores only the browser theme preference in localStorage. No server credential or database access occurs in frontend code.

Overview checks `/api/ready` on demand and reports checking/ready/unavailable states. GET `/api/health` remains process liveness; GET `/api/ready` checks SQLite and returns 503 while draining or when the probe fails. Neither endpoint certifies database governance or overall security. Responses are no-store and expose no internal error details.

Workspaces requests the authenticated backend list and presents explicit loading, empty, unauthenticated and error states. A session gate provides owner setup, sign-in and sign-out; expired workspace requests return to login. Owners can create workspaces through the UI. Planned gateway modules are described, not represented as working navigation pages or fabricated metrics.

During development Next.js forwards `/api/*` to the loopback backend at port 4000. This is transport configuration only, not a Next API implementation. For production, put both apps behind a reverse proxy with `/api/*` routed to the Node backend and other paths to the frontend. Set AUTH_ORIGIN to that public origin. Local login POSTs require the configured exact origin as described in authentication.md.

Browser verification: build first, install Chromium with `pnpm --filter @setudb/web exec playwright install chromium`, then run `pnpm --filter @setudb/web test:e2e`. The foundation browser test starts the real backend with disposable in-memory SQLite and uses the development transport proxy; it exercises setup, login, workspace creation and logout without API mocks. Separate shell tests simulate responses for visual states. No comprehensive accessibility certification is claimed.
