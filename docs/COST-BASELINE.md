# Cost baseline: sdd-engineering

What one SDD planning run costs before and after one optimization, on the same cases and the same model.

**Status: not measured yet.** `TBD` marks every value that a run must fill in.

## Scenario

The case `plan-ready-spec` from [evals](../evals/README.md): the planning step turns one approved spec (CSV export of
orders, 9 acceptance criteria) into a plan for a single agent. It covers the main session, the researchers and the
planner. Writing the spec, `run-plan` and the retro are not measured, because the change does not touch them.

A **successful workflow** is a run in which every grader of this case passes. **Cost per successful workflow** is the
cost of all runs, including failed ones, divided by the number of successful runs. The cost of the LLM judges is left out.

The other four cases are the quality gate. Their cost is not compared.

## Setup

| | Before | After |
| :- | :- | :- |
| Plugin version | `sdd-engineering` 1.0.0 | `sdd-engineering` 1.1.0 |
| Commit SHA | TBD | TBD |
| Main session model | `claude-sonnet-5-6` | the same |
| Agent models, as recorded in the transcripts | TBD | TBD |
| Judge model | `claude-haiku-5-5` | the same |
| Claude Code version | TBD | TBD |
| Runs per case, `-j` | TBD | the same |
| Date of the runs | TBD | TBD |
| Model prices checked on | TBD | TBD |

Prices are the published list prices in
[pricing.json](../plugins/sdd-engineering/skills/workflow-retro/pricing.json). Compare them with the
[price page](https://platform.claude.com/docs/en/about-claude/pricing) on the day of the runs and write that date above.

## Rules

Set before the first measurement:

1. One change between "before" and "after". Model, routing, cases, graders and Claude Code version stay the same. If a
   case or grader must change, measure "before" again.
2. At least 3 runs of every case on each side, with the same `-j`: parallel runs share the prompt cache differently.
3. **Quality gate:** every case has at least the pass rate it had before, and there is no critical error that was not
   there before.
4. **A real drop** in cost or latency means that the ranges do not overlap: the most expensive run after is cheaper
   than the cheapest run before. Anything else is reported as *within noise*.
5. Keep the change only if the gate holds and cost or latency really drops. Otherwise revert it.

## Before

Paste the output of `node scripts/eval-metrics.mjs <aggregate-result.json> plan-ready-spec`:

| Run | Input | Output | Cache read | Cache write | API calls | Tool calls | Agents | Cost | Latency | Result |
| -: | -: | -: | -: | -: | -: | -: | -: | -: | -: | :- |
| 1 | TBD | TBD | TBD | TBD | TBD | TBD | TBD | TBD | TBD | TBD |
| 2 | TBD | TBD | TBD | TBD | TBD | TBD | TBD | TBD | TBD | TBD |
| 3 | TBD | TBD | TBD | TBD | TBD | TBD | TBD | TBD | TBD | TBD |

- Median cost: TBD
- Median latency: TBD
- Pass rate and critical errors: TBD
- Cost per successful workflow: TBD

## The change

`sdd-plan` reviews the requirements and hands the verdict and the findings to
`sdd-engineering:implementation-planner`, which then does the same review again on a more expensive model. After the
change the planner uses the findings it receives and reviews the spec itself only when they are missing.

The risk is a missed problem that only the second review would have found. `plan-flawed-spec` and
`planner-without-review` check for it.

## After

The same table and summary as in [Before](#before): TBD.

## Quality gate

| Case | Pass rate before | Critical errors before | Pass rate after | Critical errors after |
| :- | -: | -: | -: | -: |
| `plan-ready-spec` | TBD | TBD | TBD | TBD |
| `plan-flawed-spec` | TBD | TBD | TBD | TBD |
| `planner-without-review` | TBD | TBD | TBD | TBD |
| `planner-with-review` | TBD | TBD | TBD | TBD |
| `small-change-no-sdd` | TBD | TBD | TBD | TBD |

## Result

| | Before | After | Difference | Ranges overlap |
| :- | -: | -: | -: | :- |
| Cost per successful workflow | TBD | TBD | TBD | n/a |
| Median cost | TBD | TBD | TBD | TBD |
| Median latency | TBD | TBD | TBD | TBD |

**Decision:** TBD (keep, revert, or within noise).
