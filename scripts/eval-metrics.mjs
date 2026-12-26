#!/usr/bin/env node
// Turns the result of `claude plugin eval --keep-temp` into the tables of docs/COST-BASELINE.md.
// Usage: node scripts/eval-metrics.mjs <aggregate-result.json> [case-name]
// Tokens, API calls and tool calls come from the transcripts that --keep-temp leaves in the temporary folder, so run
// it before that folder is cleaned. Reads only numbers, names and ids, never message texts.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { scanFile } from "../plugins/sdd-engineering/skills/workflow-retro/scripts/analyze.mjs";

export function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/** Sums the main session and all its subagents. `tracePath` is <kept folder>/out/trace.jsonl. */
export function usageOf(tracePath) {
  const projects = join(dirname(dirname(tracePath)), "config", "projects");
  if (!existsSync(projects)) throw new Error(`no transcripts in ${projects}: run the eval with --keep-temp`);
  const files = readdirSync(projects, { recursive: true })
    .filter((file) => file.endsWith(".jsonl"))
    .map((file) => join(projects, file));
  const sum = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, usd: 0, apiCalls: 0, toolCalls: 0, agents: 0, models: new Set() };
  for (const file of files) {
    const scan = scanFile(file);
    for (const [model, usage] of Object.entries(scan.byModel)) {
      if (model === "<synthetic>") continue;
      sum.models.add(model);
      sum.input += usage.input;
      sum.output += usage.output;
      sum.cacheRead += usage.cacheRead;
      sum.cacheWrite += usage.cacheWrite5m + usage.cacheWrite1h;
      sum.usd += usage.usd;
    }
    sum.apiCalls += scan.messageIds.size;
    sum.toolCalls += scan.tools + scan.spawns.length;
    sum.agents += scan.spawns.length;
  }
  return sum;
}

/** A run passes when every grader passes. A failed grader named `critical-…` is a critical error. */
export function summarize(testCase, readUsage = usageOf) {
  const runs = testCase.arms.with.map((run) => ({
    passed: run.passed && !run.error,
    error: run.error,
    failed: run.graders.filter((g) => !g.passed).map((g) => g.name),
    costUsd: run.costUsd - (run.judgeCostUsd ?? 0), // the judge is not part of the workflow
    seconds: run.durationSeconds,
    usage: readUsage(run.tracePath),
  }));
  const passed = runs.filter((run) => run.passed).length;
  const cost = runs.reduce((total, run) => total + run.costUsd, 0);
  return {
    name: testCase.name,
    runs,
    passed,
    criticalErrors: runs.flatMap((run) => run.failed).filter((name) => name.startsWith("critical-")).length,
    medianCost: median(runs.map((run) => run.costUsd)),
    medianSeconds: median(runs.map((run) => run.seconds)),
    // Failed runs cost money too, so their cost is part of the price of a success.
    costPerSuccess: passed ? cost / passed : null,
  };
}

const usd = (value) => (value === null ? "n/a" : `$${value.toFixed(3)}`);
const count = (value) => value.toLocaleString("en-US");

export function render({ name, runs, passed, criticalErrors, medianCost, medianSeconds, costPerSuccess }) {
  const rows = runs.map(({ usage: u, ...run }, i) =>
    [
      i + 1, count(u.input), count(u.output), count(u.cacheRead), count(u.cacheWrite), u.apiCalls, u.toolCalls, u.agents,
      usd(run.costUsd), `${Math.round(run.seconds)} s`, run.passed ? "pass" : `fail: ${run.error ?? run.failed.join(", ")}`,
    ].join(" | "),
  );
  const costs = runs.map((run) => run.costUsd);
  const seconds = runs.map((run) => run.seconds);
  return [
    `### ${name}`,
    "",
    "| Run | Input | Output | Cache read | Cache write | API calls | Tool calls | Agents | Cost | Latency | Result |",
    "| -: | -: | -: | -: | -: | -: | -: | -: | -: | -: | :- |",
    ...rows.map((row) => `| ${row} |`),
    "",
    `- Median cost: ${usd(medianCost)} (${usd(Math.min(...costs))} to ${usd(Math.max(...costs))})`,
    `- Median latency: ${Math.round(medianSeconds)} s (${Math.round(Math.min(...seconds))} to ${Math.round(Math.max(...seconds))} s)`,
    `- Pass rate: ${passed}/${runs.length}, critical errors: ${criticalErrors}`,
    `- Cost per successful run: ${usd(costPerSuccess)}`,
    `- Models: ${[...new Set(runs.flatMap((run) => [...run.usage.models]))].sort().join(", ")}`,
  ].join("\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [file, only] = process.argv.slice(2);
  try {
    if (!file) throw new Error("usage: node scripts/eval-metrics.mjs <aggregate-result.json> [case-name]");
    const result = JSON.parse(readFileSync(file, "utf8"));
    const cases = result.cases.filter((c) => !only || c.name === only);
    if (!cases.length) throw new Error(`no case named "${only}" in ${file}`);
    if (result.partial) console.error(`warning: partial result (${result.partialReason})`);
    console.log(cases.map((c) => render(summarize(c))).join("\n\n"));
  } catch (error) {
    console.error(`eval-metrics: ${error.message}`);
    process.exit(1);
  }
}
