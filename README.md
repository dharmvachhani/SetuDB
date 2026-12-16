# SetuDB

**Your database. Your AI. Your rules.**

An independent open-source AI Database Gateway under development. Not ready for production data.

- `apps/api`: standalone Node.js/TypeScript backend. Currently exposes only `GET /api/health` (liveness).
- `apps/web`: Next.js frontend only. Currently a development status page.

Use Node.js 24 LTS and pnpm 11.14.0. Run `pnpm install`, then `pnpm dev` for both processes, or `pnpm --filter @setudb/api dev` / `pnpm --filter @setudb/web dev` separately. Backend defaults to 127.0.0.1:4000; frontend defaults to port 3000. Gateway features are not implemented.

`pnpm build`, `pnpm lint`, `pnpm typecheck`, and `pnpm test` run workspace checks. The initial backend tests use Node's test runner; the broader Vitest suite remains planned. `pnpm progress` regenerates task counts.

See [architecture](docs/architecture/README.md), [stack decision](project-management/decisions/ADR-003.md), [progress](project-management/PROGRESS.md) and [requirements](docs/PRODUCT_REQUIREMENTS.md). Intended license: Apache-2.0; full license remains an initialization task.
