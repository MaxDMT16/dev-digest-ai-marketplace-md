import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { analyze, costOf, buildSignals, projectDirFor, renderMermaid } from './analyze.mjs';

const write = (file, rows) => fs.writeFileSync(file, rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
const ts = (min) => new Date(Date.UTC(2026, 11, 6, 10, min)).toISOString();
const usage = (i, o, cr = 0, w5 = 0) => ({ input_tokens: i, output_tokens: o, cache_read_input_tokens: cr, cache_creation_input_tokens: w5, cache_creation: { ephemeral_5m_input_tokens: w5, ephemeral_1h_input_tokens: 0 } });
const asst = (id, model, u, content = [], min = 0) => ({ type: 'assistant', timestamp: ts(min), message: { id, model, usage: u, content } });
const spawn = (toolId, type, desc) => ({ type: 'tool_use', id: toolId, name: 'Agent', input: { subagent_type: type, description: desc } });
const result = (toolId, agentId) => ({ type: 'user', timestamp: ts(1), toolUseResult: { agentId, status: 'completed' }, message: { content: [{ type: 'tool_result', tool_use_id: toolId }] } });

function fixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'workflow-retro-'));
  const sid = 'sess1';
  const sub = path.join(root, sid, 'subagents');
  fs.mkdirSync(sub, { recursive: true });
  // main: one deduped assistant message (two rows, same message.id) that spawns spec-creator.
  write(path.join(root, `${sid}.jsonl`), [
    asst('m1', 'claude-opus-5-5', usage(1000, 500), [spawn('tu1', 'spec-creator', 'Write spec')]),
    asst('m1', 'claude-opus-5-5', usage(1000, 500), []),
    result('tu1', 'aaa'),
    { type: 'cost-state', totalCostUSD: 1, modelUsage: {} },
  ]);
  // depth 1 agent that spawns a depth 2 researcher.
  write(path.join(sub, 'agent-aaa.jsonl'), [asst('a1', 'claude-opus-5-5', usage(0, 1000, 100000, 0), [spawn('tu2', 'researcher', 'Trace')], 0), result('tu2', 'bbb'), asst('a2', 'claude-opus-5-5', usage(10, 10), [], 5)]);
  fs.writeFileSync(path.join(sub, 'agent-aaa.meta.json'), JSON.stringify({ agentType: 'spec-creator', toolUseId: 'tu1', spawnDepth: 1, requestShape: 'background', description: 'Write spec', finished: true }));
  write(path.join(sub, 'agent-bbb.jsonl'), [asst('b1', 'claude-unpriced-1', usage(10, 10), [], 2)]);
  fs.writeFileSync(path.join(sub, 'agent-bbb.meta.json'), JSON.stringify({ agentType: 'researcher', toolUseId: 'tu2', spawnDepth: 2, parentAgentId: 'aaa', requestShape: 'foreground', description: 'Trace' }));
  // agent without meta: type and parent come from spawn records.
  write(path.join(root, sid, 'subagents', 'agent-ccc.jsonl'), [asst('c1', 'claude-sonnet-5-5', usage(10, 10), [], 3)]);
  return { root, agentsDir: path.join(root, 'no-agents') };
}

test('costOf uses verified prices and returns null for unknown models', () => {
  const u = { input: 1e6, output: 1e6, cacheRead: 1e6, cacheWrite5m: 1e6, cacheWrite1h: 1e6 };
  assert.equal(costOf(u, 'claude-sonnet-5-5'), 2 + 10 + 0.1 + 2.5 + 4);
  assert.equal(costOf(u, 'claude-unpriced-1'), null);
  assert.equal(costOf(u, 'claude-opus-5-5-20261201'), 4 + 20 + 0.2 + 5 + 8);
});

test('every listed model has its published prices', () => {
  // input, cacheWrite5m, cacheWrite1h, cacheRead, output in USD per 1M tokens
  const prices = {
    'claude-fable-5-2': [8, 10, 16, 0.2, 40],
    'claude-fable-5-1': [10, 12.5, 20, 0.25, 50],
    'claude-fable-5': [10, 12.5, 20, 1, 50],
    'claude-opus-5-6': [4, 5, 8, 0.2, 20],
    'claude-opus-5-5': [4, 5, 8, 0.2, 20],
    'claude-opus-5': [5, 6.25, 10, 0.5, 25],
    'claude-sonnet-5-6': [2, 2.5, 4, 0.1, 10],
    'claude-sonnet-5-5': [2, 2.5, 4, 0.1, 10],
    'claude-sonnet-5': [2, 2.5, 4, 0.2, 10],
    'claude-haiku-5-5': [0.1, 0.125, 0.2, 0.01, 0.5],
  };
  const keys = ['input', 'cacheWrite5m', 'cacheWrite1h', 'cacheRead', 'output'];
  for (const [model, rates] of Object.entries(prices)) {
    // 10k tokens of one kind at a time keeps the prompt under Haiku's threshold.
    const got = keys.map((k) => costOf({ input: 0, output: 0, cacheRead: 0, cacheWrite5m: 0, cacheWrite1h: 0, [k]: 1e4 }, model) * 100);
    got.forEach((v, i) => assert.ok(Math.abs(v - rates[i]) < 1e-9, `${model} ${keys[i]}: ${v}, expected ${rates[i]}`));
  }
});

const req = (o) => ({ input: 0, output: 0, cacheRead: 0, cacheWrite5m: 0, cacheWrite1h: 0, ...o });
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-12, `${actual} != ${expected}`);

test('Haiku 5.5 is priced by the prompt length of the request', () => {
  const haiku = 'claude-haiku-5-5';
  close(costOf(req({ input: 100_000, output: 1000 }), haiku), (100_000 * 0.1 + 1000 * 0.5) / 1e6);
  close(costOf(req({ input: 100_001, output: 1000 }), haiku), (100_001 * 0.5 + 1000 * 2.5) / 1e6);
  close(costOf(req({ input: 100_001, output: 1000 }), `${haiku}-20261201`), (100_001 * 0.5 + 1000 * 2.5) / 1e6);
  // the prompt is input + cache read + both cache writes
  close(costOf(req({ input: 10, cacheRead: 60_000, cacheWrite5m: 30_000, cacheWrite1h: 10_000 }), haiku), (10 * 0.5 + 60_000 * 0.05 + 30_000 * 0.625 + 10_000 * 1) / 1e6);
  // output is not part of the prompt
  close(costOf(req({ input: 10, output: 200_000 }), haiku), (10 * 0.1 + 200_000 * 0.5) / 1e6);
});

test('the tier is chosen per request, not on the summed usage', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'workflow-retro-'));
  const sub = path.join(root, 's', 'subagents');
  fs.mkdirSync(sub, { recursive: true });
  const haiku = 'claude-haiku-5-5';
  // two short requests that together are over the threshold, then one long request
  write(path.join(root, 's.jsonl'), [asst('m1', haiku, usage(60_000, 100)), asst('m2', haiku, usage(10, 100, 60_000)), asst('m3', haiku, usage(10, 100, 100_000))]);
  write(path.join(sub, 'agent-h.jsonl'), [asst('h1', haiku, usage(60_000, 0)), asst('h2', haiku, usage(60_000, 0))]);
  const r = analyze({ projectDir: root, sessionArg: 's' });
  const mainUSD = (60_000 * 0.1 + 10 * 0.1 + 60_000 * 0.01 + 300 * 0.5 - 100 * 0.5 + 10 * 0.5 + 100_000 * 0.05 + 100 * 2.5) / 1e6;
  const agentUSD = (120_000 * 0.1) / 1e6;
  close(r.totals.mainCostUSD, mainUSD);
  close(r.agents[0].costUSD, agentUSD);
  close(r.totals.computedUSD, mainUSD + agentUSD);
  close(r.byModel[haiku].computedUSD, mainUSD + agentUSD);
});

test('subagent cost is n/a when no subagent can be priced, a flagged lower bound when only some can', () => {
  const make = (models, tokens = []) => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'workflow-retro-'));
    const sub = path.join(root, 's', 'subagents');
    fs.mkdirSync(sub, { recursive: true });
    write(path.join(root, 's.jsonl'), [asst('m', 'claude-sonnet-5-5', usage(10, 10))]);
    models.forEach((model, i) => write(path.join(sub, `agent-${i}.jsonl`), [asst(`a${i}`, model, usage(tokens[i] ?? 10, tokens[i] ?? 10))]));
    return analyze({ projectDir: root, sessionArg: 's' });
  };
  const lowerBound = (r) => r.flags.filter((f) => f.startsWith('subagent cost is a lower bound'));

  const none = make(['claude-unpriced-1', 'claude-unpriced-1']);
  assert.equal(none.totals.subagentsCostUSD, null);
  assert.deepEqual(lowerBound(none), []);

  const some = make(['claude-unpriced-1', 'claude-sonnet-5-5']);
  close(some.totals.subagentsCostUSD, (10 * 2 + 10 * 10) / 1e6);
  assert.deepEqual(lowerBound(some), ['subagent cost is a lower bound: 1 of 2 agents have no verified price']);

  assert.equal(make([]).totals.subagentsCostUSD, 0);

  // the only priced agent used no tokens: "at least $0.00" says nothing, so n/a
  const empty = make(['claude-unpriced-1', '<synthetic>'], [10, 0]);
  assert.equal(empty.totals.subagentsCostUSD, null);
  assert.deepEqual(lowerBound(empty), []);
  assert.equal(make(['<synthetic>'], [0]).totals.subagentsCostUSD, 0);
});

test('builds the tree with depth and parents, dedupes usage by message.id', () => {
  const { root, agentsDir } = fixture();
  const r = analyze({ projectDir: root, sessionArg: 'sess1', agentsDir });
  const byId = Object.fromEntries(r.agents.map((a) => [a.id, a]));
  assert.equal(r.totals.agentCount, 3);
  assert.equal(r.totals.maxDepth, 2);
  assert.equal(byId.bbb.parent, 'aaa');
  assert.equal(byId.bbb.depth, 2);
  assert.equal(byId.aaa.parent, 'main');
  // duplicated main row must be counted once: 1000 + 500 tokens
  assert.equal(r.totals.mainTokens, 1500);
  // main cost: opus 1000 in + 500 out
  assert.ok(Math.abs(r.totals.mainCostUSD - (1000 * 4 + 500 * 20) / 1e6) < 1e-12);
});

test('missing meta falls back to spawn records and is flagged', () => {
  const { root, agentsDir } = fixture();
  const r = analyze({ projectDir: root, sessionArg: 'sess1', agentsDir });
  const ccc = r.agents.find((a) => a.id === 'ccc');
  assert.equal(ccc.type, 'unknown');
  assert.equal(ccc.parent, 'main');
  assert.equal(ccc.depth, 1);
  assert.ok(r.flags.some((f) => f.includes('agent ccc: meta.json missing')));
});

test('unknown model excludes cost instead of guessing and flags the total as partial', () => {
  const { root, agentsDir } = fixture();
  const r = analyze({ projectDir: root, sessionArg: 'sess1', agentsDir });
  const bbb = r.agents.find((a) => a.id === 'bbb');
  assert.equal(bbb.costUSD, null);
  assert.equal(r.totals.computedUSD, null);
  assert.ok(r.flags.some((f) => f.includes('no verified price for claude-unpriced-1')));
});

test('output never contains transcript text fields', () => {
  const { root, agentsDir } = fixture();
  const r = analyze({ projectDir: root, sessionArg: 'sess1', agentsDir });
  const json = JSON.stringify(r);
  assert.ok(!json.includes('"prompt"'));
  assert.ok(!json.includes('"content"'));
});

test('an unpriced main thread has no cost instead of $0.00, and is flagged', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'workflow-retro-'));
  write(path.join(root, 's.jsonl'), [asst('m', 'claude-unpriced-1', usage(10, 10)), asst('n', 'claude-sonnet-5-5', usage(10, 10))]);
  const r = analyze({ projectDir: root, sessionArg: 's' });
  assert.equal(r.totals.mainCostUSD, null);
  assert.equal(r.totals.computedUSD, null);
  assert.ok(r.flags.some((f) => f.includes('main thread: no verified price for claude-unpriced-1')));
  assert.match(r.tree[0], /^main · 40 tok · n\/a$/);
  assert.ok(renderMermaid(r).includes('40 tok · n/a'));
});

test('a model that used no tokens does not make the cost unknown', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'workflow-retro-'));
  write(path.join(root, 's.jsonl'), [asst('m', 'claude-sonnet-5-5', usage(10, 10)), asst('n', '<synthetic>', usage(0, 0))]);
  const r = analyze({ projectDir: root, sessionArg: 's' });
  assert.ok(Math.abs(r.totals.mainCostUSD - (10 * 2 + 10 * 10) / 1e6) < 1e-12);
  assert.ok(!r.flags.some((f) => f.includes('no verified price')));
});

test('a model that only cost-state knows has no computed cost, not $0.00', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'workflow-retro-'));
  const state = { costUSD: 0.5, inputTokens: 1000, outputTokens: 10, cacheReadInputTokens: 0, cacheCreationInputTokens: 0 };
  write(path.join(root, 's.jsonl'), [asst('m', 'claude-sonnet-5-5', usage(10, 10)), { type: 'cost-state', totalCostUSD: 0.5, modelUsage: { 'claude-haiku-5-5': state } }]);
  const r = analyze({ projectDir: root, sessionArg: 's' });
  assert.equal(r.byModel['claude-haiku-5-5'].computedUSD, null);
  assert.equal(r.byModel['claude-haiku-5-5'].costStateUSD, 0.5);
});

test('signals: nesting, mechanical role on opus, high cache, duplicates', () => {
  const mk = (o) => ({ id: 'x', type: 'general-purpose', parent: 'main', depth: 1, description: null, model: 'claude-sonnet-5-5', mode: 'background', tokens: 100, cacheHit: null, costUSD: 0.1, tools: 10, startMs: 0, endMs: 10, expectedModel: null, ...o });
  const agents = [
    mk({ id: 'a', type: 'researcher', model: 'claude-opus-5-5' }),
    mk({ id: 'b', depth: 2, parent: 'a', tokens: 200000, cacheHit: 0.95 }),
    mk({ id: 'c', description: 'Same', startMs: 5, endMs: 15 }),
    mk({ id: 'd', description: 'same', startMs: 6, endMs: 16 }),
  ];
  const kinds = buildSignals(agents, 0.4).map((s) => `${s.positive ? '+' : '-'}${s.kind}`);
  assert.ok(kinds.includes('-expensive-model-on-mechanical-role'));
  assert.ok(kinds.includes('-deep-nesting'));
  assert.ok(kinds.includes('+high-cache-hit'));
  assert.ok(kinds.includes('-duplicate-description'));
  assert.ok(kinds.includes('+parallel-siblings'));
});

test('projectDirFor maps cwd the way Claude Code names project folders', () => {
  assert.equal(projectDirFor('/Users/a/my.repo', '/h/.claude'), path.join('/h/.claude', 'projects', '-Users-a-my-repo'));
  assert.equal(projectDirFor('/tmp/my_app v2', '/h/.claude'), path.join('/h/.claude', 'projects', '-tmp-my-app-v2'));
});

test('agents from plugins: role and expected model are recognised behind the prefix', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'workflow-retro-'));
  const sub = path.join(root, 's', 'subagents');
  const pluginAgentsDir = path.join(root, 'plugin-agents');
  const agentsDir = path.join(root, 'project-agents');
  for (const dir of [sub, pluginAgentsDir, agentsDir]) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(pluginAgentsDir, 'plan-verifier.md'), '---\nname: plan-verifier\nmodel: sonnet\n---\n');
  fs.writeFileSync(path.join(agentsDir, 'plan-verifier.md'), '---\nname: plan-verifier\nmodel: haiku\n---\n');
  write(path.join(root, 's.jsonl'), [asst('m', 'claude-opus-5-5', usage(1, 1))]);
  for (const [id, agentType] of [['own', 'sdd-engineering:plan-verifier'], ['project', 'plan-verifier'], ['other', 'elsewhere:plan-verifier']]) {
    write(path.join(sub, `agent-${id}.jsonl`), [asst(id, 'claude-opus-5-5', usage(1, 1))]);
    fs.writeFileSync(path.join(sub, `agent-${id}.meta.json`), JSON.stringify({ agentType, spawnDepth: 1 }));
  }
  const r = analyze({ projectDir: root, sessionArg: 's', agentsDir, pluginAgentsDir });
  const expected = Object.fromEntries(r.agents.map((a) => [a.id, a.expectedModel]));
  assert.deepEqual(expected, { own: 'sonnet', project: 'haiku', other: null });
  assert.equal(r.signals.filter((s) => s.kind === 'expensive-model-on-mechanical-role').length, 3);
});

test('mermaid has one node and one edge per agent', () => {
  const { root, agentsDir } = fixture();
  const r = analyze({ projectDir: root, sessionArg: 'sess1', agentsDir });
  const m = renderMermaid(r);
  assert.ok(m.startsWith('flowchart TD'));
  assert.equal((m.match(/-->/g) ?? []).length, 3);
});
