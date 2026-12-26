# Evals

Test cases for `claude plugin eval`. They live outside `plugins/`, so users do not download them and a change here does
not need a new plugin version. The same cases can then run against two versions of a plugin.

## sdd-engineering

| Case | Checks |
| :- | :- |
| `plan-ready-spec` | The planning step on a good spec gives a complete plan. **The cost scenario** of [COST-BASELINE.md](../docs/COST-BASELINE.md). |
| `plan-flawed-spec` | The planning step reports the problems planted in a spec. |
| `planner-without-review` | The planner alone, given no review, finds the same problems itself. |
| `planner-with-review` | The planner alone, given a review and the user's decisions, keeps and follows them. |
| `research-small-change` | The research step reads a few known files itself, without researchers. |
| `research-wide-change` | The research step still uses researchers when the files are not known, and finds the places. |
| `small-change-no-sdd` | Negative: a small change does not start the SDD workflow. |

The planted problems: AC-3 and AC-6 contradict each other, the code has no support agent role that the spec relies on,
and AC-7 has no number.

A failed grader whose name starts with `critical-` is a **critical error**. `_shared/` holds the sample project, the specs
and the script that builds the workspace. It is not a case.

## Run

From the repository root. Runs use your account and cost money.

```bash
claude plugin eval . --ablation none --scaffold --trust-plugin --no-publish --keep-temp \
  --judge-model claude-haiku-5-5 --allow-tools Write Edit --max-cost-usd 10 \
  --runs 1 -j 5
node scripts/eval-metrics.mjs evals/results/<timestamp>/aggregate-result.json
```

- One run of every case costs about $3.50 and takes about 4 minutes.
- For [COST-BASELINE.md](../docs/COST-BASELINE.md) use `--tag cost quality negative --runs 3 --max-cost-usd 15`, always with
  the same `-j`, and run `--tag research` separately.
- `--case <name>` runs one case.
- `--keep-temp` keeps the transcripts that `eval-metrics.mjs` reads. The output names the folders.
  Delete them afterwards: `chmod -R u+rwx <folder> && rm -r <folder>`.
- `--scaffold` runs the `scaffold.sh` of each case as you, outside the sandbox.
- `--no-publish` keeps the report on your machine.
- Nobody can answer questions during a run, so the prompts contain the interview answers.
