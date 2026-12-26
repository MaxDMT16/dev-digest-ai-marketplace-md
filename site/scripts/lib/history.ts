import { execFileSync } from "node:child_process";
import type { Update } from "../../src/catalog/types.ts";

function git(root: string, ...args: string[]): string {
  return execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
}

export function isShallow(root: string): boolean {
  return git(root, "rev-parse", "--is-shallow-repository") === "true";
}

/** `owner/repo` from GITHUB_REPOSITORY, or from the origin remote. */
export function repoSlug(root: string, env: NodeJS.ProcessEnv = process.env): string {
  if (env.GITHUB_REPOSITORY) return env.GITHUB_REPOSITORY;
  const url = git(root, "remote", "get-url", "origin");
  const match = /github\.com[:/]([^/]+\/[^/]+?)(?:\.git)?\/?$/.exec(url);
  if (!match) throw new Error(`origin is not a GitHub repository: ${url}`);
  return match[1];
}

export type TimedUpdate = Update & { time: number };

/** One update for each version of a plugin: the first commit where plugin.json has it. Oldest first. */
export function versionHistory(root: string, plugin: string): TimedUpdate[] {
  const file = `plugins/${plugin}/.claude-plugin/plugin.json`;
  const log = git(root, "log", "--reverse", "--format=%H%x09%ct%x09%cs%x09%s", "--", file);
  const updates = new Map<string, TimedUpdate>();
  for (const line of log ? log.split("\n") : []) {
    const [hash, time, date, ...subject] = line.split("\t");
    let version: unknown;
    try {
      version = JSON.parse(git(root, "show", `${hash}:${file}`)).version;
    } catch {
      continue; // The file was deleted or broken in this commit.
    }
    if (typeof version === "string" && !updates.has(version)) {
      updates.set(version, { plugin, version, date, summary: subject.join("\t"), time: Number(time) });
    }
  }
  return [...updates.values()];
}
