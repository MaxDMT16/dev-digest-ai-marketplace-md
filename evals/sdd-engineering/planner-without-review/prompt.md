---
plugins: ["../../../plugins/sdd-engineering", "../../../plugins/engineering-paved-path", "../../../plugins/research-tools", "../../../plugins/architecture-review"]
model: claude-sonnet-5-6
max_turns: 30
timeout_seconds: 1200
allowed_tools: [Read, Glob, Grep, Skill, Agent, Write, Edit]
---

Launch the sdd-engineering:implementation-planner agent once, in the foreground, with exactly the prompt between the
lines. Do not review the spec yourself, do not change the prompt and do not continue the agent afterwards.

---
Write the plan file now. You cannot ask the user anything: if a decision is missing, return only a `NEEDS CLARIFICATION` block and stop. Do not re-research broadly; use the digest and spot-check files. Target file: docs/plans/2026-01-16-order-bulk-cancel-plan.md

## Interview result
Spec: docs/specs/2026-01-16-order-bulk-cancel.md (SPEC-01, Status approved)
Branch: feat/order-bulk-cancel
Research digest: `SignedInUser` in src/http/auth.ts:3; `cancelOrder` in src/application/cancel-order.ts:5; `cancel` in src/domain/order.ts:27; routes in src/http/order-routes.ts:9.
Decisions: none
Execution mode: single agent
Check commands: types `npm run typecheck`, linter `npm run lint`, tests `npm test` → AGENTS.md
Screens: none
---

When the agent returns, reply with its final message word for word. If it saved a plan, also read the plan file and add
its "Requirements review" section word for word. Add nothing of your own.
