<div align="center">

# SetuDB

### Your database. Your AI. Your rules.

**An open-source AI Database Gateway for secure, governed access to your data.**

[Getting started](#getting-started) · [Architecture](#architecture) · [Roadmap](#roadmap) · [Contributing](#contributing) · [License](#license)

</div>

---

SetuDB is being built to connect your databases to AI clients through the Model Context Protocol (MCP) and REST APIs. The goal is to give you control over which databases, tables, columns, and rows an AI client can access, with business context and privacy policies applied at the gateway.

Self-host the gateway, choose your AI provider, and keep control of your data. The planned MCP and REST interfaces will work without an LLM API key or a local AI model.

> **Development status:** SetuDB is in early development. The repository currently contains a standalone Node.js/TypeScript backend with SQLite metadata persistence and a liveness endpoint and a responsive Next.js console. Operator-authorized setup, browser sign-in, sessions and workspace management are available; database connections, governance, MCP, and AI features are not implemented yet. Do not connect production data. See [progress](project-management/PROGRESS.md) and [known blockers](project-management/BLOCKERS.md).

## What SetuDB is building

The planned workflow is:

1. Connect a database using dedicated read-only credentials.
2. Discover its schema and add business context.
3. Review sensitive fields and approve access policies.
4. Authorize an MCP client or create a scoped API key.
5. Run queries through a shared policy and query-validation pipeline.

| Planned capability                 | Purpose                                                                                           |
| ---------------------------------- | ------------------------------------------------------------------------------------------------- |
| Database adapters                  | Connect MySQL, PostgreSQL, and SQLite through a consistent interface.                             |
| Schema Explorer and Context Studio | Describe tables, relationships, terminology, and business metrics.                                |
| Privacy and governance             | Apply default-deny policies, sensitive-field restrictions, and authorized result transformations. |
| Governed SQL execution             | Validate supported SQL, enforce access policies, and bound query resource usage.                  |
| MCP and REST                       | Give authorized clients access to schema, context, and read-only queries.                         |
| Bring your own AI                  | Use approved cloud providers, compatible endpoints, or optional local inference.                  |
| Audit and readiness                | Review access decisions and assess configuration without retaining raw query results by default.  |

These are roadmap commitments, not currently available features. Detailed requirements and acceptance gates are tracked in the [master plan](project-management/MASTER_PLAN.md).

## Architecture

One repository, two applications:

```mermaid
flowchart LR
    Web[Next.js frontend] -->|HTTP| API[Node.js / TypeScript backend]
    Clients[MCP and REST clients] --> API
    API --> Policy[Authorization and governance]
    Policy --> Query[Validated read-only queries]
    Query --> Databases[(Connected databases)]
    API --> Metadata[(SQLite metadata)]
    API --> AI[Optional approved AI providers]
```

This diagram describes the target architecture. The backend owns authentication, database connections, persistence, governance, MCP, REST, OAuth, and AI orchestration. Next.js is used only for the frontend; backend services do not depend on Next.js.

| Layer                             | Technology                                                                  |
| --------------------------------- | --------------------------------------------------------------------------- |
| Backend                           | Node.js, strict TypeScript; native HTTP entry point in the current scaffold |
| Frontend                          | Next.js App Router, React, Tailwind CSS                                     |
| Workspace                         | pnpm                                                                        |
| Metadata storage                  | Embedded SQLite with Drizzle ORM                                            |
| Protocol and validation — planned | Official TypeScript MCP SDK, Zod, dialect-aware SQL AST parsing             |
| Testing                           | Vitest for backend tests; Playwright and Testcontainers coverage planned    |

Read the [architecture guide](docs/architecture/README.md) and [backend/frontend separation decision](project-management/decisions/ADR-003.md).

## Getting started

These instructions run the development scaffold, not a complete gateway installation. Docker installation is planned.

### Prerequisites

- Node.js 24 LTS
- pnpm 11.14.0, matching the repository's `packageManager` field
- Git

### Run locally

```bash
git clone https://github.com/dharmvachhani/SetuDB.git
cd SetuDB
pnpm install
# Configure apps/api/.env as described in docs/development/authentication.md first.
pnpm dev
```

| Application      | Default address                  |
| ---------------- | -------------------------------- |
| Frontend         | http://localhost:3000            |
| Backend liveness | http://127.0.0.1:4000/api/health |

Run either application independently:

```bash
pnpm --filter @setudb/api dev
pnpm --filter @setudb/web dev
```

Check backend liveness:

```bash
curl http://127.0.0.1:4000/api/health
```

Expected response:

```json
{ "status": "ok", "service": "setudb-api" }
```

This endpoint reports process liveness only. It does not verify a database connection or gateway readiness.

### Backend configuration

| Variable | Default     | Description                         |
| -------- | ----------- | ----------------------------------- |
| `HOST`   | `127.0.0.1` | Backend listening interface.        |
| `PORT`   | `4000`      | Backend port, from 1 through 65535. |

Pass environment variables through your shell when starting the backend. No database credentials or AI keys are required for the current scaffold.

### Development verification

The scaffold passes production builds, lint, strict type checks, and backend handler tests. Backend production and frontend production/development HTTP smoke checks also pass. The frontend uses webpack and Tailwind PostCSS to avoid the earlier Turbopack worker-port issue.

Browser interaction tests and broader lint coverage remain planned. See [tooling decisions](docs/development/tooling.md) and [dependency inventory](docs/development/dependencies.md) for current limits.

## Development

Run commands from the repository root:

| Command          | Purpose                                                    |
| ---------------- | ---------------------------------------------------------- |
| `pnpm dev`       | Start both applications in development mode.               |
| `pnpm build`     | Build both applications.                                   |
| `pnpm lint`      | Run ESLint in both apps, including backend promise checks. |
| `pnpm typecheck` | Check TypeScript in both applications.                     |
| `pnpm test`      | Run the current backend request-handler tests.             |
| `pnpm progress`  | Recalculate project progress from task records.            |

Build and run the backend independently:

```bash
pnpm --filter @setudb/api build
pnpm --filter @setudb/api start
```

Run `pnpm format` to format source and configuration, `pnpm format:check` to check formatting, or `pnpm check` for formatting, lint, type checks, and tests. Backend tests are included in strict type checking. Use `pnpm --filter @setudb/api test:watch` during development.

### Repository layout

```text
apps/
  api/                  Node.js/TypeScript backend and tests
  web/                  Next.js frontend
docs/                   Product requirements and architecture
project-management/     Roadmap, tasks, decisions, and verification evidence
scripts/                Project maintenance utilities
```

## Privacy and security direction

SetuDB's design calls for default-deny access, encrypted credentials, explicit authorization for external AI requests, and a shared policy engine across every query interface. Metadata storage is intended to remain embedded, without requiring an external application database. Raw customer query results will not be persisted by default.

These controls are not implemented in the current scaffold. Automated checks alone will not establish production security; adversarial testing and documented limitations are required release gates.

Never include credentials, customer records, tokens, or connection strings in public issues. Do not post exploit details publicly; follow [SECURITY.md](SECURITY.md) for reporting guidance.

## Roadmap

Work is organized into independently tracked tasks across these stages:

- **Foundation:** application tooling, metadata persistence, owner setup, authentication, and workspaces.
- **Data and policy:** database adapters, schema discovery, business context, governance, PII classification, and SQL validation.
- **Client access:** MCP, OAuth, REST APIs, API keys, and team permissions.
- **AI and operations:** provider integrations, chat, optional local inference, audit history, and readiness reports.
- **Release preparation:** adversarial testing, containers, installation guides, and release validation.

Follow the [roadmap](project-management/ROADMAP.md), [task backlog](project-management/BACKLOG.md), and [calculated progress](project-management/PROGRESS.md). The [current task handoff](project-management/CURRENT_TASK.md) records the next engineering steps.

## Contributing

Contributions to implementation, tests, documentation, and design are welcome.

1. Read [AGENTS.md](AGENTS.md), the [master plan](project-management/MASTER_PLAN.md), and the relevant architecture decisions.
2. Check the [backlog](project-management/BACKLOG.md) and [existing issues](https://github.com/dharmvachhani/SetuDB/issues) before starting. Discuss substantial changes in an issue.
3. Keep each change focused and add tests for changed behavior where appropriate.
4. Run `pnpm lint`, `pnpm typecheck`, and `pnpm test`. Report build failures and unverified checks accurately.
5. Update relevant documentation and task evidence, then open a pull request describing the change and its validation.

Use Conventional Commits and include the task ID when working on a tracked task. Never commit secrets, local databases, or downloaded models.

Documentation improvements and reproducible development-setup reports are useful starting points. See [CONTRIBUTING.md](CONTRIBUTING.md), [SECURITY.md](SECURITY.md), and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).

## License

SetuDB is licensed under the [Apache License 2.0](LICENSE).

Environment values are validated before backend startup. For optional `.env` loading, accepted values and secret-handling boundaries, see [environment configuration](docs/development/environment.md).

Backend metadata is stored in SQLite. See [persistence and migrations](docs/development/persistence.md) for paths, in-memory mode and backup guidance. Database connection and governance features are still planned.

Before starting the backend, configure its required auth secret and origin, then create the owner through the setup wizard or local CLI. See [owner bootstrap and sessions](docs/development/authentication.md).

The console includes Overview, Workspaces and browser appearance settings. See [frontend and health](docs/development/frontend.md), [workspace authorization](docs/development/workspaces.md) and [safe logging](docs/development/logging.md).
