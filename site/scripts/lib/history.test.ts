import { expect, test } from "vitest";
import { isShallow, repoSlug, versionHistory } from "./history.ts";
import { demoFiles, tempRepo } from "./test-marketplace.ts";

const manifest = "plugins/demo/.claude-plugin/plugin.json";
const withVersion = (version: string) => ({ [manifest]: { name: "demo", version, description: "d" } });

test("lists the first commit of each version, oldest first", () => {
  const repo = tempRepo();
  repo.write(demoFiles(withVersion("1.0.0")));
  repo.commit("Add demo", "2026-01-01");
  repo.write({ [manifest]: { name: "demo", version: "1.0.0", description: "changed" } });
  repo.commit("Reword the description", "2026-01-02");
  repo.write(withVersion("1.1.0"));
  repo.commit("Add a skill", "2026-01-03");

  expect(versionHistory(repo.root, "demo")).toMatchObject([
    { plugin: "demo", version: "1.0.0", date: "2026-01-01", summary: "Add demo" },
    { plugin: "demo", version: "1.1.0", date: "2026-01-03", summary: "Add a skill" },
  ]);
});

test("skips commits where the manifest is broken or deleted", () => {
  const repo = tempRepo();
  repo.write(demoFiles({ [manifest]: "{ broken" }));
  repo.commit("Break it", "2026-01-01");
  repo.write(withVersion("1.0.0"));
  repo.commit("Fix it", "2026-01-02");
  repo.git(["rm", "-q", manifest]);
  repo.commit("Delete it", "2026-01-03");

  expect(versionHistory(repo.root, "demo").map((u) => u.summary)).toEqual(["Fix it"]);
});

test("a full clone is not shallow", () => {
  const repo = tempRepo();
  repo.write({ "a.txt": "a" });
  repo.commit("Add a", "2026-01-01");
  expect(isShallow(repo.root)).toBe(false);
});

test("finds the slug in the environment or in the origin remote", () => {
  const repo = tempRepo();
  expect(repoSlug(repo.root, { GITHUB_REPOSITORY: "ci/slug" })).toBe("ci/slug");
  repo.git(["remote", "add", "origin", "git@github.com:owner/name.with.dots.git"]);
  expect(repoSlug(repo.root, {})).toBe("owner/name.with.dots");
  repo.git(["remote", "set-url", "origin", "https://github.com/owner/repo"]);
  expect(repoSlug(repo.root, {})).toBe("owner/repo");
  repo.git(["remote", "set-url", "origin", "https://example.com/owner/repo"]);
  expect(() => repoSlug(repo.root, {})).toThrow("not a GitHub repository");
});
