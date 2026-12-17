# Owner bootstrap and authentication

Owner setup is local-only. Generate a random token (for example `openssl rand -hex 32`) and set `BOOTSTRAP_TOKEN` in the backend's private environment. Invoke `pnpm --filter @setudb/api bootstrap` and supply one JSON object on stdin with `name`, `email`, `password` and `token`, then EOF. Prefer a private stdin pipe or file descriptor; do not put the password/token in command arguments or shell history. Example field names are documentation only; never commit a real input file.

The password must be 12–128 characters and the token 32–256 characters. The CLI reports only success or a generic failure. Remove BOOTSTRAP_TOKEN after success. Re-running bootstrap cannot replace an existing owner even with a correct token. There is no public bootstrap or signup endpoint. Email is initially unverified; no email-delivery ownership verification is claimed.

The transaction records a single instance owner and credential account. Workspace permissions and a browser setup wizard are separate tasks. Back up the metadata database before upgrades. Never delete the owner marker to reset ownership.
