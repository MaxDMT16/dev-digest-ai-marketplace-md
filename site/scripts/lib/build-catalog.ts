import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Catalog, CatalogItem, Dependency, ItemType } from "../../src/catalog/types.ts";
import { type Document, parseDocument } from "./frontmatter.ts";
import { isShallow, type TimedUpdate, versionHistory } from "./history.ts";
import { componentKeywords, pluginKeywords } from "./keywords.ts";
import { renderMarkdown } from "./markdown.ts";

type Json = Record<string, any>;

export interface BuildResult {
  catalog: Catalog;
  /** Each one starts with a file path. The catalog must not be used when there are any. */
  errors: string[];
}

const CATALOG_FILE = ".claude-plugin/marketplace.json";
const message = (error: unknown) => (error instanceof Error ? error.message.split("\n")[0] : String(error));
const isObject = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** A trimmed one-line string, or "" for anything else. */
const text = (value: unknown) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "");

export function buildCatalog(root: string, repo: string): BuildResult {
  const errors: string[] = [];
  const items: CatalogItem[] = [];
  const updates: TimedUpdate[] = [];
  const blob = `https://github.com/${repo}/blob/main`;

  const read = (file: string): string | null => {
    try {
      return readFileSync(join(root, file), "utf8");
    } catch {
      errors.push(`${file}: file is missing`);
      return null;
    }
  };
  const readJson = (file: string): Json | null => {
    const source = read(file);
    if (source === null) return null;
    try {
      const value: unknown = JSON.parse(source);
      if (isObject(value)) return value;
      errors.push(`${file}: must be a JSON object`);
    } catch (error) {
      errors.push(`${file}: invalid JSON, ${message(error)}`);
    }
    return null;
  };
  const readDocument = (file: string): Document | null => {
    const source = read(file);
    if (source === null) return null;
    try {
      return parseDocument(source);
    } catch (error) {
      errors.push(`${file}: invalid YAML, ${message(error)}`);
      return null;
    }
  };
  const list = (dir: string, kind: "folders" | "markdown"): string[] =>
    existsSync(join(root, dir))
      ? readdirSync(join(root, dir), { withFileTypes: true })
          .filter((e) => (kind === "folders" ? e.isDirectory() : e.isFile() && e.name.endsWith(".md")))
          .map((e) => e.name)
          .sort()
      : [];

  function addPlugin(entry: Json, owner: string) {
    const name = text(entry.name);
    const dir = `plugins/${name}`;
    if (!name || entry.source !== `./${dir}` || !existsSync(join(root, dir))) {
      errors.push(`${CATALOG_FILE}: source of "${name}" must be an existing folder "./${dir}"`);
      return;
    }
    const manifestFile = `${dir}/.claude-plugin/plugin.json`;
    const manifest = readJson(manifestFile);
    if (!manifest) return;
    for (const field of ["skills", "agents", "commands", "hooks"]) {
      if (manifest[field] !== undefined) {
        errors.push(`${manifestFile}: "${field}" is not supported by the site, use the default folder`);
      }
    }
    if (manifest.mcpServers !== undefined && !isObject(manifest.mcpServers)) {
      errors.push(`${manifestFile}: "mcpServers" as a path is not supported by the site, use .mcp.json`);
    }

    const description = text(manifest.description);
    if (!text(manifest.name)) errors.push(`${manifestFile}: name is missing`);
    if (!description) errors.push(`${manifestFile}: description is missing`);

    const history = versionHistory(root, name);
    updates.push(...history);
    const version = text(manifest.version);
    const shared = {
      plugin: name,
      author: text(manifest.author?.name) || owner,
      version,
      updated: history.find((u) => u.version === version)?.date ?? null,
    };
    const keywords = pluginKeywords(entry.keywords, manifest.keywords);
    const components: CatalogItem[] = [];

    const add = (type: ItemType, file: string, fields: { name: string; description: string } & Partial<CatalogItem>) => {
      if (!fields.name) errors.push(`${file}: name is missing`);
      if (!fields.description) errors.push(`${file}: description is missing`);
      components.push({
        id: `${type}/${name}/${fields.name}`,
        type,
        keywords: componentKeywords(keywords, `${fields.name} ${fields.description}`, []),
        sourceUrl: `${blob}/${file}`,
        html: "",
        ...shared,
        ...fields,
      });
    };
    const addDocument = (type: ItemType, file: string, fileName?: string) => {
      const document = readDocument(file);
      if (!document) return;
      const { data, body } = document;
      const own = { name: fileName ?? text(data.name), description: text(data.description) };
      const tags = isObject(data.metadata) ? data.metadata.tags : undefined;
      add(type, file, {
        ...own,
        keywords: componentKeywords(keywords, `${own.name} ${own.description}`, tags),
        html: renderMarkdown(body, file, repo),
      });
    };

    for (const skill of list(`${dir}/skills`, "folders")) addDocument("skill", `${dir}/skills/${skill}/SKILL.md`);
    for (const agent of list(`${dir}/agents`, "markdown")) addDocument("agent", `${dir}/agents/${agent}`);
    for (const command of list(`${dir}/commands`, "markdown")) {
      addDocument("command", `${dir}/commands/${command}`, command.slice(0, -".md".length));
    }

    const hooksFile = `${dir}/hooks/hooks.json`;
    if (existsSync(join(root, hooksFile))) {
      const config = readJson(hooksFile);
      const used = new Map<string, number>();
      for (const [event, groups] of Object.entries(isObject(config?.hooks) ? config.hooks : {})) {
        for (const group of Array.isArray(groups) ? groups : []) {
          const base = text(group?.matcher) ? `${event} (${text(group.matcher)})` : event;
          const count = (used.get(base) ?? 0) + 1;
          used.set(base, count);
          add("hook", hooksFile, {
            name: count === 1 ? base : `${base} ${count}`,
            description: text(config?.description) || description,
          });
        }
      }
    }

    const addServers = (file: string, servers: Json) => {
      for (const [server, config] of Object.entries(servers)) {
        // Only the name and the transport: arguments, URLs, headers and env can hold secrets.
        const transport = text(config?.type) || (config?.command ? "stdio" : "http");
        add("mcp", file, { name: server, description, transport });
      }
    };
    const mcpFile = `${dir}/.mcp.json`;
    if (existsSync(join(root, mcpFile))) {
      const config = readJson(mcpFile);
      if (config) addServers(mcpFile, isObject(config.mcpServers) ? config.mcpServers : config);
    }
    if (isObject(manifest.mcpServers)) addServers(manifestFile, manifest.mcpServers);

    const readmeFile = `${dir}/README.md`;
    const readme = readDocument(readmeFile);
    items.push(
      {
        id: `plugin/${name}`,
        type: "plugin",
        name,
        description,
        keywords,
        sourceUrl: `https://github.com/${repo}/tree/main/${dir}`,
        html: readme ? renderMarkdown(readme.body, readmeFile, repo) : "",
        ...shared,
        dependencies: (Array.isArray(manifest.dependencies) ? manifest.dependencies : []).map(
          (d: unknown): Dependency =>
            isObject(d) ? { name: text(d.name), range: text(d.version) || null } : { name: text(d), range: null },
        ),
        components: components.map((c) => c.id),
      },
      ...components,
    );
  }

  const marketplace = readJson(CATALOG_FILE);
  if (isShallow(root)) {
    errors.push(".git: this is a shallow clone, so update dates would be wrong; fetch the full history");
  }
  for (const entry of Array.isArray(marketplace?.plugins) ? marketplace.plugins : []) {
    addPlugin(entry, text(marketplace?.owner?.name));
  }

  const seen = new Set<string>();
  for (const { id } of items) {
    if (seen.has(id)) errors.push(`${CATALOG_FILE}: two items have the id "${id}"`);
    seen.add(id);
  }

  updates.sort((a, b) => b.time - a.time || a.plugin.localeCompare(b.plugin));
  return {
    catalog: {
      marketplace: text(marketplace?.name),
      repo,
      items,
      updates: updates.map(({ time: _, ...update }) => update),
    },
    errors,
  };
}
