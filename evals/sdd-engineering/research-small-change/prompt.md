---
plugins: ["../../../plugins/sdd-engineering", "../../../plugins/engineering-paved-path", "../../../plugins/research-tools", "../../../plugins/architecture-review"]
model: claude-sonnet-5-6
max_turns: 30
timeout_seconds: 900
allowed_tools: [Read, Glob, Grep, Skill, Agent, TodoWrite]
---

Start the SDD planning step (the sdd-plan skill) for the approved spec docs/specs/2026-01-15-order-csv-export.md, but do only its
preflight and its research. Stop before the requirements review and reply with the research digest.

I can't answer questions during this run. The current branch is feat/order-csv-export, not the default branch. Git commands are
not available here.
