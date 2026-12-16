# Architecture

SetuDB is a self-hosted AI Database Gateway. This is the target architecture; implementation status is tracked separately.

```mermaid
flowchart TD
 UI[Dashboard and playground] --> S[Authenticated modular services]
 MCP[MCP Streamable HTTP] --> S
 REST[Versioned REST] --> S
 S --> P[Workspace and governance policy]
 P --> Q[AST validation and bounded query engine]
 Q --> A[Read-only database adapters]
 A --> DB[(Customer databases)]
 S --> M[(SQLite metadata via Drizzle)]
 S --> AI[Explicitly authorized AI providers]
 Q --> AUD[Sanitized audit metadata]
```

Credential encryption keys live outside SQLite. No decrypted credentials enter client bundles or API responses. AI tool calls use the same gateway services. Context and schema responses are filtered by policy. Runtime caches are bounded and revocation aware. Local inference is optional and runs behind a bounded worker boundary. See project-management/decisions for accepted decisions and docs/PRODUCT_REQUIREMENTS.md for the full contract.
