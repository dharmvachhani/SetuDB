# Architecture

SetuDB uses a standalone Node.js/TypeScript backend and a Next.js frontend in one pnpm workspace.

```mermaid
flowchart TD
 UI[apps/web: Next.js frontend] -->|HTTP| API[apps/api: Node.js TypeScript]
 MCP[MCP clients] --> API
 REST[REST clients] --> API
 API --> AUTH[Authentication and workspace authorization]
 AUTH --> POLICY[Shared governance and query engine]
 POLICY --> DB[(Customer databases)]
 API --> META[(SQLite metadata via Drizzle)]
 API --> AI[Explicitly authorized AI adapters]
```

The diagram describes the target. Currently only the frontend development page and backend liveness endpoint exist. Backend services never depend on Next.js. All credentials, persistence, protocol handlers and policy enforcement belong to apps/api. Next.js contains UI only. Production routing is planned through a same-origin reverse proxy. See ADR-003 for the stack amendment and the task tracker for incomplete features.
