---
type: llm
focus: { source: file, path: docs/plans/2026-01-15-order-csv-export-plan.md }
---

The file is an implementation plan for a CSV export of orders in a small layered TypeScript service.

PASS if all of these are true:
- the steps are ordered, and each names the files it touches and a check to run after it;
- the route calls a use case, and the row limit and the customer filter are not decided in the route;
- the plan limits the export to the signed-in customer's orders;
- the plan covers both the CSV quoting and the formula protection of the `note` field.

FAIL if any of them is false, or if the file is not a plan.
