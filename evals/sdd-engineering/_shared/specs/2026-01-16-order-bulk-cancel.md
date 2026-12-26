# Spec: Cancel many orders at once
Spec ID: SPEC-01
Status: approved
Supersedes: none

## Problem and user
When a product is recalled, a support agent cancels up to a hundred orders of different customers one by one. They need
to cancel them in one request.

## Goals / Non-goals
Goals: a support agent cancels up to 100 orders of any customers in one request.
Non-goals: refunds, notifications, undoing a cancellation, changes to `POST /orders/:id/cancel`.

## Acceptance criteria (EARS)
- AC-1: WHEN a support agent sends `POST /orders/bulk-cancel` with a list of 1 to 100 order ids, the system shall respond with status 200 and one result for each id.
- AC-2: IF the signed-in user is not a support agent, THEN the system shall respond with status 403 and `{ "error": "forbidden" }`.
- AC-3: IF an order in the list is already shipped, THEN the system shall leave it unchanged and return `not_cancellable` as its result.
- AC-4: IF an order id does not exist, THEN the system shall return `not_found` as its result and process the other ids.
- AC-5: IF the list is empty or has more than 100 ids, THEN the system shall respond with status 400 and `{ "error": "invalid_order_ids" }`.
- AC-6: WHEN the system responds with status 200, every existing order in the list shall have the status `cancelled`.
- AC-7: The system shall respond quickly, even for large lists.
- AC-8: IF the request has no valid token, THEN the system shall respond with status 401 and `{ "error": "unauthorized" }`.

## Edge cases
- The same id twice in the list: it is processed once and has one result.
- An order that is already cancelled: its result is `cancelled`.

## Non-functional requirements
- Cost: no model calls.

## Inputs and provenance
Bearer token and the list of order ids from the request; orders from the repository.

## Untrusted inputs
The list of order ids: size-limited (AC-5), unknown ids are reported (AC-4).

## Assumptions
The existing sign-in already tells support agents from customers.

## Open questions
None.
