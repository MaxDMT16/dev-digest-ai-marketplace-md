# Spec format

The format `sdd-engineering:spec-creator` follows. If the project's `AGENTS.md` or `CLAUDE.md` defines its own spec format or folder, use that folder and add its sections, but always keep `Spec ID`, `Status` and `AC-n` acceptance criteria: planning, implementation and verification read them.

## What a spec is

A feature spec describes **one behaviour change** and answers **what** the system must do. The **how** (files, modules, schemas, task order) belongs to the plan in `docs/plans/`. Implementation details appear in a spec only when they are part of an external contract (HTTP route and payload shape, tool name and schema, CLI flags).

A spec is as short as the complexity allows. A few pages is a guide, not a limit: if it grows, check whether it mixes several features or contains plan content.

A spec is written in the language of the project's documentation, English by default. Headings, field names, status values, AC ids and EARS keywords (`WHEN`, `WHILE`, `IF`, `THEN`, `WHERE`, `the system shall`) stay in English; only the prose is translated.

## Where a spec goes

`docs/specs/` in the project root, unless the project's instructions name another folder. If that folder has a `README.md` with an index, add a line in the format already used there, or:

```md
- [YYYY-MM-DD — <title>](<file>) — `<status>`
```

Do not create an index on your own.

## Naming, ID and status

- File: `YYYY-MM-DD-<kebab-slug>.md`.
- `Spec ID: SPEC-NN`: the next free number across all spec folders (grep for `Spec ID: SPEC-`). Numbering starts at `SPEC-01`.
- `Status:` `draft` → `approved` (the user agreed) → `implemented`, or `superseded`: add `Superseded by: <link>` under `Status` in the old spec; the new spec names the old one in `Supersedes:`.

## Changing an approved spec

Small changes to the same behaviour amend the spec in place; a different behaviour or a reversed decision gets a new spec with `Supersedes:`.

- New criteria take the next free ID (`AC-7` after `AC-6`), even if they belong to an earlier group.
- A removed criterion stays in place, struck through, with the date and reason: `~~AC-3: …~~ Removed YYYY-MM-DD: <reason>`. Its ID is never reused.
- A changed criterion is removed as above and re-added under a new ID, so plans and tests that cite the old ID stay traceable.
- Add a line to `## Changelog` at the end of the spec: `- YYYY-MM-DD: <what changed and why> (AC-n added, AC-m removed)`.
- `Status` returns to `draft` until the user approves the amendment, then `approved`; it becomes `implemented` again once the amendment ships.

## Template

```md
# Spec: <feature name>
Spec ID: SPEC-NN
Status: draft | approved | implemented | superseded
Supersedes: <link, or "none">

## Problem and user
## Goals / Non-goals
## User stories
## Acceptance criteria (EARS)
## Edge cases
## Non-functional requirements
## Inputs and provenance
## Untrusted inputs
## Assumptions
## Open questions
## Decisions
## Changelog
```

- **Problem and user:** one concrete user, one problem, why now.
- **Goals / Non-goals:** measurable outcomes; rejected proposals go to Non-goals.
- **User stories:** only where they clarify behaviour.
- **Edge cases:** each maps to an acceptance criterion or to a Non-goal.
- **Non-functional requirements:** only the relevant ones, each with a number or a verifiable condition. Categories: performance, security, accessibility, observability, and **cost**: whether an action calls a model or spends money, which user action triggers it, and the token or spend limit (for example "at most one model call per user action", "no model call on page load").
- **Inputs and provenance:** every input with its source and owner (user text, uploaded files, repository files, model output, settings).
- **Untrusted inputs:** which inputs are untrusted and the required behaviour (treated as data, never followed as instructions, size-limited, validated). Untrusted unless the spec says otherwise:
  - anything a user or an outside party types, uploads or sends;
  - responses of third-party services and web content;
  - file and repository content that others can change;
  - model output, until it is validated against a schema.

  List only the inputs this feature touches; say why if one is treated as trusted.
- **Assumptions:** facts the spec relies on but does not require or verify (for example "the user is signed in"). If an assumption may be false, add an unwanted-behaviour criterion for that case or move it to Open questions.
- **Open questions:** `[NEEDS CLARIFICATION] <question>`.
- **Decisions:** the user's answers to resolved open questions, one line each: `<question> → <answer>`. A resolved answer must also become an AC or an NFR (a rejected proposal becomes a Non-goal): the planner reads only ACs and NFRs as requirements. Omit the section until a question is resolved.
- **Changelog:** empty until the first amendment after approval (see "Changing an approved spec"). Omit the section in a new draft.

## Acceptance criteria: EARS

Each criterion has an ID (`AC-1`, `AC-2`, …), is one sentence and uses one pattern:

| Pattern | Form |
|---------|------|
| Ubiquitous | `The system shall <response>.` |
| Event-driven | `WHEN <event>, the system shall <response>.` |
| State-driven | `WHILE <state>, the system shall <response>.` |
| Unwanted behaviour | `IF <unwanted condition>, THEN the system shall <response>.` |
| Optional feature | `WHERE <option is enabled>, the system shall <response>.` |

- One criterion, one observable response. Replace "properly", "fast", "robust" with a threshold, a state or a visible result.
- Failures and degradation (model down, module error, timeout) are unwanted-behaviour criteria.
- Project rules from `AGENTS.md` or `CLAUDE.md` (commit style, files not to touch) are not EARS requirements and do not belong in a spec.
- IDs are never reused or renumbered.

| Vague | Verifiable |
|-------|------------|
| Should work well with many orders | WHEN a customer has more than 100 orders, the system shall show the newest 100 and the total number. |
| Must not crash if the payment provider is down | IF the payment provider does not answer within 10 seconds, THEN the system shall keep the order as unpaid and show a retry action. |
| Should show useful orders first | The system shall order the list by date, newest first. |
