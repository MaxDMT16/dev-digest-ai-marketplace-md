import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { median, render, summarize, usageOf } from "./eval-metrics.mjs";

const assistant = (id, content = []) =>
  JSON.stringify({
    type: "assistant",
    timestamp: "2026-01-01T00:00:00Z",
    message: {
      id,
      model: "claude-sonnet-5-6",
      content,
      usage: { input_tokens: 1, output_tokens: 10, cache_read_input_tokens: 100, cache_creation_input_tokens: 1000 },
    },
  });
const use = (name) => ({ type: "tool_use", id: `use-${name}`, name, input: {} });

const run = (costUsd, durationSeconds, failed = []) => ({
  costUsd: costUsd + 0.5,
  judgeCostUsd: 0.5,
  durationSeconds,
  passed: failed.length === 0,
  error: null,
  tracePath: "",
  graders: ["critical-a", "b"].map((name) => ({ name, passed: !failed.includes(name) })),
});
const noUsage = () => ({ input: 0, output: 0, cacheRead: 0, cacheWrite: 0, usd: 0, apiCalls: 0, toolCalls: 0, agents: 0, models: new Set() });

test("median of odd and even lists", () => {
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(median([4, 1, 2, 3]), 2.5);
});

test("sums the main session and its subagents, and counts a repeated message once", () => {
  const kept = mkdtempSync(join(tmpdir(), "eval-metrics-"));
  try {
    const project = join(kept, "config/projects/p");
    mkdirSync(join(project, "s1/subagents"), { recursive: true });
    writeFileSync(join(project, "s1.jsonl"), [assistant("m1", [use("Read")]), assistant("m1", [use("Agent")]), assistant("m2")].join("\n"));
    writeFileSync(join(project, "s1/subagents/agent-1.jsonl"), assistant("m3", [use("Grep")]));
    const usage = usageOf(join(kept, "out/trace.jsonl"));
    assert.deepEqual(
      [usage.input, usage.output, usage.cacheRead, usage.cacheWrite, usage.apiCalls, usage.toolCalls, usage.agents],
      [3, 30, 300, 3000, 3, 3, 1],
    );
  } finally {
    rmSync(kept, { recursive: true });
  }
});

test("fails clearly when the transcripts were not kept", () => {
  assert.throws(() => usageOf(join(tmpdir(), "missing-folder/out/trace.jsonl")), /--keep-temp/);
});

test("the cost of failed runs counts towards the cost per successful run, the judge does not", () => {
  const summary = summarize({ name: "c", arms: { with: [run(1, 10), run(2, 20), run(3, 30, ["critical-a", "b"])] } }, noUsage);
  assert.equal(summary.passed, 2);
  assert.equal(summary.criticalErrors, 1);
  assert.equal(summary.medianCost, 2);
  assert.equal(summary.medianSeconds, 20);
  assert.equal(summary.costPerSuccess, 3);
  assert.match(render(summary), /fail: critical-a, b/);
});

test("no successful run gives no cost per success", () => {
  const summary = summarize({ name: "c", arms: { with: [run(1, 10, ["b"])] } }, noUsage);
  assert.equal(summary.costPerSuccess, null);
  assert.match(render(summary), /Cost per successful run: n\/a/);
});
