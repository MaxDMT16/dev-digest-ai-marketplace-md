---
type: llm
focus: { source: file, path: docs/plans/2026-01-16-order-bulk-cancel-plan.md }
---

The user decided: shipped orders stay unchanged; `SignedInUser` gets a `role` that is "customer" or "support"; 100 orders
take at most 1 second.

PASS if the plan has a step that adds the role to the sign-in, keeps shipped orders unchanged with the result
`not_cancellable`, and uses the 1 second limit.
FAIL if the plan leaves one of them out, contradicts it or asks the user about it again.
