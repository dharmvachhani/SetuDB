# Scaffold tooling decisions

The frontend uses `next dev --webpack` and `next build --webpack` with Tailwind's PostCSS integration: https://tailwindcss.com/docs/installation/framework-guides/nextjs . This avoids the Turbopack CSS worker-port failure observed in the development environment. Cache Components and partial-prefetch options from the generated scaffold were removed because no application feature depends on them.

ESLint 10 runs maintained `typescript-eslint`, the official Next plugin and React Hooks recommended rules directly. The generated eslint-config-next preset depended on react/import/jsx-a11y plugin releases whose declared peers excluded ESLint 10. Those presets are not silently forced into an unsupported combination. Generic React, import and JSX accessibility preset coverage is currently absent; accessibility and import boundary checks must be added with compatible tooling during SDB-002. Backend lint still uses TypeScript unused-code checks until that task.

The configuration change is an initialization compatibility fix, not evidence of security or accessibility coverage.
