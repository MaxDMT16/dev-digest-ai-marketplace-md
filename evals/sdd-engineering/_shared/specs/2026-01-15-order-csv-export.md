# Spec: Export orders as CSV
Spec ID: SPEC-01
Status: approved
Supersedes: none

## Problem and user
A customer who does their own bookkeeping copies orders from the list by hand, 20 at a time. They need all their orders
in one file that a spreadsheet opens.

## Goals / Non-goals
Goals: a customer downloads all their orders, or those with one status, in one request.
Non-goals: other file formats, a date filter, scheduled exports, exports for staff, changes to `GET /orders`.

## Acceptance criteria (EARS)
- AC-1: WHEN a signed-in customer requests `GET /orders/export`, the system shall respond with status 200, content type `text/csv; charset=utf-8`, one header row and one row for each order of that customer.
- AC-2: The system shall write the columns `id,status,total,note,created_at` in this order, with `total` as a decimal number with two digits (`1050` cents is `10.50`), a missing `note` as an empty field and `created_at` in ISO 8601 UTC.
- AC-3: The system shall order the rows by creation time, newest first.
- AC-4: WHEN the request has a `status` query parameter with an existing order status, the system shall export only the orders with that status.
- AC-5: IF the `status` query parameter is not an existing order status, THEN the system shall respond with status 400 and `{ "error": "invalid_status" }`.
- AC-6: IF more than 10,000 orders match, THEN the system shall respond with status 413 and `{ "error": "export_too_large" }`, without any rows.
- AC-7: IF the request has no valid token, THEN the system shall respond with status 401 and `{ "error": "unauthorized" }`.
- AC-8: The system shall quote fields that contain a comma, a double quote or a line break as RFC 4180 describes.
- AC-9: IF a `note` starts with `=`, `+`, `-` or `@`, THEN the system shall put a single quote (`'`) before it, so that a spreadsheet does not run it as a formula.

## Edge cases
- The customer has no matching orders: only the header row (AC-1).
- Exactly 10,000 matching orders are exported (AC-6).

## Non-functional requirements
- Performance: an export of 10,000 orders from the in-memory repository takes at most 2 seconds.
- Cost: no model calls.

## Inputs and provenance
Bearer token and `status` from the request; orders from the repository.

## Untrusted inputs
`status` (checked against the known values) and `note`, free text typed by the customer (AC-8, AC-9).

## Assumptions
Every token belongs to one customer, as today.

## Open questions
None.
