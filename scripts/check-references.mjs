#!/usr/bin/env node
// Checks that plugins stay portable: no traces of the project they came from, no broken links and no
// references to components that do not exist or are not declared as dependencies.
// Usage: node scripts/check-references.mjs [marketplace-root]
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, extname, join, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";

const TEXT = new Set([".md", ".mdc", ".json", ".mjs", ".js", ".ts", ".tsx", ".py", ".sh", ".yaml", ".yml", ".txt"]);

// Names from the source project. Forbidden in every plugin file.
const IDENTITY =
  /dev-?digest|MaxDMT16|reviewer-core|agent-runner|Mock(?:LLM|Git)\w*|LocalSecrets\w*|LLMProvider|repo-intel|run-executor|format-(?:usage|cost)\b|SeverityBadge|RunCostBadge|PrFindings\w*|\bINSIGHTS\b|vendor\/(?:shared|ui)|pr-self-review|engineering-insights|agents-retro|sdd-implement|implementer-ui|test-writer|security-reviewer|doc-writer|skills-lock|run-retro-session/gi;

// The source project's layout and habits. Forbidden where the text gives instructions about a project.
const LAYOUT =
  /(?<![\w/.@-])(?:server|client|e2e|mcp)\/|\.claude\/(?:agents|skills|hooks)|\.it\.test|next-intl|db:generate|check:boundaries|[Ѐ-ӿ]+/g;

// Where the layout rule applies: plugins extracted from the source project. A list names the skills that were
// rewritten; the plugin's other skills are third-party copies, where `server/` is an ordinary example.
const EXTRACTED = {
  "engineering-paved-path": ["onion-architecture", "frontend-architecture", "unit-testing"],
  "research-tools": "all",
  "architecture-review": "all",
  "sdd-engineering": "all",
};

// Reviewed exceptions: this exact text is ignored in this file.
const ALLOWED = {
  "engineering-paved-path/skills/frontend-architecture/examples.md": ["server/{data.ts,actions.ts}"],
  // Broken in the original skill; copied skills are not edited.
  "engineering-paved-path/skills/zod/AGENTS.md": ["](metadata.json)"],
  "engineering-paved-path/skills/zod/assets/templates/_template.md": ["](URL)"],
};

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name);
    return e.isDirectory() ? walk(path) : [path];
  });
}

const lineOf = (text, index) => text.slice(0, index).split("\n").length;
// Replaces a match with spaces, so that line numbers stay correct.
const blank = (text, pattern) => text.replace(pattern, (m) => m.replace(/[^\n]/g, " "));
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function loadPlugins(root) {
  const base = join(root, "plugins");
  const plugins = new Map();
  for (const entry of readdirSync(base, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const dir = join(base, entry.name);
    const manifest = JSON.parse(readFileSync(join(dir, ".claude-plugin/plugin.json"), "utf8"));
    const skillsDir = join(dir, "skills");
    const agentsDir = join(dir, "agents");
    const skills = existsSync(skillsDir)
      ? readdirSync(skillsDir).filter((s) => existsSync(join(skillsDir, s, "SKILL.md")))
      : [];
    const agents = existsSync(agentsDir)
      ? readdirSync(agentsDir).filter((a) => a.endsWith(".md")).map((a) => a.slice(0, -3))
      : [];
    const deps = (manifest.dependencies ?? []).map((d) => (typeof d === "string" ? d : d.name).split("@")[0]);
    plugins.set(entry.name, { dir, deps, components: new Set([...skills, ...agents]) });
  }
  return plugins;
}

function hasLayoutRule(pluginPath) {
  const [plugin, folder, name] = pluginPath.split("/");
  const scope = EXTRACTED[plugin];
  return scope === "all" || (scope !== undefined && (folder !== "skills" || scope.includes(name)));
}

export function check(root) {
  const errors = [];
  const plugins = loadPlugins(root);
  const names = [...plugins.keys()].map(escape).join("|");
  const components = [...plugins.values()].flatMap((p) => [...p.components]);
  if (!components.length) return errors;

  const reference = new RegExp(`(?<![\\w-])(${names}):([a-z0-9][a-z0-9-]*)`, "g");
  const any = components.map(escape).join("|");
  const hyphenated = components.filter((c) => c.includes("-")).map(escape).join("|") || "(?!)";
  // `name`, /name, or a hyphenated name anywhere, unless a plugin prefix or a path comes before it.
  const bare = new RegExp(
    `\`/?(${any})(?=[\`\\s])|(?<=^|[\\s(])/(${any})(?![\\w/-])|(?<![\\w:/.*-])(${hyphenated})(?![\\w-]|\\.\\w)`,
    "gm",
  );

  for (const [plugin, { dir, deps }] of plugins) {
    for (const file of walk(dir)) {
      const pluginPath = relative(join(root, "plugins"), file).split(sep).join("/");
      const inside = relative(dir, file).split(sep).join("/");
      if (!TEXT.has(extname(file)) || inside === "THIRD_PARTY_NOTICES.md") continue;

      const report = (text, index, message) => errors.push(`plugins/${pluginPath}:${lineOf(text, index)}: ${message}`);
      let text = readFileSync(file, "utf8");

      // The marketplace's own name contains the name of the source project.
      text = blank(text, /(?:MaxDMT16\/)?dev-digest-ai-marketplace-md/g);
      if (inside === ".claude-plugin/plugin.json") text = blank(text, /MaxDMT16/g);
      for (const allowed of ALLOWED[pluginPath] ?? []) text = blank(text, new RegExp(escape(allowed), "g"));

      for (const m of text.matchAll(IDENTITY)) report(text, m.index, `"${m[0]}" belongs to the source project`);
      if (hasLayoutRule(pluginPath)) {
        for (const m of text.matchAll(LAYOUT)) report(text, m.index, `"${m[0]}" assumes the source project's layout`);
      }

      if (extname(file) !== ".md") continue;

      // Links, outside code.
      const prose = blank(blank(text, /^(```|~~~)[\s\S]*?^\1/gm), /`[^`\n]*`/g);
      for (const m of prose.matchAll(/\]\(<?([^)\s>]+)>?[^)]*\)/g)) {
        const target = m[1].split("#")[0];
        if (!target || /^[a-z][a-z+.-]*:/i.test(target) || target.startsWith("$")) continue;
        const path = resolve(dirname(file), target);
        if (relative(dir, path).startsWith("..")) report(text, m.index, `link leaves the plugin: ${target}`);
        else if (!existsSync(path)) report(text, m.index, `broken link: ${target}`);
      }

      // Prefixed references.
      for (const m of text.matchAll(reference)) {
        const [, target, component] = m;
        if (!plugins.get(target).components.has(component)) report(text, m.index, `"${m[0]}" does not exist`);
        else if (target !== plugin && !deps.includes(target)) {
          report(text, m.index, `"${m[0]}" is used, but "${target}" is not in dependencies`);
        }
      }

      // Names without a prefix, in the extracted agents and the skills that orchestrate them.
      if (EXTRACTED[plugin] === "all" && /^(?:agents|skills|references)\//.test(inside)) {
        const body = blank(text, /^(?:name: .*|#+ .*)$/gm);
        for (const m of body.matchAll(bare)) {
          report(text, m.index, `"${m[1] ?? m[2] ?? m[3]}" needs a plugin prefix`);
        }
      }
    }
  }
  return errors;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = resolve(process.argv[2] ?? ".");
  if (!existsSync(join(root, "plugins")) || !statSync(join(root, "plugins")).isDirectory()) {
    console.error(`✘ no plugins folder in ${root}`);
    process.exit(1);
  }
  const errors = check(root);
  if (errors.length) {
    console.error(errors.map((e) => `✘ ${e}`).join("\n"));
    process.exit(1);
  }
  console.log("✔ Reference checks passed");
}
