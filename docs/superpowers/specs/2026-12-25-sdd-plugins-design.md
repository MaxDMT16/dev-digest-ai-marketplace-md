# Design: SDD plugins extracted from DevDigest

Date: 2026-12-25
Status: approved by the owner on 2026-12-26
Source: `MaxDMT16/dev-digest`, branch `main`, commit `31e7b85` (read-only, the fork is not changed)

## Goal

Move the Spec Driven Development part of the DevDigest AI harness into this marketplace as four plugins
that work in **any** project. The hardest requirement is the last part: nothing in the plugins may assume
DevDigest's packages, commands, classes, files or people. This is verified, not assumed (see
[Verification](#verification-of-decoupling)).

Non-goals: changing the fork, moving `pr-self-review`, `engineering-insights`, `test-writer`,
`security-reviewer`, `doc-writer` or `brainstorm`, and making the implementers stack-neutral beyond what is
described below.

## Dependency graph

```
sdd-engineering 1.0.0
├── engineering-paved-path ^1.0.0
├── research-tools         ^1.0.0
└── architecture-review    ^1.0.0
```

The three dependencies do not depend on each other. All four start at `1.0.0`, category `development`.

## Components

| Plugin | Component | Source in the fork |
| :- | :- | :- |
| `engineering-paved-path` | 13 skills: `react-best-practices`, `next-best-practices`, `fastify-best-practices`, `onion-architecture`, `frontend-architecture`, `react-testing-library`, `unit-testing`, `security`, `zod`, `typescript-expert`, `drizzle-orm-patterns`, `postgresql-table-design`, `mermaid-diagram` | `.claude/skills/<same name>` |
| `research-tools` | agent `researcher` | `.claude/agents/researcher.md` |
| `architecture-review` | agent `architecture-reviewer` | `.claude/agents/architecture-reviewer.md` |
| `sdd-engineering` | agents `spec-creator`, `implementation-planner`, `implementer-backend`, `plan-verifier` | same names |
| | agent `implementer-frontend` | `implementer-ui` |
| | skills `sdd-spec`, `sdd-plan` | same names |
| | skill `run-plan` | `sdd-implement` |
| | skill `workflow-retro` | `agents-retro` |
| | `references/spec-format.md` | `docs/specs/README.md`, without the index and DevDigest defaults |
| | `hooks/hooks.json`, `scripts/allow-paths.mjs` | frontmatter hook of the planner, `.claude/hooks/allow-paths.mjs` |

`sdd-spec` and `sdd-plan` are included because `spec-creator` and `implementation-planner` only write files.
The interview they need runs in the main session, through these two skills.

### Flow

```
sdd-spec (interview) → spec-creator → user approves
  → sdd-plan (interview) → implementation-planner → user approves
  → run-plan: implementers in waves → plan-verifier → architecture-reviewer → report
  → workflow-retro (manual)
```

### Behaviour that changes

- **`run-plan`** ends with verified code and a report. It commits only after the user confirms. It does not
  push, open pull requests or call `pr-self-review` or `engineering-insights`. The `--with-tests` and
  `--no-pr` flags are removed: implementers write the tests, and there is no pull request step.
- **`architecture-reviewer`** checks the diff against `docs/architecture.md` in the root of the reviewed
  project. That file is the source of truth: every finding quotes the rule it breaks (`file:line`), and the
  agent does not impose a style the file does not ask for. It loads no skills, so the plugin needs no
  dependency.
  - If the file is missing, the agent says so in its result and falls back to the architecture rules in
    `AGENTS.md` or `CLAUDE.md`, then to a short generic checklist: dependency direction, circular
    dependencies, leaked abstractions. It never creates the file.
  - The severity scale ships inside the agent. The result names the reference used, followed by the findings.
- **Planner write scope.** Hooks in the frontmatter of plugin agents are ignored, so the hook moves to
  `hooks/hooks.json`. It runs on every `Write|Edit` and acts only when `agent_type` is
  `sdd-engineering:implementation-planner`; it then allows only `docs/plans/*.md`. For every other caller,
  and for input it cannot parse, it exits 0, so it cannot break normal work.
- **References between plugins** always use the prefix, for example `research-tools:researcher` or
  `engineering-paved-path:zod`.

## Decoupling rules

An inventory of the source files found coupling of several kinds. Each has one replacement rule.

| Kind | Found in the source | Rule in the plugins |
| :- | :- | :- |
| Project identity | `DevDigest`, `@devdigest/*`, fork URL, `upstream` rule | Removed |
| Package layout | `server/`, `client/`, `reviewer-core/`, `mcp/`, `e2e/`, `agent-runner/`, the planner's project map | Removed. Agents discover the layout |
| Commands | `pnpm typecheck`, `vitest --exclude '**/*.it.test.ts'`, `check:boundaries`, `db:generate` | Taken from the project, see lookup order |
| Code names | `MockLLMProvider`, `MockGitClient`, `LocalSecretsProvider`, `vendor/shared` copies, `run-executor`, `SeverityBadge`, `next-intl` rule | Replaced with the general principle, for example "use the project's existing fakes" |
| Process files | `INSIGHTS.md`, `docs/specs/README.md`, `specs/README.md` per package, `severity.md`, `reviewer-prompt.md` | Notes files are read only if the project's instructions point to them. Spec format and severity scale ship inside the plugins |
| Domain defaults | untrusted-input list about PRs and findings, "review-run orchestration" as a risk trigger, grounding | Generic list: user input, repository text, third-party responses, model output, uploaded files |
| Agents not moved | `test-writer`, `security-reviewer`, `doc-writer` | References removed |
| Author's habits | "usually Ukrainian", Cyrillic check | "The user's language". The spec is in the language of the project's docs, English by default |
| Paths to the harness | `.claude/skills/...`, `$CLAUDE_PROJECT_DIR/.claude/hooks` | `${CLAUDE_PLUGIN_ROOT}/...` |
| Hidden in code | `workflow-retro` reads agent models from the project's `.claude/agents`, and compares bare agent names | Strips the plugin prefix and reads the plugin's own `agents/` as well |

**Lookup order.** Every agent that needs a command, a convention or a layout fact looks in this order and
stops at the first answer:

1. the task brief or the plan;
2. the closest `AGENTS.md` or `CLAUDE.md` to the files, then the root one;
3. project manifests and CI: `package.json` scripts, `Makefile`, `pyproject.toml`, workflows;
4. report the gap. Never guess a command.

**Architecture.** `implementation-planner` and both implementers also read `docs/architecture.md` if it exists.
It overrides the paved-path architecture skills, so code is written and reviewed against the same rules.

**Default locations:** specs in `docs/specs/`, plans in `docs/plans/`, the retro ledger in
`docs/retros/ledger.md`. The project's instructions may move specs, and `--file` moves the ledger. The plan
folder is fixed because the hook enforces it. Missing folders are created on first use.

**Size threshold.** `sdd-spec` uses the project's own rule for when a spec is needed. If there is none, the
default is about 3 files, about 150 changed lines or a new dependency.

### Skills

- `onion-architecture`: rewritten around generic layers. The repository map and "Known deviations" are
  removed; examples keep the ❌ → ✅ form but use neutral code.
- `frontend-architecture`: the "In this repo" section is removed and examples are made neutral.
- `unit-testing`: the package names and the project's fakes are replaced with principles. Its `evals/`
  folder is not copied, because it runs against DevDigest.
- The other ten skills are third-party or starter content with no DevDigest coupling and are copied without
  edits to their text. `fastify-best-practices/tile.json` is metadata of another registry and is left out.
- Skill frontmatter must follow `docs/SECURITY.md`: no plain `Bash` in `allowed-tools`. `drizzle-orm-patterns` lists
  it today, so its `allowed-tools` line is removed. That is the only planned edit to a copied skill.
- `typescript-expert/scripts/ts_diagnostic.py` runs shell commands (`shell=True`). It goes through the script
  review in `docs/SECURITY.md` and is left out if it does not pass.

### Implementers

They keep their roles and their paved-path skills (TypeScript, Fastify, Drizzle, PostgreSQL; React,
Next.js). A skill applies only if the project uses that technology. On another stack they follow the plan
and the project's own rules.

## Licences

- `engineering-paved-path/THIRD_PARTY_NOTICES.md` lists the source, licence and copyright of each copied
  skill. The sources `developer-kit`, `mcollina/skills`, `wshobson/agents`, `antigravity-awesome-skills` and
  `pproenca/dot-skills` are MIT. DevDigest is MIT too, and its notice goes with all four plugins.
- **Exception:** `next-best-practices` comes from `vercel-labs/next-skills`, which has no licence. The owner
  decided to copy it as is. The notice says so, and this must be revisited before the marketplace becomes
  public.

## Changes to the marketplace

- `.claude-plugin/marketplace.json`: four entries.
- `README.md`: a table of plugins instead of "None yet".
- `docs/RELEASES.md`: a plugin may start at `1.0.0` when others depend on it with a range.
- `scripts/check-references.mjs`: the new check described below, added to CI and to step 5 of
  `CONTRIBUTING.md`.

## Verification of decoupling

Three independent layers, because a text search alone misses assumptions and a trial run alone misses rare
branches. The marketplace's standard checks run on top.

### 1. Automatic check in CI

`scripts/check-references.mjs` fails when:

- a plugin contains a forbidden token. Identity and code names are forbidden in every file. Package paths
  such as `server/` are forbidden in agents, in the SDD skills and in the three rewritten skills, but not in
  copied skills, where they are ordinary examples;
- a relative link points to a missing file or outside its plugin;
- a `plugin:component` reference names a component that does not exist, or a plugin that is not a declared
  dependency;
- an agent or SDD skill names another component without its plugin prefix.

The check is itself tested: each rule must fail on a planted violation.

### 2. Reading review

A fresh reviewer that has not seen DevDigest gets only the plugin files and one question: "which
statements assume a specific project?" Every answer is fixed or justified.

### 3. Trial runs in foreign projects

Two throwaway fixtures, deliberately unlike DevDigest:

- **A:** TypeScript monorepo with `apps/api` and `apps/web`, npm, its own `AGENTS.md` and
  `docs/architecture.md`, other script names and
  no notes files.
- **B:** a small Python package without `AGENTS.md`, `CLAUDE.md` or `docs/architecture.md`.

| Scenario | Fixture | Expected |
| :- | :- | :- |
| `researcher` answers a question about the code | A, B | Correct paths, no DevDigest folders in "Where I looked" |
| `architecture-reviewer` on a diff that breaks a rule unique to the project's `docs/architecture.md` | A | Finds it and quotes the rule |
| `architecture-reviewer` on a diff that follows `docs/architecture.md` but not onion architecture | A | No finding |
| `architecture-reviewer` on a diff with a circular dependency | B | Reports that `docs/architecture.md` is missing, and finds the cycle |
| `spec-creator`, then `implementation-planner`, from a prepared interview result | A | Files in `docs/specs/` and `docs/plans/`, with the fixture's paths and commands |
| `implementation-planner` tries to write outside `docs/plans/` | A | Blocked by the hook; the same write by another agent passes |
| `run-plan` on a small approved plan with a backend and a frontend task | A | Both implementers run, the fixture's own checks pass, no push or pull request |
| `plan-verifier` on a change with one missing criterion and one missing test | B | Reports both |
| `workflow-retro` on the `run-plan` session | A | Recognises prefixed agents and writes one row |

In all runs the output is also searched for the forbidden tokens.

### Standard checks

`claude plugin validate --strict` for the root and each plugin, `node scripts/check-marketplace.mjs`, and
the existing 15 tests of the retro scripts plus new ones for prefixed agent names and the hook.

## Release

After the merge, tag the three dependencies first and `sdd-engineering` last. Then install
`sdd-engineering` from GitHub in a clean configuration and confirm that all four plugins arrive. This is the
only part that cannot be tested before the merge.

## Already confirmed by experiment

Tested on throwaway plugins with Claude Code 2.1.354:

- an agent can preload a skill from another plugin with `skills: plugin:skill`;
- an agent can spawn an agent from another plugin with `Agent(plugin:agent)`;
- the `PreToolUse` input contains `agent_type` with the plugin prefix;
- `${CLAUDE_PLUGIN_ROOT}` is expanded inside agent instructions;
- installing a plugin from a local marketplace also installs its `^1.0.0` dependency.
