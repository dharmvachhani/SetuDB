# Owner bootstrap and authentication

Owner setup supports the local CLI and an operator-token-gated browser wizard (ADR-005). Generate a random token (for example `openssl rand -hex 32`) and set `BOOTSTRAP_TOKEN` in the backend's private environment. Invoke `pnpm --filter @setudb/api bootstrap` and supply one JSON object on stdin with `name`, `email`, `password` and `token`, then EOF. Prefer a private stdin pipe or file descriptor; do not put the password/token in command arguments or shell history. Example field names are documentation only; never commit a real input file.

The password must be 12–128 characters and the token 32–256 characters. The CLI reports only success or a generic failure. Remove BOOTSTRAP_TOKEN after success. Re-running bootstrap cannot replace an existing owner even with a correct token. Normal public signup is disabled; browser setup requires the explicitly configured operator token and is disabled after initialization. Email is initially unverified; no email-delivery ownership verification is claimed.

The transaction records a single instance owner and credential account. The browser wizard creates the owner, then asks them to sign in and create a workspace. Back up the metadata database before upgrades. Never delete the owner marker to reset ownership.

## Sessions

Before HTTP startup set `AUTH_SECRET` to at least 32 random characters (generate with `openssl rand -hex 32`) and `AUTH_ORIGIN` to the canonical origin with no trailing slash. Keep the secret persistent and private; no default is provided. Production requires HTTPS. Non-production permits HTTP only on localhost/loopback. Place the UI and `/api/auth` behind the same origin for browser use; do not expose backend secrets to Next.js.

Supported backend routes: POST `/api/auth/sign-in/email`, POST `/api/auth/sign-out`, GET `/api/auth/get-session`, GET `/api/auth/list-sessions`, POST `/api/auth/revoke-session`, POST `/api/auth/revoke-sessions`, POST `/api/auth/revoke-other-sessions`. All POSTs require an exact `Origin: <AUTH_ORIGIN>` header, including curl clients. Other auth routes return 404. Credentials are JSON with email/password. Bodies are limited to 8 KiB.

Sessions use HttpOnly, SameSite=Lax cookies, plus Secure on HTTPS; they expire after one day and refresh at most hourly. Cookie caching is disabled so database revocation is effective immediately. Better Auth handles session signatures, password verification and rate limiting. Rate counters are process-local and reset on restart; deployment currently supports one backend process. Proxy/IP-aware distributed rate limiting is not claimed. Metadata file protection is essential because it contains session verification material and password hashes.

The UI supports setup, login/logout and workspace creation. SMTP verification, password recovery, MFA and invitations remain future work. Those flows must be added with their own authorization and tests before exposing related endpoints. Authenticated identity alone is not database access permission.

The HTTP adapter uses the immediate socket peer for rate-limit identity and discards client-supplied proxy IP headers. Behind a proxy, clients therefore share that proxy bucket until explicit trusted-proxy configuration is implemented.

## Browser first run

Copy apps/api/.env.example to apps/api/.env, set a random AUTH_SECRET and random BOOTSTRAP_TOKEN (generate each independently with `openssl rand -hex 32`), and set AUTH_ORIGIN to the browser's exact origin. For `pnpm dev`, use `http://localhost:3000` if that is the address opened in the browser. Start both apps, open the UI, provide the setup token and owner details, sign in, then create a workspace. Remove BOOTSTRAP_TOKEN after success; later attempts cannot replace the owner. The wizard reports backend connectivity failures and disabled setup explicitly.

GET /api/setup returns only initialization flags; POST /api/setup requires the token plus the exact Origin header and an 8 KiB maximum body. Setup permits five attempts per process per minute. CLI setup remains usable if you do not want to enable browser setup. Do not expose initial setup over plaintext on a remote network.
