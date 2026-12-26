# engineering-paved-path

Skills with the recommended way to build TypeScript web projects. Claude loads a skill when the task needs it;
you can also call one directly, for example `/engineering-paved-path:zod`. The exception is `next-best-practices`,
which only Claude loads (`user-invocable: false`).

| Area | Skills |
| :- | :- |
| Frontend | `react-best-practices`, `next-best-practices`, `frontend-architecture` |
| Backend | `fastify-best-practices`, `onion-architecture`, `drizzle-orm-patterns`, `postgresql-table-design` |
| Testing | `unit-testing`, `react-testing-library` |
| Shared | `typescript-expert`, `zod`, `security`, `mermaid-diagram` |

Rules of your project (`AGENTS.md`, `CLAUDE.md`, `docs/architecture.md`) win over these skills.

The plugin has no hooks or scripts and contacts no services. Most skills are copies of open-source work, see
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
