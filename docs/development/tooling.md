# Scaffold tooling decisions

The frontend uses `next dev --webpack` and `next build --webpack` with Tailwind's PostCSS integration: https://tailwindcss.com/docs/installation/framework-guides/nextjs . This avoids the Turbopack CSS worker-port failure observed in the development environment. Cache Components and partial-prefetch options from the generated scaffold were removed because no application feature depends on them.

ESLint 10 runs maintained `typescript-eslint`, the official Next plugin and React Hooks recommended rules directly. The generated eslint-config-next preset depended on react/import/jsx-a11y plugin releases whose declared peers excluded ESLint 10. Those presets are not silently forced into an unsupported combination. Generic React, import and JSX accessibility preset coverage is currently absent; accessibility and import boundary checks must be added with compatible tooling during SDB-002. Backend lint uses ESLint with type-aware promise checks. Both apps reject selected cross-app imports; these lint rules are developer safeguards, not a runtime security boundary. Broad accessibility rules remain deferred because the available jsx-a11y release excludes ESLint 10 from its declared peers.

The configuration change is an initialization compatibility fix, not evidence of security or accessibility coverage.

## Formatting and tests

Prettier checks source, configuration, README and development docs; generated files, lockfiles and historical task/requirement documents are excluded. Vitest runs backend tests in a Node environment and fails on an empty suite. A separate no-emit TypeScript configuration includes tests without including them in production output. `pnpm check` runs formatting, lint, strict type checks and tests.
