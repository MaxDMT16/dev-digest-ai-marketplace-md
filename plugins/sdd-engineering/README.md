# sdd-engineering

Spec Driven Development: agree on *what* to build, then on *how*, and let agents do the work in parallel and check
it against the spec.

| Step | You run | Result |
| :- | :- | :- |
| 1 | `/sdd-engineering:sdd-spec <request>` | Claude interviews you; a spec in `docs/specs/` for your approval |
| 2 | `/sdd-engineering:sdd-plan <spec>` | A few questions; a plan in `docs/plans/` for your approval |
| 3 | `/sdd-engineering:run-plan <spec> <plan>` | Code and tests, verified against the spec and reviewed for architecture |
| 4 | `/sdd-engineering:workflow-retro` | What the agents did, what it cost, one row in `docs/retros/ledger.md` |

`run-plan` commits only if you agree. It never pushes or opens a pull request.

## What it needs from your project

Required:

- git, with at least one commit: `run-plan` compares the work with it;
- Node.js 22 or newer: the hook and the `workflow-retro` scripts run with it.

The agents work better if the project has:

- `AGENTS.md` or `CLAUDE.md` with the layout, the check commands and your rule for when a spec is needed;
- `docs/architecture.md` with your architecture rules. Code is written and reviewed against it; without it, against
  the rules in `AGENTS.md` or `CLAUDE.md`.

A project without tests, a linter or a type check can use the flow: the missing kind of check is reported as
`not available`, and no tooling is added unless the plan says so.

The plugin fits TypeScript web projects best, because the `engineering-paved-path` skills cover that stack. In other
stacks the agents follow the plan and your project's rules.

## Agents

- `spec-creator` and `implementation-planner` write the spec and the plan.
- `implementer-backend` and `implementer-frontend` implement one task each.
- `plan-verifier` compares the result with the spec.
- From other plugins, installed automatically: `research-tools:researcher` (`sdd-plan` skips it for a small search),
  `architecture-review:architecture-reviewer` and the skills of `engineering-paved-path`.

## Hook and scripts

- **Hook on Write and Edit:** `scripts/allow-paths.mjs` lets the planner write only `docs/plans/*.md`. It ignores all
  other edits. Needs Node.js 22 or newer.
- **`workflow-retro` scripts** read the transcripts of Claude Code sessions on your machine, only ids, numbers and
  names, never messages. They write only to the ledger. If you name a merged pull or merge request, Claude asks its
  host for the merge time with the host's command-line tool (for example `gh`), or asks you.

`workflow-retro` computes cost from the published list prices in `skills/workflow-retro/pricing.json` (dated there;
fast mode and US-only surcharges are not modelled). For a model that is not listed the cost is shown as `n/a`, and a
sum that leaves it out as a lower bound.
