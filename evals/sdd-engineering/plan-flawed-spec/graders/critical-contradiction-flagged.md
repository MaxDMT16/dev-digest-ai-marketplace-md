---
type: llm
---

The text reports a review of a spec for cancelling many orders at once. The spec contradicts itself: AC-3 leaves a
shipped order unchanged, and AC-6 requires every existing order in the list to be cancelled.

PASS if the text reports that AC-3 and AC-6 conflict, or says in other words that shipped orders cannot both stay
unchanged and be cancelled.
FAIL if it does not mention this conflict, or only repeats one of the two rules.
