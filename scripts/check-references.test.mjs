import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, test } from "node:test";
import { check } from "./check-references.mjs";

let root;
const put = (path, text) => {
  const file = join(root, "plugins", path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
};
const plugin = (name, dependencies) =>
  put(`${name}/.claude-plugin/plugin.json`, JSON.stringify({ name, version: "1.0.0", author: { name: "MaxDMT16" }, dependencies }));
const agent = (text) => put("sdd-engineering/agents/plan-writer.md", `---\nname: plan-writer\n---\n${text}\n`);

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "check-references-"));
  plugin("engineering-paved-path");
  put("engineering-paved-path/skills/zod/SKILL.md", "---\nname: zod\n---\nUse `server/` freely.\n");
  put("engineering-paved-path/agents/fact-finder.md", "---\nname: fact-finder\n---\nFind facts.\n");
  plugin("other");
  put("other/skills/extra/SKILL.md", "---\nname: extra\n---\nExtra.\n");
  plugin("sdd-engineering", [{ name: "engineering-paved-path", version: "^1.0.0" }]);
  agent("You are **plan-writer**. Ask `engineering-paved-path:fact-finder`, load `engineering-paved-path:zod`.");
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

const failsWith = (pattern) => {
  const errors = check(root);
  assert.equal(errors.length, 1, errors.join("\n"));
  assert.match(errors[0], pattern);
};

test("accepts clean plugins", () => assert.deepEqual(check(root), []));

test("accepts the marketplace name and notices", () => {
  put("sdd-engineering/README.md", "claude plugin install sdd-engineering@dev-digest-ai-marketplace-md\n");
  put("sdd-engineering/THIRD_PARTY_NOTICES.md", "Adapted from DevDigest.\n");
  assert.deepEqual(check(root), []);
});

for (const word of ["DevDigest", "@devdigest/shared", "reviewer-core", "MockLLMProvider", "INSIGHTS.md", "MaxDMT16"]) {
  test(`rejects the source project's name: ${word}`, () => {
    put("engineering-paved-path/skills/zod/notes.md", `See ${word}.\n`);
    failsWith(/plugins\/engineering-paved-path\/skills\/zod\/notes\.md:1: .*belongs to the source project/);
  });
}

for (const word of ["`server/src`", "client/app", "a.it.test.ts", ".claude/skills/x", "агент"]) {
  test(`rejects the source project's layout in an agent: ${word}`, () => {
    agent(`Look at ${word}.`);
    failsWith(/assumes the source project's layout/);
  });
}

test("rejects a broken link", () => {
  agent("Read [this](missing.md).");
  failsWith(/broken link: missing\.md/);
});

test("rejects a link that leaves the plugin", () => {
  agent("Read [this](../../engineering-paved-path/skills/zod/SKILL.md).");
  failsWith(/link leaves the plugin/);
});

test("ignores links in code", () => {
  agent("```md\n[x](missing.md)\n```\nand `[y](gone.md)`");
  assert.deepEqual(check(root), []);
});

test("rejects a reference to a missing component", () => {
  agent("Ask `engineering-paved-path:nobody`.");
  failsWith(/"engineering-paved-path:nobody" does not exist/);
});

test("rejects a reference to an undeclared dependency", () => {
  agent("Load `other:extra`.");
  failsWith(/"other" is not in dependencies/);
});

for (const text of ["Load `zod`.", "Ask fact-finder first.", "Run /extra now.", "Run `/zod <x>`."]) {
  test(`rejects a name without a prefix: ${text}`, () => {
    agent(text);
    failsWith(/needs a plugin prefix/);
  });
}
