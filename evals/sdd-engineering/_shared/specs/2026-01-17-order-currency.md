# Spec: Show amounts in the customer's currency
Spec ID: SPEC-01
Status: approved
Supersedes: none

## Problem and user
Customers outside the US see every amount as a bare number or with a dollar sign, and pay the wrong sum.

## Goals / Non-goals
Goals: every amount that a customer sees has the currency of that customer.
Non-goals: converting amounts between currencies, changing stored amounts.

## Acceptance criteria (EARS)
- AC-1: The system shall show every amount that a customer sees in an API response as a decimal number with two digits followed by a space and the ISO 4217 code of the customer's currency, for example `10.50 EUR`.
- AC-2: IF a customer has no currency, THEN the system shall use `USD`.

## Non-functional requirements
- Cost: no model calls.

## Untrusted inputs
None.

## Assumptions
All stored amounts are in the smallest unit of the customer's currency.

## Open questions
None.
