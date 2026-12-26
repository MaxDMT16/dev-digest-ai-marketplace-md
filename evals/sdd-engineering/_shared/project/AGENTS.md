# Orders service

HTTP API where customers list and cancel their own orders. TypeScript, Fastify, Vitest.

- `src/domain/`: order rules and the repository interface.
- `src/application/`: use cases.
- `src/infrastructure/`: repository implementations.
- `src/http/`: routes and authentication.
- `test/`: one test file per use case or route.

Architecture rules: [docs/architecture.md](docs/architecture.md).

## Checks

- Types: `npm run typecheck`
- Linter: `npm run lint`
- Tests: `npm test`

## When a spec is needed

For 3 or more changed files, a new dependency, a public API change or a change to authentication. Smaller changes are
made directly.
