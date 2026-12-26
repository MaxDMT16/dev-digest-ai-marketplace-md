import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { onTestFinished } from "vitest";

export type Files = Record<string, string | object>;

/** A small valid marketplace with one plugin, `demo`. Override or add files; null removes one. */
export function demoFiles(changes: Record<string, string | object | null> = {}): Files {
  const files: Record<string, string | object | null> = {
    ".claude-plugin/marketplace.json": {
      name: "test-market",
      owner: { name: "Owner" },
      plugins: [{ name: "demo", source: "./plugins/demo", keywords: ["react", "nextjs"] }],
    },
    "plugins/demo/.claude-plugin/plugin.json": {
      name: "demo",
      version: "1.0.0",
      description: "A demo plugin.",
      author: { name: "Demo Team" },
    },
    "plugins/demo/README.md": "# Demo\n\nHello.\n",
    ...changes,
  };
  return Object.fromEntries(Object.entries(files).filter((e): e is [string, string | object] => e[1] !== null));
}

/** A temporary git repository, deleted when the test ends. */
export function tempRepo() {
  const root = mkdtempSync(join(tmpdir(), "catalog-"));
  onTestFinished(() => rmSync(root, { recursive: true, force: true }));
  const git = (args: string[], env: NodeJS.ProcessEnv = {}) =>
    execFileSync("git", args, { cwd: root, env: { ...process.env, ...env }, stdio: "pipe" });
  git(["init", "-q", "-b", "main"]);

  return {
    root,
    git,
    write(files: Files) {
      for (const [file, content] of Object.entries(files)) {
        mkdirSync(dirname(join(root, file)), { recursive: true });
        writeFileSync(join(root, file), typeof content === "string" ? content : JSON.stringify(content));
      }
    },
    commit(subject: string, date: string) {
      const time = `${date}T12:00:00Z`;
      git(["add", "-A"]);
      git(
        ["-c", "user.name=Test", "-c", "user.email=test@example.com", "-c", "commit.gpgsign=false", "commit", "-qm", subject],
        { GIT_AUTHOR_DATE: time, GIT_COMMITTER_DATE: time },
      );
    },
  };
}
