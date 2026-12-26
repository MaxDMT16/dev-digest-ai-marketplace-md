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
  write(path.join(sub, 'agent-bbb.jsonl'), [asst('b1', 'claude-haiku-5-5', usage(10, 10), [], 2)]);
  fs.writeFileSync(path.join(sub, 'agent-bbb.meta.json'), JSON.stringify({ agentType: 'researcher', toolUseId: 'tu2', spawnDepth: 2, parentAgentId: 'aaa', requestShape: 'foreground', description: 'Trace' }));
  // agent without meta: type and parent come from spawn records.
  write(path.join(root, sid, 'subagents', 'agent-ccc.jsonl'), [asst('c1', 'claude-sonnet-5-5', usage(10, 10), [], 3)]);
  return { root, agentsDir: path.join(root, 'no-agents') };
}

test('costOf uses verified prices and returns null for unknown models', () => {
  const u = { input: 1e6, output: 1e6, cacheRead: 1e6, cacheWrite5m: 1e6, cacheWrite1h: 1e6 };
  assert.equal(costOf(u, 'claude-sonnet-5-5'), 2 + 10 + 0.1 + 2.5 + 4);
  assert.equal(costOf(u, 'claude-haiku-5-5'), null);
  assert.equal(costOf(u, 'claude-opus-5-5-20261201'), 4 + 20 + 0.2 + 5 + 8);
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
  assert.ok(r.flags.some((f) => f.includes('no verified price for claude-haiku-5-5')));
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
  write(path.join(root, 's.jsonl'), [asst('m', 'claude-haiku-5-5', usage(10, 10)), asst('n', 'claude-sonnet-5-5', usage(10, 10))]);
  const r = analyze({ projectDir: root, sessionArg: 's' });
  assert.equal(r.totals.mainCostUSD, null);
  assert.equal(r.totals.computedUSD, null);
  assert.ok(r.flags.some((f) => f.includes('main thread: no verified price for claude-haiku-5-5')));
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
