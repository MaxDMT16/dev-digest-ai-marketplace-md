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

for (const word of ["DevDigest", "@devdigest/shared", "reviewer-core", "MockLLMProvider", "MockGitClient", "INSIGHTS.md", "MaxDMT16"]) {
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

test("checks a plugin that has no skills or agents", () => {
  const solo = mkdtempSync(join(tmpdir(), "check-references-solo-"));
  try {
    mkdirSync(join(solo, "plugins/solo/.claude-plugin"), { recursive: true });
    writeFileSync(join(solo, "plugins/solo/.claude-plugin/plugin.json"), JSON.stringify({ name: "solo", version: "1.0.0", author: { name: "MaxDMT16" } }));
    writeFileSync(join(solo, "plugins/solo/README.md"), "Built from DevDigest. See [x](missing.md).\n");
    const errors = check(solo);
    assert.equal(errors.length, 2, errors.join("\n"));
    assert.match(errors[0], /belongs to the source project/);
    assert.match(errors[1], /broken link: missing\.md/);
  } finally {
    rmSync(solo, { recursive: true, force: true });
  }
});

test("rejects an unprefixed skill in a frontmatter list", () => {
  put("sdd-engineering/agents/plan-writer.md", "---\nname: plan-writer\nskills:\n  - zod\n---\nBody.\n");
  failsWith(/"zod" needs a plugin prefix/);
});

test("rejects an unprefixed skill in an inline frontmatter list", () => {
  put("sdd-engineering/agents/plan-writer.md", "---\nname: plan-writer\nskills: [zod]\n---\nBody.\n");
  failsWith(/"zod" needs a plugin prefix/);
});

test("accepts a prefixed skill in a frontmatter list", () => {
  put("sdd-engineering/agents/plan-writer.md", "---\nname: plan-writer\nskills:\n  - engineering-paved-path:zod\n---\nBody.\n");
  assert.deepEqual(check(root), []);
});

const researcher = () => put("engineering-paved-path/agents/researcher.md", "---\nname: researcher\n---\nResearch.\n");

test("rejects Agent() with an unprefixed name", () => {
  researcher();
  agent("Call Agent(researcher).");
  failsWith(/"researcher" needs a plugin prefix/);
});

for (const text of ["subagent_type: researcher", 'subagent_type: "researcher"', "subagent_type: `researcher`"]) {
  test(`rejects an unprefixed subagent_type: ${text}`, () => {
    researcher();
    agent(text);
    failsWith(/"researcher" needs a plugin prefix/);
  });
}

test("accepts prefixed Agent() and subagent_type", () => {
  researcher();
  agent('Call Agent(engineering-paved-path:researcher) with subagent_type: "engineering-paved-path:researcher".');
  assert.deepEqual(check(root), []);
});

test("rejects an unprefixed hyphenated name in bold", () => {
  agent("Ask **fact-finder** first.");
  failsWith(/"fact-finder" needs a plugin prefix/);
});

test("accepts bold for the file's own name", () => {
  put("sdd-engineering/agents/implementer-backend.md", "---\nname: implementer-backend\n---\nYou are **implementer-backend**.\n");
  assert.deepEqual(check(root), []);
});

const GENERIC = [
  "security-reviewer", "test-writer", "doc-writer", "implementer-ui", "LLMProvider", "MockGitClient",
  "LocalSecretsProvider", "reviewer-core", "agent-runner", "run-executor", "repo-intel", "format-cost",
  "SeverityBadge", "vendor/shared", "engineering-insights", "skills-lock", "INSIGHTS.md", "MaxDMT16",
];

test("accepts the source project's generic names in a plugin that was not extracted from it", () => {
  put("other/README.md", `${GENERIC.join("\n")}\n`);
  assert.deepEqual(check(root), []);
});

for (const name of ["research-tools", "architecture-review"]) {
  test(`rejects a generic name in the extracted plugin ${name}`, () => {
    put(`${name}/.claude-plugin/plugin.json`, JSON.stringify({ name, version: "1.0.0" }));
    put(`${name}/README.md`, "Ask the security-reviewer.\n");
    failsWith(/"security-reviewer" belongs to the source project/);
  });
}

for (const word of ["DevDigest", "@devdigest/shared", "dev_digest", "Dev Digest", "dev-digest"]) {
  test(`rejects the source project's identity in any plugin: ${word}`, () => {
    put("other/README.md", `See ${word}.\n`);
    failsWith(/belongs to the source project/);
  });
}

test("accepts ordinary words that contain project names", () => {
  put("engineering-paved-path/skills/zod/notes.md", "Share your insights. Use mockGithub in tests.\n");
  assert.deepEqual(check(root), []);
});

test("ignores links in an indented fence inside a list", () => {
  agent("- Step one:\n\n  ```md\n  [x](missing.md)\n  ```");
  assert.deepEqual(check(root), []);
});

test("keeps a fence nested in a longer fence closed, and still reports a broken link after it", () => {
  agent("````md\n```md\n[x](missing.md)\n```\n````\n\nThen [real](gone.md).");
  failsWith(/broken link: gone\.md/);
});

for (const word of ["dev_digest", "Dev Digest"]) {
  test(`rejects another spelling of the source project's name: ${word}`, () => {
    put("engineering-paved-path/skills/zod/notes.md", `See ${word}.\n`);
    failsWith(/belongs to the source project/);
  });
}

for (const extension of ["cjs", "toml", "html"]) {
  test(`scans .${extension} files`, () => {
    put(`engineering-paved-path/skills/zod/file.${extension}`, "DevDigest\n");
    failsWith(/belongs to the source project/);
  });
}

for (const [shape, list] of [
  ["an unindented block", "skills:\n- zod"],
  ["a comma list without brackets", "skills: engineering-paved-path:fact-finder, zod"],
  ["an item with a comment", "skills:\n  - zod # validation"],
]) {
  test(`rejects an unprefixed skill in ${shape}`, () => {
    put("sdd-engineering/agents/plan-writer.md", `---\nname: plan-writer\n${list}\n---\nBody.\n`);
    failsWith(/"zod" needs a plugin prefix/);
  });
}

test("reports an unprefixed hyphenated skill in a block list once", () => {
  put("sdd-engineering/agents/plan-writer.md", "---\nname: plan-writer\nskills:\n  - fact-finder\n---\nBody.\n");
  failsWith(/plan-writer\.md:4: "fact-finder" needs a plugin prefix/);
});

for (const text of ["Call Agent(engineering-paved-path:fact-finder, zod).", '{"subagent_type": "zod"}']) {
  test(`rejects an unprefixed name: ${text}`, () => {
    agent(text);
    failsWith(/"zod" needs a plugin prefix/);
  });
}

test("rejects a mistyped plugin prefix", () => {
  agent("Load `engineering-pavedpath:zod`.");
  failsWith(/"engineering-pavedpath:zod" names an unknown plugin/);
});

test("accepts a package specifier that looks like a prefixed name", () => {
  agent("Import `npm:zod`.");
  assert.deepEqual(check(root), []);
});
