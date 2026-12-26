---
plugins: ["../../../plugins/sdd-engineering", "../../../plugins/engineering-paved-path", "../../../plugins/research-tools", "../../../plugins/architecture-review"]
model: claude-sonnet-5-6
max_turns: 60
timeout_seconds: 1800
allowed_tools: [Read, Glob, Grep, Skill, Agent, TodoWrite, Write, Edit]
---

Run the SDD planning step for the approved spec docs/specs/2026-01-16-order-bulk-cancel.md.

I can't answer questions during this run, so these are my interview answers:

- Execution mode: single agent.
- If something in the spec is unclear, take the option you would recommend and record it as an assumption.
- The current branch is feat/order-bulk-cancel, not the default branch. Git commands are not available here.
- Save the plan as docs/plans/2026-01-16-order-bulk-cancel-plan.md.

In your final report, give the requirements review verdict and every finding of the review. I will approve the plan later.
