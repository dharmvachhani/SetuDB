# Frontend shell and health

The Next.js frontend provides Overview, Workspaces and Settings views with keyboard-focus indicators, a skip link and a collapsible mobile menu. Settings stores only the browser theme preference in localStorage. No server credential or database access occurs in frontend code.

Overview checks `/api/ready` on demand and reports checking/ready/unavailable states. GET `/api/health` remains process liveness; GET `/api/ready` checks SQLite and returns 503 while draining or when the probe fails. Neither endpoint certifies database governance or overall security. Responses are no-store and expose no internal error details.

Workspaces requests the authenticated backend list and presents explicit loading, empty, unauthenticated and error states. A login form is not part of this shell task; backend session setup is documented separately. Planned gateway modules are described, not represented as working navigation pages or fabricated metrics.

During development Next.js forwards `/api/*` to the loopback backend at port 4000. This is transport configuration only, not a Next API implementation. For production, put both apps behind a reverse proxy with `/api/*` routed to the Node backend and other paths to the frontend. Set AUTH_ORIGIN to that public origin. Local login POSTs require the configured exact origin as described in authentication.md.

Browser verification: build first, install Chromium with `pnpm --filter @setudb/web exec playwright install chromium`, then run `pnpm --filter @setudb/web test:e2e`. Tests simulate backend responses to exercise UI states; backend integration tests and live HTTP smoke checks separately verify server behavior. No comprehensive accessibility certification is claimed.
