import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, onTestFinished, test } from "vitest";
import { buildCatalog } from "./build-catalog.ts";
import { demoFiles, tempRepo } from "./test-marketplace.ts";

const MANIFEST = "plugins/demo/.claude-plugin/plugin.json";
const manifest = (fields: object) => ({ name: "demo", version: "1.0.0", description: "A demo plugin.", ...fields });

function build(changes: Record<string, string | object | null> = {}) {
  const repo = tempRepo();
  repo.write(demoFiles(changes));
  repo.commit("Add demo", "2026-01-01");
  return buildCatalog(repo.root, "owner/repo");
}
const item = (result: ReturnType<typeof build>, id: string) => result.catalog.items.find((i) => i.id === id);

test("indexes a plugin", () => {
  const result = build({
    [MANIFEST]: manifest({
      author: { name: "Demo Team" },
      keywords: ["extra"],
      dependencies: ["other", { name: "third", version: "^1.0.0" }],
    }),
  });
  expect(result.errors).toEqual([]);
  expect(result.catalog).toMatchObject({ marketplace: "test-market", repo: "owner/repo" });
  expect(result.catalog.updates).toEqual([
    { plugin: "demo", version: "1.0.0", date: "2026-01-01", summary: "Add demo" },
  ]);
  expect(item(result, "plugin/demo")).toEqual({
    id: "plugin/demo",
    type: "plugin",
    name: "demo",
    plugin: "demo",
    description: "A demo plugin.",
    author: "Demo Team",
    keywords: ["react", "nextjs", "extra"],
    version: "1.0.0",
    updated: "2026-01-01",
    sourceUrl: "https://github.com/owner/repo/tree/main/plugins/demo",
    html: "<h1>Demo</h1>\n<p>Hello.</p>\n",
    dependencies: [
      { name: "other", range: null },
      { name: "third", range: "^1.0.0" },
    ],
    components: [],
  });
});

test("indexes skills, agents and commands", () => {
  const result = build({
    "plugins/demo/skills/one/SKILL.md":
      "---\nname: one\ndescription: >\n  Helps with\n  React.\nmetadata:\n  tags: ui, web\n---\n\nBody of *one*.\n",
    "plugins/demo/agents/two.md": "---\nname: two\ndescription: Reviews code.\n---\nBody.\n",
    "plugins/demo/commands/three.md": "---\ndescription: Runs a check.\n---\nBody.\n",
  });
  expect(result.errors).toEqual([]);
  expect(item(result, "plugin/demo")?.components).toEqual(["skill/demo/one", "agent/demo/two", "command/demo/three"]);
  expect(item(result, "skill/demo/one")).toMatchObject({
    name: "one",
    description: "Helps with React.",
    author: "Demo Team",
    version: "1.0.0",
    updated: "2026-01-01",
    keywords: ["react", "ui", "web"],
    html: "<p>Body of <em>one</em>.</p>\n",
    sourceUrl: "https://github.com/owner/repo/blob/main/plugins/demo/skills/one/SKILL.md",
  });
  expect(item(result, "agent/demo/two")?.keywords).toEqual([]);
  expect(item(result, "command/demo/three")?.description).toBe("Runs a check.");
});

test("indexes each hook group and numbers equal names", () => {
  const result = build({
    "plugins/demo/hooks/hooks.json": {
      description: "Formats files.",
      hooks: {
        PostToolUse: [{ matcher: "Write|Edit", hooks: [] }, { matcher: "Write|Edit", hooks: [] }],
        Stop: [{ hooks: [] }],
      },
    },
  });
  expect(result.errors).toEqual([]);
  const hooks = result.catalog.items.filter((i) => i.type === "hook");
  expect(hooks.map((h) => h.name)).toEqual(["PostToolUse (Write|Edit)", "PostToolUse (Write|Edit) 2", "Stop"]);
  expect(hooks[0].description).toBe("Formats files.");
});

test("indexes MCP servers without anything that can hold a secret", () => {
  const result = build({
    "plugins/demo/.mcp.json": {
      mcpServers: { local: { command: "run-SECRET", args: ["SECRET"], env: { TOKEN: "SECRET" } } },
    },
    [MANIFEST]: manifest({
      mcpServers: { remote: { type: "sse", url: "https://SECRET", headers: { Authorization: "SECRET" } } },
    }),
  });
  expect(result.errors).toEqual([]);
  expect(item(result, "mcp/demo/local")).toMatchObject({ transport: "stdio", description: "A demo plugin." });
  expect(item(result, "mcp/demo/remote")).toMatchObject({ transport: "sse" });
  expect(JSON.stringify(result.catalog)).not.toContain("SECRET");
});

test("a version that is not committed has no date", () => {
  const repo = tempRepo();
  repo.write(demoFiles());
  repo.commit("Add demo", "2026-01-01");
  repo.write({ [MANIFEST]: manifest({ version: "1.1.0" }) });
  const { catalog } = buildCatalog(repo.root, "owner/repo");
  expect(catalog.items[0]).toMatchObject({ version: "1.1.0", updated: null });
  expect(catalog.updates.map((u) => u.version)).toEqual(["1.0.0"]);
});

test("sorts updates from newest to oldest", () => {
  const repo = tempRepo();
  repo.write(demoFiles());
  repo.commit("First", "2026-01-01");
  repo.write({ [MANIFEST]: manifest({ version: "1.1.0" }) });
  repo.commit("Second", "2026-01-02");
  expect(buildCatalog(repo.root, "owner/repo").catalog.updates.map((u) => u.summary)).toEqual(["Second", "First"]);
});

const SKILL = "plugins/demo/skills/one/SKILL.md";
test.each<[string, Record<string, string | object | null>, string]>([
  ["invalid JSON", { [MANIFEST]: "{" }, `${MANIFEST}: invalid JSON`],
  ["invalid YAML", { [SKILL]: "---\nname: [\n---\n" }, `${SKILL}: invalid YAML`],
  ["no README", { "plugins/demo/README.md": null }, "plugins/demo/README.md: file is missing"],
  ["no plugin description", { [MANIFEST]: { name: "demo", version: "1.0.0" } }, `${MANIFEST}: description is missing`],
  ["no skill name", { [SKILL]: "---\ndescription: d\n---\n" }, `${SKILL}: name is missing`],
  ["empty skill description", { [SKILL]: '---\nname: one\ndescription: " "\n---\n' }, `${SKILL}: description is missing`],
  ["a skill folder without SKILL.md", { "plugins/demo/skills/one/notes.md": "x" }, `${SKILL}: file is missing`],
  [
    "two items with one id",
    { [SKILL]: "---\nname: x\ndescription: d\n---\n", "plugins/demo/skills/two/SKILL.md": "---\nname: x\ndescription: d\n---\n" },
    'two items have the id "skill/demo/x"',
  ],
  [
    "a source outside plugins/",
    { ".claude-plugin/marketplace.json": { name: "m", plugins: [{ name: "demo", source: { source: "github", repo: "a/b" } }] } },
    'source of "demo" must be an existing folder "./plugins/demo"',
  ],
  ["custom component paths", { [MANIFEST]: manifest({ skills: "./custom" }) }, `${MANIFEST}: "skills" is not supported`],
  ["mcpServers as a path", { [MANIFEST]: manifest({ mcpServers: "./mcp.json" }) }, `${MANIFEST}: "mcpServers" as a path`],
])("reports %s", (_, changes, expected) => {
  const { errors } = build(changes);
  expect(errors).toHaveLength(1);
  expect(errors[0]).toContain(expected);
});

test("reports a shallow clone", () => {
  const repo = tempRepo();
  repo.write(demoFiles());
  repo.commit("First", "2026-01-01");
  repo.write({ "a.txt": "a" });
  repo.commit("Second", "2026-01-02");
  const clone = mkdtempSync(join(tmpdir(), "catalog-shallow-"));
  onTestFinished(() => rmSync(clone, { recursive: true, force: true }));
  execFileSync("git", ["clone", "-q", "--depth", "1", `file://${repo.root}`, clone], { stdio: "pipe" });
  expect(buildCatalog(clone, "owner/repo").errors).toEqual([expect.stringContaining("shallow clone")]);
});
