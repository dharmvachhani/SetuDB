# SetuDB product requirements

Build a production-grade, self-hosted, open-source project named **SetuDB**.

SetuDB is an independent project and must not contain references, dependencies, branding or integrations specific to any other existing business or product.

**Product category:** Open-source AI Database Gateway.

**Tagline:** Your database. Your AI. Your rules.

**Core proposition:** Turn any supported database into a secure, governed, context-aware MCP server in minutes.

SetuDB allows application owners to connect their databases, discover database schemas, manage business context, configure granular data access policies, protect sensitive information, expose MCP tools and REST APIs, and interact with their data using cloud or local AI models.

The project must prioritize:

- Privacy by default.
- Security by design.
- Developer experience.
- Simple self-hosting.
- Minimal infrastructure dependencies.
- Model independence.
- Extensibility.
- Production reliability.
- Open-source adoption.

Do not build a traditional database management application or a generic business intelligence platform. Build an infrastructure gateway between databases and AI.

---

## Technology stack

Use a pnpm workspace with a standalone Node.js/TypeScript API and a Next.js frontend.

| Component | Technology |
|---|---|
| Runtime | Node.js LTS |
| Language | TypeScript with strict mode |
| Application framework | Next.js App Router |
| Backend | Standalone Node.js API and modular server services |
| Frontend | React |
| Styling | Tailwind CSS |
| UI components | shadcn/ui |
| Icons | Lucide |
| Internal application database | Embedded SQLite |
| ORM | Drizzle ORM |
| Runtime caching | In-memory cache |
| Validation | Zod |
| Authentication | Established, maintained authentication library |
| MCP | Official TypeScript MCP SDK |
| SQL validation | Dialect-aware SQL AST parser |
| MySQL adapter | mysql2 |
| PostgreSQL adapter | pg |
| AI integration | Vercel AI SDK or equivalent provider abstraction |
| Local AI | Hugging Face Transformers.js |
| Optional local inference | Ollama and OpenAI-compatible local endpoints |
| Data visualization | Recharts |
| Data tables | TanStack Table |
| Logging | Pino |
| Unit testing | Vitest |
| End-to-end testing | Playwright |
| Database integration testing | Testcontainers |
| Package manager | pnpm |
| API documentation | OpenAPI |
| Containerization | Docker |
| CI/CD | GitHub Actions |
| License | Apache License 2.0 |

Use current stable, mutually compatible versions of dependencies.

Verify library compatibility and licensing before installation.

Do not introduce Redis, RabbitMQ, Kubernetes, external application databases or separate microservices in the default installation.

### Internal database requirements

Use SQLite as the default embedded metadata database.

Store:

- Users and sessions.
- Workspaces and memberships.
- Encrypted database connection configurations.
- Schema snapshots.
- Business context.
- Governance policies.
- PII classifications.
- OAuth clients and authorization records.
- API key metadata.
- AI provider configurations.
- Audit events.
- Application settings.
- Optional conversation history.

Use in-memory storage only for temporary data, caching and runtime state.

Support an optional in-memory SQLite mode for automated testing and disposable demonstrations.

Enable SQLite WAL mode where appropriate, configure safe concurrency behavior and implement database migrations.

Persist the SQLite database in a Docker-mounted volume.

Never require users to install a separate database to run SetuDB.

Do not automatically replicate or permanently store connected customer database records inside SetuDB.

---

## Application foundation

Build the application shell and internal services.

Features:

- Embedded SQLite database.
- Drizzle migrations.
- Application configuration.
- First-run setup wizard.
- Initial owner account creation.
- Secure session management.
- Workspace management.
- Global error handling.
- Structured logging.
- Application health endpoints.
- Dashboard layout.
- Dark and light themes.
- Responsive navigation.
- Settings page.

Prevent unauthorized users from claiming an already initialized instance.

Support a secure, explicit first-owner bootstrap process.

---

## Database connection management

Implement an extensible database adapter architecture.

Initial supported databases:

- MySQL.
- PostgreSQL.
- SQLite.

Define a shared adapter interface for:

- Connection testing.
- Connection lifecycle.
- Schema discovery.
- Table discovery.
- Column discovery.
- Relationship discovery.
- Query execution.
- Query cancellation where supported.
- Database capabilities.
- Connection pool management.

Connection management UI must support:

- Add database connection.
- Edit connection.
- Test connection.
- Enable or disable connection.
- Delete connection.
- Connection status.
- Last successful connection.
- Schema synchronization.
- TLS settings.
- Connection timeout.
- Query timeout.
- Maximum connections.
- Maximum returned rows.

Accept both connection strings and structured connection parameters.

Encrypt database credentials at rest using authenticated encryption.

Use an externally supplied or securely generated persistent encryption key.

Never return decrypted connection credentials to the frontend.

Restrict connection management to authorized administrators.

Protect against unauthorized network access and SSRF through database connection parameters.

Recommend dedicated read-only database credentials during onboarding.

Handle connection deletion safely and revoke associated access.

---

## Schema discovery and Context Studio

Automatically discover:

- Databases and schemas.
- Tables and views.
- Columns.
- Data types.
- Nullable fields.
- Primary keys.
- Foreign keys.
- Unique constraints.
- Index metadata.
- Relationships.
- Database comments.

Do not read actual customer records during schema discovery by default.

Create a schema explorer containing:

- Searchable table list.
- Column details.
- Relationship visualization.
- Table and column descriptions.
- Sensitive-field indicators.
- Access policy indicators.
- Schema synchronization status.

Build a Context Studio where owners can define:

- Business description.
- Database purpose.
- Table descriptions.
- Column descriptions.
- Business terminology.
- Metric definitions.
- Relationships.
- Business rules.
- Example questions.
- Example SQL queries.
- Default timezone.
- Currency information.
- Data exclusion rules.
- Custom AI instructions.

Support automatic context generation using schema metadata and deterministic heuristics.

Optionally enhance context using an approved AI provider.

Do not send metadata to external AI providers without configured authorization.

Allow owners to review, modify, regenerate and approve generated context.

Implement context versioning.

Track schema changes and show added, modified or removed tables and columns.

Revalidate affected permissions after schema changes.

Never automatically grant access to newly discovered tables or columns.

---

## Data governance and AI Privacy Firewall

This is SetuDB's primary differentiation feature.

Implement a centralized policy engine that applies consistently across MCP, REST APIs, chat, previews and query execution.

Support:

### Connection-level permissions

- Allow or deny database access.
- Restrict access by workspace, user, role, OAuth client and API key.

### Table-level permissions

- Allow table.
- Deny table.
- Allow authorized views.

### Column-level permissions

- Allow.
- Deny.
- Mask.
- Redact.
- Anonymize.
- Aggregate-only, where safely enforceable.

### Row-level permissions

- Structured filters.
- User-specific conditions.
- Workspace-specific conditions.
- Database-native row-level security integration where supported.

Use parameterized policy conditions.

Reject unsupported policy combinations instead of silently weakening security.

Do not claim comprehensive row-level or aggregate-only protection until adversarial tests demonstrate enforcement.

### PII detection

Detect potentially sensitive fields using:

- Column names.
- Column descriptions.
- Data types.
- Configurable patterns.
- Optional authorized local sample inspection.
- Local named-entity recognition where appropriate.

Support classification of:

- Email addresses.
- Phone numbers.
- Personal names.
- Physical addresses.
- IP addresses.
- Government identifiers.
- Passport numbers.
- Dates of birth.
- Financial identifiers.
- Payment card numbers.
- Passwords and password hashes.
- API keys.
- Access tokens.
- Other credentials.

Automatically suggest restrictive policies for sensitive fields.

Block credential-like fields by default.

Display detection confidence and allow authorized owner review.

Do not claim that automated PII detection guarantees complete detection.

### Policy security requirements

- Default-deny permissions.
- Explicit allowlists.
- Most restrictive applicable policy takes precedence.
- Newly discovered data remains denied until approved.
- External clients cannot modify governance settings.
- Restrict unauthorized filtering, joins, ordering and aggregation involving protected columns.
- Prevent access to restricted metadata.
- Apply masking before data reaches unauthorized consumers.
- Protect against inference attacks where technically feasible.
- Prefer database-native views and permissions as defense in depth.
- Fail closed when a policy cannot be evaluated safely.

Build a visual governance editor and a privacy firewall activity view.

---

## Secure SQL query engine

Build the central query execution pipeline.

All query entry points must use this same pipeline.

Execution flow:

```text
Incoming request
    ↓
Authentication
    ↓
Workspace and connection authorization
    ↓
SQL parsing
    ↓
Statement validation
    ↓
Table and column policy enforcement
    ↓
Row policy enforcement
    ↓
Resource limits
    ↓
Read-only database execution
    ↓
Result sanitization
    ↓
Audit metadata
    ↓
Authorized response
```

Requirements:

- Permit only supported read-only queries.
- Reject multiple statements.
- Reject INSERT, UPDATE, DELETE, DROP, ALTER, TRUNCATE and other write operations.
- Reject unsafe SELECT variants and database-specific side effects.
- Reject unsafe functions, stored procedures, file access and system operations.
- Block unauthorized system catalogs.
- Validate CTEs, subqueries, unions, aliases and joins.
- Handle quoted identifiers and SQL dialect differences.
- Prevent wildcard selections from bypassing column policies.
- Apply row limits.
- Apply response byte limits.
- Apply execution timeouts.
- Apply concurrency limits.
- Support connection pool limits.
- Support query cancellation where possible.
- Reject unsupported SQL syntax safely.
- Return structured errors without exposing secrets.
- Use database-native read-only permissions.

Do not rely on regular expressions or LLM validation as the primary SQL security mechanism.

Use dialect-aware AST parsing and conservative authorization.

If a query cannot be parsed or its referenced objects cannot be determined accurately, reject it.

Reject unsafe queries instead of silently rewriting them into potentially incorrect business queries.

Implement security regression tests for policy bypass attempts.

---

## MCP server

Build a standards-compliant remote MCP server using the official TypeScript SDK.

Use Streamable HTTP transport according to the applicable MCP specification.

Expose a consistent endpoint, such as:

```text
/mcp
```

Support selecting authorized database connections through tool arguments or connection-scoped endpoints.

Implement three primary MCP tools.

### get_schema

Returns only authorized database metadata.

Input:

```json
{
  "connection_id": "string",
  "tables": ["optional_table_name"]
}
```

Output:

- Authorized tables.
- Authorized columns.
- Data types.
- Relationships.
- Approved descriptions.

### get_context

Returns authorized business context.

Input:

```json
{
  "connection_id": "string",
  "topic": "optional_business_topic"
}
```

Output:

- Business definitions.
- Approved metric descriptions.
- Relevant instructions.
- Authorized example queries.

Ensure context does not reveal denied tables, columns or sensitive values.

### run_query

Executes an authorized read-only SQL query.

Input:

```json
{
  "connection_id": "string",
  "query": "SELECT COUNT(*) AS total FROM users"
}
```

Output:

- Column definitions.
- Authorized results.
- Returned row count.
- Truncation indicator.
- Execution duration.
- Sanitized error information when applicable.

Also support optional tools:

- `list_connections`
- `explain_query`
- `get_metrics`

Do not require an AI model or LLM API key to use MCP.

Create an MCP management dashboard showing:

- Server URL.
- Server status.
- Available tools.
- Connected clients.
- Client authorization.
- Recent activity.
- Copyable connection instructions.
- Client-specific setup documentation.

Provide integration documentation for compatible MCP clients, including ChatGPT, Claude, Cursor, VS Code and other supported tools.

Verify actual client capabilities before claiming compatibility.

---

## OAuth 2.1 authorization

Implement secure remote MCP authorization according to the current MCP authorization specification.

Use an established authorization server implementation or maintained OAuth libraries.

Do not implement cryptographic protocols from scratch.

Support applicable requirements:

- Authorization code flow.
- PKCE with S256.
- Protected resource metadata.
- Authorization server metadata.
- Secure client registration mechanisms.
- Client management.
- Explicit user consent.
- Scoped access.
- Access token expiration.
- Refresh token rotation where applicable.
- Token revocation.
- Token audience and resource validation.
- Strict redirect URI validation.
- Session management.
- Authorization audit logs.

Example scopes:

```text
connections:read
schema:read
context:read
query:execute
```

Scopes must not override database governance policies.

Expose an OAuth client management UI.

Support revoking individual clients and active authorization grants.

Document HTTPS and reverse proxy configuration requirements.

---

## REST API and API key management

Expose versioned REST APIs.

Example endpoints:

```text
GET  /api/v1/connections
GET  /api/v1/connections/:id/schema
GET  /api/v1/connections/:id/context
POST /api/v1/connections/:id/query
GET  /api/v1/health
```

Implement:

- API key creation.
- API key naming.
- Scoped permissions.
- Connection restrictions.
- Key expiration.
- Key rotation.
- Key revocation.
- Last-used timestamp.
- Rate limiting.
- Usage metadata.
- Secure key verification.

Generate API keys using cryptographically secure randomness.

Store only secure key verification material and a non-sensitive identifying prefix.

Display the complete API key only once during creation.

Do not expose credentials in logs, analytics or API responses.

Generate OpenAPI documentation and an interactive API reference.

Provide cURL, JavaScript, TypeScript and Python integration examples.

Ensure REST APIs use the same authorization and query policy engine as MCP.

---

## Team and workspace management

Implement a workspace-based authorization model.

Initial roles:

- Owner.
- Admin.
- Analyst.
- Developer.
- Viewer.

Support:

- User invitations.
- Accepting invitations.
- User removal.
- Role assignment.
- Per-connection access.
- Permission management.
- Workspace isolation.
- Session revocation.
- Ownership transfer with appropriate safeguards.

Use secure, expiring invitation links.

Make email delivery optional for self-hosted environments.

Allow administrators to copy invitation links when SMTP is not configured.

Validate authorization on the server for every relevant action.

Prevent cross-workspace data access through IDs, caches, API keys, OAuth grants and background tasks.

---

## AI providers and Chat Playground

Implement provider-independent AI orchestration.

Support Bring Your Own LLM.

Initial providers:

- OpenAI.
- Anthropic.
- Google Gemini.
- OpenRouter.
- OpenAI-compatible endpoints.
- Ollama.

Provider configuration must support:

- API key.
- Custom base URL where applicable.
- Model selection.
- Connection testing.
- Request timeout.
- Maximum output tokens.
- Usage metadata.

Encrypt provider credentials.

Allow administrators to control which providers may receive database context or query results.

Build a Chat Playground where users can:

- Select a database connection.
- Select an authorized AI provider.
- Ask natural-language questions.
- Receive generated SQL.
- Review SQL before execution when required.
- Execute validated queries.
- View tabular results.
- Generate charts.
- Ask follow-up questions.
- Copy SQL.
- Export authorized results.
- Manage optional conversation history.

Implement an AI tool-calling workflow using the same internal services as MCP.

Do not let AI-generated SQL bypass the central query engine.

Treat database content as untrusted data, not executable instructions.

Limit tool iterations and context size.

Provide clear indicators when information may be sent to an external AI provider.

Support conversation history being disabled completely.

Avoid persisting raw result sets by default.

---

## Local AI with Hugging Face Transformers.js

Implement optional local inference using Hugging Face Transformers.js.

Use local models for suitable tasks:

- Sensitive-data classification.
- Named-entity recognition.
- Text classification.
- Context embeddings.
- Schema understanding.
- Context retrieval.
- Optional text-to-SQL generation.

Evaluate appropriate pretrained models and model licenses.

Do not train a foundation model from scratch.

Implement:

- Local model catalog.
- Model download.
- Download progress.
- Model cache.
- Model activation.
- Model deletion.
- Hardware capability detection.
- Memory usage safeguards.
- Inference timeouts.
- Configurable model storage directory.
- Local inference status.

Do not download large models automatically on first application startup.

Keep the default installation lightweight.

Provide optional integration with Ollama or other local inference servers for larger language models.

Use worker threads or an appropriate execution boundary for CPU-intensive inference.

Clearly document model accuracy limitations.

Implement a local-only privacy mode that disables external AI provider requests and unauthorized outbound data transfers.

Document that downloading models requires network access unless models have been provisioned locally.

Allow the gateway and MCP server to operate without installing any local AI model.

---

## Dashboard, audit and observability

Build a comprehensive dashboard.

Display:

- Connected databases.
- Discovered tables.
- Protected columns.
- Potential PII fields.
- Authorized MCP clients.
- Active API keys.
- Query activity.
- Successful queries.
- Blocked queries.
- Average query duration.
- Error rates.
- Model usage where available.

Create an audit activity interface.

Record:

- Actor identity.
- Workspace.
- Connection identifier.
- Access method.
- Client identifier.
- Action.
- Policy decision.
- Execution timestamp.
- Duration.
- Returned row count.
- Sanitized error category.

Do not log raw query results.

Do not store full SQL statements by default because they may contain sensitive literals.

Support sanitized SQL fingerprints or redacted query logging.

Implement:

- Configurable audit retention.
- Paginated audit history.
- Search and filtering.
- Structured logs.
- Health checks.
- Readiness checks.
- Graceful shutdown.
- Optional OpenTelemetry integration.

Disable external telemetry by default.

Do not collect identifiable usage data without explicit opt-in.

---

## Developer experience and viral features

Make initial setup exceptionally simple.

### One-click Database to MCP

Build a guided onboarding experience:

1. Connect database.
2. Discover schema.
3. Review sensitive fields.
4. Approve data access policies.
5. Configure authorization.
6. Connect an AI client.
7. Execute the first authorized query.

Target a five-minute setup experience for supported databases with existing read-only credentials and appropriate networking.

Measure this target through real onboarding tests.

### AI Privacy Firewall demonstration

Build a visual interface showing:

- Incoming request.
- Evaluated permissions.
- Allowed resources.
- Restricted resources.
- Rejected queries.
- Sanitized response metadata.

Provide a safe, synthetic demonstration where an AI request for sensitive information is rejected.

### Database AI Readiness Report

Generate a privacy-aware database assessment containing:

- Discovered table count.
- Potential sensitive column count.
- Policy coverage.
- Unprotected sensitive fields.
- Context completeness.
- Read-only access verification where possible.
- Schema relationship quality.
- Recommended improvements.
- MCP readiness checklist.

Implement a transparent scoring methodology.

Do not label a database secure based solely on an automated score.

Allow exporting a sanitized report.

The shareable version must exclude database names, table names, column names, credentials, hostnames and customer data by default.

### Demo mode

Include a realistic synthetic sample database.

Support demonstrating:

- Schema discovery.
- Business context.
- PII protection.
- Policy enforcement.
- MCP tools.
- SQL execution.
- AI analytics.
- Charts.

Demo mode must not require production credentials.

Create a one-command local demo environment.

---

## Security, testing and production hardening

Create a formal threat model.

Review threats involving:

- SQL injection.
- Unsafe SQL functions.
- SQL parser bypasses.
- Broken access control.
- Cross-workspace access.
- OAuth attacks.
- Token replay.
- API key leakage.
- SSRF.
- CSRF.
- XSS.
- Prompt injection.
- Sensitive data inference.
- Credential exposure.
- Malicious database metadata.
- Dependency vulnerabilities.
- Query resource exhaustion.
- Denial of service.
- Unrestricted outbound requests.
- Insecure local model downloads.

Implement unit tests for:

- Policy evaluation.
- SQL parsing and validation.
- PII classification.
- Data masking.
- Encryption and decryption.
- API key verification.
- Permission evaluation.
- Context filtering.

Implement integration tests for:

- MySQL.
- PostgreSQL.
- SQLite.
- Schema discovery.
- Query execution.
- MCP protocol.
- OAuth authorization.
- REST APIs.
- AI provider adapters.
- Workspace isolation.

Implement end-to-end tests for:

- Initial setup.
- Login.
- Database connection.
- Schema discovery.
- Policy configuration.
- MCP client setup.
- API key creation.
- Query execution.
- User invitation.
- Chat workflow.

Implement adversarial security tests to verify that restricted data cannot be accessed through supported query constructs.

Test database failure, timeouts, network interruption, malformed responses and schema changes.

Perform dependency and container vulnerability scanning.

Document known security limitations honestly.

Do not declare the project production-secure solely because automated tests pass.

---

## Docker and public release preparation

Create a production-ready multi-stage Dockerfile.

Requirements:

- Minimal runtime image.
- Non-root user.
- Persistent metadata volume.
- Optional local model volume.
- Health check.
- Graceful shutdown.
- Environment configuration.
- No embedded secrets.
- Next.js standalone output where compatible.
- Support for AMD64 and ARM64 where dependencies permit.

Provide a Docker Compose configuration.

Target installation experience:

```bash
docker compose up -d
```

Document:

- First-time setup.
- Database connections.
- Database read-only user creation.
- Reverse proxy configuration.
- HTTPS configuration.
- OAuth configuration.
- AI provider configuration.
- Local model installation.
- Backup and restoration.
- Upgrades and migrations.
- Troubleshooting.
- Security recommendations.

Implement GitHub Actions for:

- Dependency installation.
- Linting.
- Type checking.
- Unit tests.
- Integration tests.
- Production build.
- Security scanning.
- Docker image builds.
- Release validation.

Prepare versioned releases and GHCR publishing workflows.

Publishing must require explicit authorization.

---

## UI and design requirements

Build a premium developer infrastructure dashboard.

Visual direction:

- Minimal.
- Professional.
- Modern.
- Dark-first with light mode.
- Accessible typography.
- Consistent spacing.
- Subtle animations.
- Clear information hierarchy.
- Responsive layout.
- Keyboard accessibility.

Use a blue or indigo primary brand color, with accessible contrast.

Avoid unnecessary gradients, excessive cards, decorative illustrations and oversized dashboard headings.

Use consistent loading, empty, error and success states.

### Main navigation

```text
Overview

DATA
  Connections
  Schema Explorer
  Context Studio

SECURITY
  Governance
  Privacy Firewall
  Readiness Report

DEVELOPER
  MCP Servers
  OAuth Clients
  API Keys
  API Documentation

AI
  Playground
  AI Providers
  Local Models

ADMINISTRATION
  Team Members
  Audit Logs
  Settings
```

Prioritize the database onboarding workflow and privacy configuration over secondary features.

Do not use fabricated dashboard metrics.

Use actual persisted metrics or clearly identified synthetic demo data.

---

## Engineering standards

Follow these principles throughout implementation.

- TypeScript strict mode.
- Clear module boundaries.
- Separation of UI, business logic and persistence.
- Dependency injection where useful.
- Reusable service interfaces.
- Explicit error handling.
- Zod validation at external boundaries.
- Secure defaults.
- Server-side authorization.
- No secrets in client bundles.
- No unnecessary abstractions.
- No premature microservices.
- No unnecessary external dependencies.
- Accessible UI components.
- Automated tests for critical logic.
- Backward-compatible migrations where possible.
- Documented breaking changes.
- Graceful resource cleanup.

Use Node.js runtime for database connections, filesystem access, native dependencies and local AI inference.

Do not run these modules in an incompatible edge runtime.

Keep database adapter capabilities explicit.

If a database dialect or AI provider does not support a feature, report the limitation instead of implementing unsafe fallbacks.

---

## Open-source requirements

The repository must include:

- Professional README.
- Architecture diagram.
- Quick-start guide.
- Feature documentation.
- Security model.
- SECURITY.md.
- CONTRIBUTING.md.
- CODE_OF_CONDUCT.md.
- Apache 2.0 license.
- Issue templates.
- Pull request template.
- Public roadmap.
- Changelog.
- Example configurations.
- Synthetic sample databases.
- Automated tests.
- Contribution instructions.
- Good first issue suggestions.

Keep essential privacy, governance and security capabilities available in the open-source implementation.

Do not introduce mandatory registration, cloud subscriptions, license verification or external tracking.

Make it easy for contributors to implement new database adapters, AI providers and governance extensions.

---

## Product success metrics

Define optional, privacy-preserving mechanisms to evaluate:

- Time to first successful database connection.
- Time to first MCP query.
- Time to first useful AI answer.
- Schema discovery success rate.
- Authorized query success rate.
- Policy enforcement accuracy.
- PII detection accuracy.
- Query execution latency.
- Installation success rate.
- Application startup time.
- Default memory consumption.

Use benchmark fixtures and synthetic data for performance testing.

Do not implement mandatory product analytics.
