# Contributing to SetuDB

SetuDB is early-stage software. Read the [README](README.md) and [architecture guide](docs/architecture/README.md) before changing code. Backend services belong in apps/api; apps/web is frontend only.

Discuss substantial changes in a GitHub issue and keep pull requests focused. Fork the repository, create a branch and install with Node 24 and pnpm 11.14.0 using `pnpm install --frozen-lockfile`.

Run `pnpm format`, `pnpm check` and `pnpm build`. Add tests for changed behavior and report anything not verified. Update documentation. Use Conventional Commits. Do not include secrets, local databases, customer records or model downloads.

Useful initial contributions include setup reproducibility, documentation corrections and failure-path tests. Respect the code of conduct. Contributions are provided under the repository's Apache-2.0 license.
