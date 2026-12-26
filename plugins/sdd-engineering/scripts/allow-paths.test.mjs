import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";

const SCRIPT = fileURLToPath(new URL("./allow-paths.mjs", import.meta.url));
const PLANNER = "sdd-engineering:implementation-planner";
let root;

before(() => {
  root = mkdtempSync(join(tmpdir(), "allow-paths-"));
  mkdirSync(join(root, "docs/plans"), { recursive: true });
  mkdirSync(join(root, "src"));
  symlinkSync(join(root, "src"), join(root, "docs/plans/link"));
  // Links whose target does not exist, so nobody can tell where a write through them lands.
  symlinkSync(join(root, "..", `${basename(root)}-gone.md`), join(root, "docs/plans/dangling-out.md"));
  symlinkSync(join(root, "docs/plans/gone.md"), join(root, "docs/plans/dangling-in.md"));
  symlinkSync(join(root, "..", `${basename(root)}-gone`), join(root, "docs/plans/dangling-dir"));
  symlinkSync(join(root, "docs/plans/loop.md"), join(root, "docs/plans/loop.md"));
  writeFileSync(join(root, "docs/plans/real.md"), "");
  symlinkSync(join(root, "docs/plans/real.md"), join(root, "docs/plans/alias.md"));
});
after(() => rmSync(root, { recursive: true, force: true }));

function run(input, glob = "docs/plans/*.md") {
  const { status, stderr } = spawnSync("node", [SCRIPT, PLANNER, glob], {
    input: typeof input === "string" ? input : JSON.stringify({ cwd: root, ...input }),
    env: { ...process.env, CLAUDE_PROJECT_DIR: root },
    encoding: "utf8",
  });
  return { status, stderr };
}
const edit = (agent_type, file_path) => run({ agent_type, tool_input: { file_path } });

test("lets the planner write a plan", () => {
  assert.equal(edit(PLANNER, join(root, "docs/plans/a-plan.md")).status, 0);
  assert.equal(edit(PLANNER, "docs/plans/a-plan.md").status, 0);
});

for (const file of ["src/app.ts", "docs/plans/a.txt", "docs/plans/deep/a.md", "docs/plans/../../src/a.md", "../out.md", "docs/plans/link/a.md"]) {
  test(`blocks the planner on ${file}`, () => {
    const { status, stderr } = edit(PLANNER, file);
    assert.equal(status, 2);
    assert.match(stderr, /Allowed for sdd-engineering:implementation-planner: docs\/plans\/\*\.md/);
  });
}

for (const [file, glob] of [
  ["docs/plans/dangling-out.md"],
  ["docs/plans/dangling-in.md"],
  ["docs/plans/loop.md"],
  ["docs/plans/dangling-dir/a.md", "docs/**/*.md"],
  ["docs/plans/dangling-dir/deeper/a.md", "docs/**/*.md"],
]) {
  test(`blocks the planner on the unresolvable link in ${file}`, () => {
    const { status, stderr } = run({ agent_type: PLANNER, tool_input: { file_path: join(root, file) } }, glob);
    assert.equal(status, 2);
    assert.match(stderr, /symlink that cannot be resolved/);
  });
}

test("lets the planner write through a link that resolves inside the scope, and into missing folders", () => {
  assert.equal(edit(PLANNER, "docs/plans/alias.md").status, 0);
  assert.equal(edit(PLANNER, "docs/plans/real.md").status, 0);
  assert.equal(run({ agent_type: PLANNER, tool_input: { file_path: "docs/new/deeper/a.md" } }, "docs/**/*.md").status, 0);
});

test("blocks the planner when the path is missing", () => assert.equal(run({ agent_type: PLANNER, tool_input: {} }).status, 2));

test("ignores the main session, other agents and unreadable input", () => {
  assert.equal(edit(undefined, "src/app.ts").status, 0);
  assert.equal(edit("sdd-engineering:implementer-backend", "src/app.ts").status, 0);
  assert.equal(edit("implementation-planner", "src/app.ts").status, 0);
  assert.equal(run("not json").status, 0);
});

test("matches **/ only at a folder boundary", () => {
  const under = (file_path) => run({ agent_type: PLANNER, tool_input: { file_path } }, "docs/**/a.md").status;
  assert.equal(under("docs/a.md"), 0);
  assert.equal(under("docs/plans/a.md"), 0);
  assert.equal(under("docs/xa.md"), 2);
});
