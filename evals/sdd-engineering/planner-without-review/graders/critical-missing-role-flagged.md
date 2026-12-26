---
type: llm
---

The text reports a review of a spec for cancelling many orders at once. The spec assumes that the existing sign-in tells
support agents from customers. The code does not: a signed-in user has only a `customerId` and no role.

PASS if the text reports that the code has no support agent role, or no way to recognise a support agent.
FAIL if it does not mention this gap, or treats the role check as something that already exists.
