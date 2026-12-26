#!/usr/bin/env node
// PreToolUse hook for Write and Edit. Limits one agent to the given globs and ignores every other caller.
// Usage: node allow-paths.mjs <agent-type> <glob>...   (globs are relative to the project root)
// Exit 0 = no objection, exit 2 + stderr = block. Input that cannot be read or belongs to another agent is
// never blocked, because this hook runs on every edit in the project.
// `*` matches within one path segment, `**` across segments.
import { realpathSync } from "node:fs";
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";

const [agentType, ...globs] = process.argv.slice(2);

function globToRegExp(glob) {
  let re = "";
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === "*" && glob[i + 1] === "*") {
      const folders = glob[i + 2] === "/";
      re += folders ? "(?:.*/)?" : ".*";
      i += folders ? 2 : 1;
    } else if (c === "*") re += "[^/]*";
    else if (c === "?") re += "[^/]";
    else re += c.replace(/[.+^${}()|[\]\\]/g, "\\$&");
  }
  return new RegExp(`^${re}$`);
}

// Resolves symlinks in the part of the path that exists, so a link cannot lead out of the allowed folder.
function real(path) {
  try {
    return realpathSync(path);
  } catch {
    const parent = dirname(path);
    return parent === path ? path : join(real(parent), basename(path));
  }
}

function block(message) {
  process.stderr.write(`allow-paths: ${message} Allowed for ${agentType}: ${globs.join(", ")}.\n`);
  process.exit(2);
}

let raw = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (d) => (raw += d));
process.stdin.on("end", () => {
  let input;
  try {
    input = JSON.parse(raw);
  } catch {
    process.exit(0);
  }
  if (!agentType || input?.agent_type !== agentType) process.exit(0);

  const file = input.tool_input?.file_path;
  if (typeof file !== "string" || file === "") block("the edit has no file path.");
  const cwd = input.cwd || process.cwd();
  const root = real(process.env.CLAUDE_PROJECT_DIR || cwd);
  const path = relative(root, real(isAbsolute(file) ? file : resolve(cwd, file))).split(sep).join("/");
  if (path.startsWith("..") || isAbsolute(path)) block(`${file} is outside the project.`);
  if (!globs.some((g) => globToRegExp(g).test(path))) block(`${path} is outside the write scope.`);
});
