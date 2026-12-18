# Environment configuration

Backend settings are parsed with Zod before creating the HTTP server. Only `NODE_ENV`, `HOST`, `PORT` and `DATABASE_PATH` enter the immutable configuration object. Invalid settings stop startup; errors name fields without including submitted values. Unrelated shell settings are ignored. This is a configuration boundary, not a general secret scanner.

| Variable | Default     | Accepted values                                 |
| -------- | ----------- | ----------------------------------------------- |
| NODE_ENV | development | development, test, production                   |
| HOST     | 127.0.0.1   | IPv4, IPv6, or localhost; no URL or port suffix |
| PORT     | 4000        | Decimal integer from 1 to 65535                 |

Copy `apps/api/.env.example` to `apps/api/.env` if needed. Backend `dev` and `start` scripts load that optional file using Node's native env-file support. Existing shell variables take precedence. The root workspace scripts run each app in its own directory; root `.env` files are not loaded by the backend. Keep backend settings in its directory rather than passing backend PORT globally when launching both apps.

The frontend currently has no application-specific environment settings. Do not copy the backend `.env` into apps/web. Next.js `NEXT_PUBLIC_*` settings are public build-time values, never a place for credentials. Do not use next.config env mappings for secrets. Frontend imports of backend code are restricted by lint; backend configuration is never returned by the liveness endpoint.

Git excludes `.env*` except `.env.example`, `.envrc`, secrets directories and common private-key files, alongside local databases and models. Ignore patterns do not protect already tracked files and cannot detect secrets pasted into source or examples. Example files must contain non-sensitive defaults only.

No placeholder encryption/auth/provider keys are introduced. Those settings will be required and validated when their owning services are implemented.

`DATABASE_PATH` defaults to `data/setudb.sqlite`. It accepts a local filesystem path or `:memory:`; empty strings, NUL bytes, surrounding whitespace and `file:` URIs are rejected. See [persistence](persistence.md).

HTTP startup additionally requires AUTH_SECRET and AUTH_ORIGIN, validated separately before opening storage. See [authentication](authentication.md). BOOTSTRAP_TOKEN authorizes the local command and optional first-run browser setup; it is never returned by the server. Remove it after owner creation.
