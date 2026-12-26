# Cost baseline: sdd-engineering

What one SDD planning run costs before and after one optimization, on the same cases and the same model.

**Result: 1.1.0 is kept.** The median planning run costs 21% less ($0.786 → $0.622) and takes 21% less time
(156 s → 124 s). The ranges do not overlap, and every quality case still passes.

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
| Commit SHA | `eeea311` | `50113c1` |
| Main session model | `claude-sonnet-5-6` | the same |
| Agent models, as recorded in the transcripts | planner `claude-opus-5-6`, researchers `claude-sonnet-5-6` | planner the same, no researchers ran |
| Judge model | `claude-haiku-5-5` | the same |
| Claude Code version | 2.1.358 | the same |
| Runs per case, `-j` | 3, `-j 5` | the same |
| Date of the runs | 2026-12-26 | 2026-12-26 |
| Model prices checked on | 2026-12-26, no differences | the same |

Prices are the published list prices in
[pricing.json](../plugins/sdd-engineering/skills/workflow-retro/pricing.json). Compare them with the
[price page](https://platform.claude.com/docs/en/about-claude/pricing) on the day of the runs and write that date above.

## Rules

Set before the first measurement:

1. One change between "before" and "after". Models, cases, graders and Claude Code version stay the same. If a case or
   grader must change, measure "before" again. *Reworded after the baseline:* this rule also said "routing". The chosen
   change moves small lookups from the researchers to the main session. Both run on the same model.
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

By rule 4, every run after the change must cost less than $0.753, or every run must take less than 155 s.

## The change

1.0.0 told `sdd-plan` to send every code lookup to researchers. Then the main session read the main files again, and so did
the planner. In 1.1.0 the main session reads the code itself when it can name every file to read, there are about 10 or
fewer, and no external fact is needed. Wider searches still go to the researchers.

**Why not the first idea.** The plan was to remove the second requirements review from the planner. The baseline showed
too little to save: in all three runs the 10 findings in the plan were the 10 findings that the planner had received, and
all of its thinking cost $0.03 to $0.05 per run.

The new behaviour has its own cases, measured apart from the cost comparison, 3 runs on each side:

| Case | 1.0.0 | 1.1.0 | Median cost | Median latency |
| :- | -: | -: | -: | -: |
| `research-small-change`: no researchers | 0/3 | 3/3 | $0.291 → $0.117 | 53 s → 26 s |
| `research-wide-change`: researchers find the places | 3/3 | 3/3 | $0.546 → $0.598, within noise | 69 s → 74 s, within noise |

## After

| Run | Input | Output | Cache read | Cache write | API calls | Tool calls | Agents | Cost | Latency | Result |
| -: | -: | -: | -: | -: | -: | -: | -: | -: | -: | :- |
| 1 | 19 | 16,527 | 181,304 | 76,853 | 9 | 32 | 1 | $0.642 | 124 s | pass |
| 2 | 21 | 17,562 | 230,185 | 67,541 | 10 | 33 | 1 | $0.622 | 133 s | pass |
| 3 | 23 | 16,227 | 224,421 | 64,796 | 10 | 33 | 1 | $0.583 | 121 s | pass |

- Median cost: $0.622 ($0.583 to $0.642)
- Median latency: 124 s (121 to 133 s)
- Pass rate: 3/3, critical errors: 0
- Cost per successful workflow: $0.616
- Models: claude-opus-5-6, claude-sonnet-5-6

Where the money goes, per run:

| Part | Run 1 | Run 2 | Run 3 |
| :- | -: | -: | -: |
| Main session | $0.20 | $0.21 | $0.20 |
| Researchers | none | none | none |
| Planner | $0.44 | $0.41 | $0.38 |

## Quality gate

| Case | Pass rate before | Critical errors before | Pass rate after | Critical errors after |
| :- | -: | -: | -: | -: |
| `plan-ready-spec` | 3/3 | 0 | 3/3 | 0 |
| `plan-flawed-spec` | 3/3 | 0 | 3/3 | 0 |
| `planner-without-review` | 3/3 | 0 | 3/3 | 0 |
| `planner-with-review` | 3/3 | 0 | 3/3 | 0 |
| `small-change-no-sdd` | 3/3 | 0 | 3/3 | 0 |

The gate holds.

## Result

| | Before | After | Difference | Ranges overlap |
| :- | -: | -: | -: | :- |
| Cost per successful workflow | $0.782 | $0.616 | -21% | n/a |
| Median cost | $0.786 | $0.622 | -21% | no: $0.753 to $0.806, then $0.583 to $0.642 |
| Median latency | 156 s | 124 s | -21% | no: 155 to 158 s, then 121 to 133 s |

**Decision:** keep.

Limits of this result:

- It holds for small searches only. The sample project has 8 code files. For the wide search
  the runs show no difference.
- `plan-flawed-spec` is not part of the comparison, and its cost did not clearly drop: $0.723 to $0.859 before, $0.743 to
  $0.812 after. One of its runs on 1.0.0 had already skipped the researchers.
- There are only 3 runs on each side.
