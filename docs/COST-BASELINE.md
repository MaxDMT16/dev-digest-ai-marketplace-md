# Cost baseline: sdd-engineering

What one SDD planning run costs before and after one optimization, on the same cases and the same model.

**Status: "before" is measured, "after" is not.** `TBD` marks every value that a run must fill in.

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
| Commit SHA | `eeea311` | TBD |
| Main session model | `claude-sonnet-5-6` | the same |
| Agent models, as recorded in the transcripts | planner `claude-opus-5-6`, researchers `claude-sonnet-5-6` | TBD |
| Judge model | `claude-haiku-5-5` | the same |
| Claude Code version | 2.1.358 | TBD |
| Runs per case, `-j` | 3, `-j 5` | the same |
| Date of the runs | 2026-12-26 | TBD |
| Model prices checked on | 2026-12-26, no differences | TBD |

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

Output of `node scripts/eval-metrics.mjs <aggregate-result.json> plan-ready-spec`:

| Run | Input | Output | Cache read | Cache write | API calls | Tool calls | Agents | Cost | Latency | Result |
| -: | -: | -: | -: | -: | -: | -: | -: | -: | -: | :- |
| 1 | 40 | 23,340 | 321,107 | 89,584 | 18 | 57 | 3 | $0.753 | 155 s | pass |
| 2 | 46 | 25,453 | 399,405 | 96,017 | 20 | 73 | 3 | $0.806 | 156 s | pass |
| 3 | 42 | 25,069 | 338,579 | 92,621 | 19 | 59 | 3 | $0.786 | 158 s | pass |

- Median cost: $0.786 ($0.753 to $0.806)
- Median latency: 156 s (155 to 158 s)
- Pass rate: 3/3, critical errors: 0
- Cost per successful workflow: $0.782
- Models: claude-opus-5-6, claude-sonnet-5-6

Where the money goes, per run:

| Part | Run 1 | Run 2 | Run 3 |
| :- | -: | -: | -: |
| Main session | $0.21 | $0.26 | $0.23 |
| Two researchers | $0.12 | $0.11 | $0.12 |
| Planner | $0.43 | $0.42 | $0.43 |

By rule 4, every run after the change must cost less than $0.753 or take less than 155 s.

## The change

`sdd-plan` reviews the requirements and hands the verdict and the findings to
`sdd-engineering:implementation-planner`, which then does the same review again on a more expensive model. After the
change the planner uses the findings it receives and reviews the spec itself only when they are missing.

**What the baseline shows:** the saving is probably within noise. In all three runs the 10 findings in the plan are the
10 findings that the planner received: it did not add any, and it made no separate review call. Its thinking, where a
repeated review would show, costs $0.03 to $0.05 per run in total. The change needs about $0.05 to pass rule 4.

The risk is a missed problem that only the second review would have found. `plan-flawed-spec` and
`planner-without-review` check for it.

## After

The same table and summary as in [Before](#before): TBD.

## Quality gate

| Case | Pass rate before | Critical errors before | Pass rate after | Critical errors after |
| :- | -: | -: | -: | -: |
| `plan-ready-spec` | 3/3 | 0 | TBD | TBD |
| `plan-flawed-spec` | 3/3 | 0 | TBD | TBD |
| `planner-without-review` | 3/3 | 0 | TBD | TBD |
| `planner-with-review` | 3/3 | 0 | TBD | TBD |
| `small-change-no-sdd` | 3/3 | 0 | TBD | TBD |

## Result

| | Before | After | Difference | Ranges overlap |
| :- | -: | -: | -: | :- |
| Cost per successful workflow | $0.782 | TBD | TBD | n/a |
| Median cost | $0.786 | TBD | TBD | TBD |
| Median latency | 156 s | TBD | TBD | TBD |

**Decision:** TBD (keep, revert, or within noise).
