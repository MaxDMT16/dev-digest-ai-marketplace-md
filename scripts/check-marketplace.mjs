#!/usr/bin/env node
// Checks that `claude plugin validate` does not make. An empty catalog is valid.
// Usage: node scripts/check-marketplace.mjs [base-ref]
// With base-ref, also requires a version change in every plugin changed since that ref.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";

const errors = [];
const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));
const git = (...args) => execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });

const catalog = readJson(".claude-plugin/marketplace.json");
const folders = readdirSync("plugins", { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
const manifests = new Map();

for (const name of folders) {
  const path = `plugins/${name}/.claude-plugin/plugin.json`;
  if (!existsSync(path)) {
    errors.push(`${name}: missing ${path}`);
    continue;
  }
  const manifest = readJson(path);
  manifests.set(name, manifest);
  if (manifest.name !== name) errors.push(`${name}: plugin.json has a different name, "${manifest.name}"`);
  if (!manifest.version) errors.push(`${name}: plugin.json has no version`);
  if (!existsSync(`plugins/${name}/README.md`)) errors.push(`${name}: missing README.md`);
  if (!catalog.plugins.some((p) => p.source === `./plugins/${name}`)) {
    errors.push(`${name}: no entry with source "./plugins/${name}" in marketplace.json`);
  }
}

const seen = new Set();
for (const { name, source, version } of catalog.plugins) {
  if (seen.has(name)) errors.push(`${name}: listed twice in marketplace.json`);
  seen.add(name);
  if (version) errors.push(`${name}: set version in plugin.json, not in marketplace.json`);
  if (typeof source === "string" && (source !== `./plugins/${name}` || !folders.includes(name))) {
    errors.push(`${name}: source must be an existing folder "./plugins/${name}", got "${source}"`);
  }
}

// Dependencies inside this marketplace, as plain names.
const localDeps = (name) =>
  (manifests.get(name)?.dependencies ?? [])
    .map((d) => {
      const [depName, market] = (typeof d === "string" ? d : d.name).split("@");
      return { depName, market: d.marketplace ?? market ?? catalog.name };
    })
    .filter((d) => d.market === catalog.name)
    .map((d) => d.depName);

for (const name of manifests.keys()) {
  for (const dep of localDeps(name)) {
    if (!seen.has(dep)) errors.push(`${name}: dependency "${dep}" is not in this marketplace`);
  }
}

const done = new Set();
function visit(name, path) {
  if (path.includes(name)) {
    errors.push(`circular dependency: ${[...path.slice(path.indexOf(name)), name].join(" -> ")}`);
    return;
  }
  if (done.has(name)) return;
  for (const dep of localDeps(name)) visit(dep, [...path, name]);
  done.add(name);
}
for (const name of manifests.keys()) visit(name, []);

const base = process.argv[2];
if (base) {
  const mergeBase = git("merge-base", base, "HEAD").trim();
  const changed = git("diff", "--name-only", mergeBase, "HEAD", "--", "plugins").split("\n");
  for (const [name, manifest] of manifests) {
    if (!changed.some((file) => file.startsWith(`plugins/${name}/`))) continue;
    let before;
    try {
      before = JSON.parse(git("show", `${mergeBase}:plugins/${name}/.claude-plugin/plugin.json`));
    } catch {
      continue; // new plugin
    }
    if (before.version === manifest.version) errors.push(`${name}: changed, but version is still ${manifest.version}`);
  }
}

if (errors.length) {
  console.error(errors.map((e) => `✘ ${e}`).join("\n"));
  process.exit(1);
}
console.log(`✔ Marketplace checks passed (${folders.length} plugins)`);
