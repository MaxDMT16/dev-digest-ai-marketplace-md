# Catalog Site Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A public catalog site on GitHub Pages where people search the marketplace and copy an install command, built from the repository by GitHub Actions.

**Architecture:** A Node script reads the marketplace files and git history and writes one `catalog.json`. A static React app downloads that file and does all searching, filtering and routing in the browser, with the state in the URL hash. A GitHub Actions workflow tests and builds both, and deploys them from `main`.

**Tech Stack:** Node.js 22.22.2+, TypeScript 7, Vite 8, React 19, MiniSearch, markdown-it, yaml, Vitest 5, Testing Library, GitHub Actions and Pages.

**Spec:** [2026-12-26-catalog-ui-design.md](../specs/2026-12-26-catalog-ui-design.md)

## Global Constraints

- Everything about the site lives in `site/`. The root, `plugins/` and `scripts/` stay without a `package.json`.
- No file in `plugins/` changes, so no plugin needs a version bump.
- Interface text is in English.
- The site makes no requests to other hosts. Fonts are served from the site itself.
- The index never contains `env`, `headers`, arguments or URLs of MCP servers.
- Install command: `claude plugin install <plugin> --marketplace MaxDMT16/dev-digest-ai-marketplace-md`.
- Usable from 360 px wide, by keyboard, with WCAG AA contrast in both themes.
- Dependencies have exact versions; CI installs with `npm ci`.
- TypeScript imports have the `.ts` or `.tsx` extension, because Node runs the builder without a build step.
- `validate.yml` does not change.
- No step pushes, opens a pull request, merges or changes repository settings without the owner's explicit yes.
- Independent slow commands run at the same time, not one after another.

All code below was run in a scratch copy of this repository before it was put here. Copy it as it is. Run commands from the repository root unless the step says otherwise.

## File Map

| File | Responsibility |
| :- | :- |
| `site/src/catalog/types.ts` | The shape of `catalog.json`, shared by the builder and the app |
| `site/scripts/build-index.ts` | Command line: build, report errors, write the file |
| `site/scripts/lib/build-catalog.ts` | Reads plugins and their components, collects errors |
| `site/scripts/lib/frontmatter.ts`, `markdown.ts`, `keywords.ts`, `history.ts` | One job each: YAML, HTML, keyword rules, git |
| `site/src/catalog/filters.ts`, `search.ts`, `routes.ts`, `labels.ts` | App logic without React |
| `site/src/components/`, `site/src/pages/` | Interface parts and the five pages |
| `site/src/App.tsx`, `Loader.tsx`, `main.tsx`, `navigation.ts` | Routing, loading, start |
| `.github/workflows/site.yml` | Test, build, deploy |

---

### Task 1: Project setup and text rules

**Files:**
- Create: `.gitignore`, `site/package.json`, `site/package-lock.json`, `site/tsconfig.json`, `site/vite.config.ts`
- Create: `site/src/catalog/types.ts`, `site/scripts/lib/frontmatter.ts`, `site/scripts/lib/keywords.ts`, `site/scripts/lib/markdown.ts`
- Test: `site/scripts/lib/keywords.test.ts`, `site/scripts/lib/markdown.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces:
  - types `Catalog`, `CatalogItem`, `Dependency`, `Update`, `ItemType` and the ordered list `ITEM_TYPES`
  - `parseDocument(text: string): { data: Record<string, unknown>; body: string }`, throws on invalid YAML
  - `pluginKeywords(...sources: unknown[]): string[]`
  - `componentKeywords(fromPlugin: string[], text: string, tags: unknown): string[]`
  - `renderMarkdown(source: string, file: string, repo: string): string`

- [ ] **Step 1: Create the project files**

`.gitignore`:

```text
node_modules/
/site/dist/
/site/src/generated/
```

`site/package.json`:

```json
{
  "name": "catalog-site",
  "private": true,
  "type": "module",
  "engines": {
    "node": ">=22.22.2"
  },
  "scripts": {
    "index": "node scripts/build-index.ts",
    "dev": "npm run index && vite",
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "build": "vite build",
    "preview": "vite preview"
  },
  "dependencies": {
    "@fontsource/ibm-plex-mono": "6.0.0",
    "@fontsource/ibm-plex-sans": "6.0.0",
    "minisearch": "7.3.0",
    "react": "19.3.1",
    "react-dom": "19.3.1"
  },
  "devDependencies": {
    "@testing-library/jest-dom": "8.0.0",
    "@testing-library/react": "16.3.3",
    "@testing-library/user-event": "14.6.15",
    "@types/node": "26.6.12",
    "@types/react": "19.3.4",
    "@types/react-dom": "19.3.0",
    "@vitejs/plugin-react": "6.4.0",
    "jsdom": "31.3.0",
    "markdown-it": "15.2.1",
    "typescript": "7.1.2",
    "vite": "8.4.6",
    "vitest": "5.1.2",
    "yaml": "2.9.1"
  }
}
```

`site/tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2024",
    "lib": ["ES2024", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "types": ["node", "vite/client"],
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noEmit": true,
    "isolatedModules": true,
    "verbatimModuleSyntax": true,
    "erasableSyntaxOnly": true,
    "allowImportingTsExtensions": true,
    "resolveJsonModule": true,
    "skipLibCheck": true
  },
  "include": ["src", "scripts", "vite.config.ts"]
}
```

`base: "./"` makes the built site work under the Pages sub-path. The two test projects keep the builder tests in plain Node and the component tests in jsdom.

`site/vite.config.ts`:

```ts
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // Relative, so the site works under any GitHub Pages path.
  base: "./",
  plugins: [react()],
  test: {
    projects: [
      {
        extends: true,
        test: { name: "node", environment: "node", include: ["scripts/**/*.test.ts", "src/**/*.test.ts"] },
      },
      {
        extends: true,
        test: {
          name: "dom",
          environment: "jsdom",
          include: ["src/**/*.test.tsx"],
          setupFiles: ["./src/test-setup.ts"],
        },
      },
    ],
  },
});
```

`site/src/catalog/types.ts`:

```ts
export const ITEM_TYPES = ["plugin", "skill", "agent", "command", "hook", "mcp"] as const;
export type ItemType = (typeof ITEM_TYPES)[number];

export interface Dependency {
  name: string;
  /** SemVer range, or null when any version works. */
  range: string | null;
}

export interface CatalogItem {
  /** `plugin/<plugin>` for a plugin, `<type>/<plugin>/<name>` for a component. */
  id: string;
  type: ItemType;
  name: string;
  plugin: string;
  description: string;
  author: string;
  keywords: string[];
  version: string;
  /** Commit date of the current version, YYYY-MM-DD. Null while the version is not committed. */
  updated: string | null;
  sourceUrl: string;
  /** Rendered README or component body. Empty for hooks and MCP servers. */
  html: string;
  /** Plugins only. */
  dependencies?: Dependency[];
  /** Plugins only: ids of the plugin's components. */
  components?: string[];
  /** MCP servers only. */
  transport?: string;
}

export interface Update {
  plugin: string;
  version: string;
  date: string;
  summary: string;
}

export interface Catalog {
  marketplace: string;
  /** GitHub slug, `owner/repo`. */
  repo: string;
  items: CatalogItem[];
  updates: Update[];
}
```

- [ ] **Step 2: Install the packages**

Run: `cd site && npm install`
Expected: `found 0 vulnerabilities` and a new `package-lock.json`.

- [ ] **Step 3: Write the failing tests**

`site/scripts/lib/keywords.test.ts`:

```ts
import { expect, test } from "vitest";
import { componentKeywords, pluginKeywords } from "./keywords.ts";

test("plugin keywords are a union in lower case without repeats", () => {
  expect(pluginKeywords(["React", "zod"], ["zod", "testing"])).toEqual(["react", "zod", "testing"]);
  expect(pluginKeywords(undefined, undefined)).toEqual([]);
});

test("a component gets only the plugin keywords it mentions", () => {
  expect(componentKeywords(["react", "postgresql"], "Rules for React components.", undefined)).toEqual(["react"]);
});

test("case, dots and hyphens do not matter", () => {
  const text = "Next.js best practices for PostgreSQL-specific schemas";
  expect(componentKeywords(["nextjs", "best-practices", "postgresql"], text, undefined)).toEqual([
    "nextjs",
    "best-practices",
    "postgresql",
  ]);
});

test("a keyword must match whole words", () => {
  expect(componentKeywords(["react"], "A reactive stream", undefined)).toEqual([]);
});

test("tags can be a comma-separated string or a list", () => {
  expect(componentKeywords([], "", "Fastify, api")).toEqual(["fastify", "api"]);
  expect(componentKeywords(["api"], "An API", ["api", "http"])).toEqual(["api", "http"]);
});
```

`site/scripts/lib/markdown.test.ts`:

```ts
import { expect, test } from "vitest";
import { renderMarkdown } from "./markdown.ts";

const render = (source: string) => renderMarkdown(source, "plugins/demo/README.md", "owner/repo");

test("escapes raw HTML", () => {
  const html = render('<script>alert(1)</script>\n\n<img src=x onerror="alert(1)">');
  expect(html).not.toContain("<script");
  expect(html).not.toContain("<img");
  expect(html).toContain("&lt;script&gt;");
});

test("does not link unsafe schemes", () => {
  expect(render("[x](javascript:alert(1))")).not.toContain("<a");
});

test("points relative links to the file on GitHub", () => {
  expect(render("[x](skills/a/SKILL.md)")).toContain(
    'href="https://github.com/owner/repo/blob/main/plugins/demo/skills/a/SKILL.md"',
  );
  expect(render("[x](../../docs/SECURITY.md#secrets)")).toContain(
    'href="https://github.com/owner/repo/blob/main/docs/SECURITY.md#secrets"',
  );
});

test("a link cannot leave the repository", () => {
  expect(render("[x](../../../../../evil)")).toContain('href="https://github.com/owner/repo/blob/main/evil"');
});

test("points anchors to GitHub, because the hash is used for routes", () => {
  expect(render("[x](#usage)")).toContain(
    'href="https://github.com/owner/repo/blob/main/plugins/demo/README.md#usage"',
  );
});

test("leaves external links alone and opens links in a new tab", () => {
  const html = render("[x](https://example.com/a)");
  expect(html).toContain('href="https://example.com/a"');
  expect(html).toContain('target="_blank" rel="noopener noreferrer"');
});

test("points relative images to the raw file", () => {
  expect(render("![x](img/a.png)")).toContain(
    'src="https://raw.githubusercontent.com/owner/repo/main/plugins/demo/img/a.png"',
  );
});
```

- [ ] **Step 4: Run the tests to see them fail**

Run: `cd site && npx vitest run --project node`
Expected: FAIL, `keywords.ts` and `markdown.ts` cannot be found.

- [ ] **Step 5: Write the implementation**

`site/scripts/lib/frontmatter.ts`:

```ts
import { parse } from "yaml";

export interface Document {
  data: Record<string, unknown>;
  body: string;
}

const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;

/** Splits a markdown file into its YAML frontmatter and body. Throws when the YAML is invalid. */
export function parseDocument(text: string): Document {
  const match = FRONTMATTER.exec(text);
  if (!match) return { data: {}, body: text };
  const data: unknown = parse(match[1]);
  if (data !== null && (typeof data !== "object" || Array.isArray(data))) {
    throw new Error("frontmatter must be a list of fields");
  }
  return { data: (data ?? {}) as Record<string, unknown>, body: text.slice(match[0].length) };
}
```

`site/scripts/lib/keywords.ts`:

```ts
/** Lowercases, drops dots and turns everything else that is not a letter or a digit into one space. */
function words(text: string): string {
  const plain = text.toLowerCase().replace(/\./g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  return ` ${plain} `;
}

function toList(value: unknown): string[] {
  const list = typeof value === "string" ? value.split(",") : Array.isArray(value) ? value : [];
  return list.filter((k) => typeof k === "string").map((k) => k.trim().toLowerCase()).filter(Boolean);
}

/** Union of the keywords in the catalog entry and in plugin.json. */
export function pluginKeywords(...sources: unknown[]): string[] {
  return [...new Set(sources.flatMap(toList))];
}

/** Plugin keywords that the component itself mentions, plus the tags from its frontmatter. */
export function componentKeywords(fromPlugin: string[], text: string, tags: unknown): string[] {
  const haystack = words(text);
  const mentioned = fromPlugin.filter((k) => haystack.includes(words(k)));
  return [...new Set([...mentioned, ...toList(tags)])];
}
```

`site/scripts/lib/markdown.ts`:

```ts
import { posix } from "node:path";
import MarkdownIt from "markdown-it";

const EXTERNAL = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i;

/** Path of a relative link inside the repository. It cannot leave the repository root. */
function resolvePath(href: string, file: string): string {
  const base = href.startsWith("/") ? "/" : `/${posix.dirname(file)}`;
  return posix.join(base, href);
}

/**
 * Renders markdown to HTML. Raw HTML is escaped, unsafe schemes are not linked (markdown-it's default), and
 * relative links and images point to GitHub.
 * @param file path of the markdown file from the repository root
 */
export function renderMarkdown(source: string, file: string, repo: string): string {
  const md = new MarkdownIt({ html: false, linkify: false });
  const blob = `https://github.com/${repo}/blob/main`;
  const raw = `https://raw.githubusercontent.com/${repo}/main`;

  md.core.ruler.push("repository-links", (state) => {
    for (const block of state.tokens) {
      for (const token of block.children ?? []) {
        if (token.type === "link_open") {
          const href = String(token.attrGet("href") ?? "");
          // The site uses the hash for routes, so an anchor has to open the file on GitHub.
          if (href.startsWith("#")) token.attrSet("href", `${blob}/${file}${href}`);
          else if (!EXTERNAL.test(href)) token.attrSet("href", blob + resolvePath(href, file));
          token.attrSet("target", "_blank");
          token.attrSet("rel", "noopener noreferrer");
        }
        if (token.type === "image") {
          const src = String(token.attrGet("src") ?? "");
          if (!EXTERNAL.test(src)) token.attrSet("src", raw + resolvePath(src, file));
        }
      }
    }
  });

  return md.render(source);
}
```

`parseDocument` is tested through `buildCatalog` in Task 3.

- [ ] **Step 6: Run the tests and the type check**

Run: `cd site && npx vitest run --project node && npm run typecheck`
Expected: 12 tests pass, no type errors.

- [ ] **Step 7: Commit**

```bash
git add .gitignore site
git commit -m "Set up the catalog site with keyword and markdown rules"
```

---

### Task 2: Version history from git

**Files:**
- Create: `site/scripts/lib/history.ts`, `site/scripts/lib/test-marketplace.ts` (test helper)
- Test: `site/scripts/lib/history.test.ts`

**Interfaces:**
- Consumes: type `Update` from Task 1.
- Produces:
  - `isShallow(root: string): boolean`
  - `repoSlug(root: string, env?: NodeJS.ProcessEnv): string`, throws when origin is not on GitHub
  - `type TimedUpdate = Update & { time: number }`
  - `versionHistory(root: string, plugin: string): TimedUpdate[]`, oldest first
  - test helpers `demoFiles(changes?)` and `tempRepo()` with `root`, `git`, `write`, `commit`

- [ ] **Step 1: Write the test helper and the failing tests**

`site/scripts/lib/test-marketplace.ts`:

```ts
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
```

`site/scripts/lib/history.test.ts`:

```ts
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
```

- [ ] **Step 2: Run the tests to see them fail**

Run: `cd site && npx vitest run --project node scripts/lib/history.test.ts`
Expected: FAIL, `history.ts` cannot be found.

- [ ] **Step 3: Write the implementation**

`site/scripts/lib/history.ts`:

```ts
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
```

- [ ] **Step 4: Run the tests and the type check**

Run: `cd site && npx vitest run --project node && npm run typecheck`
Expected: 16 tests pass, no type errors.

- [ ] **Step 5: Commit**

```bash
git add site
git commit -m "Read plugin versions and dates from git history"
```

---

### Task 3: Index builder

**Files:**
- Create: `site/scripts/lib/build-catalog.ts`, `site/scripts/build-index.ts`
- Modify: `.claude-plugin/marketplace.json` (keywords for the four plugins)
- Test: `site/scripts/lib/build-catalog.test.ts`

**Interfaces:**
- Consumes: everything from Tasks 1 and 2.
- Produces:
  - `buildCatalog(root: string, repo: string): { catalog: Catalog; errors: string[] }`
  - `npm run index`, which writes `site/src/generated/catalog.json` or exits with code 1

- [ ] **Step 1: Write the failing tests**

`site/scripts/lib/build-catalog.test.ts`:

```ts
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
```

- [ ] **Step 2: Run the tests to see them fail**

Run: `cd site && npx vitest run --project node scripts/lib/build-catalog.test.ts`
Expected: FAIL, `build-catalog.ts` cannot be found.

- [ ] **Step 3: Write the implementation**

`site/scripts/lib/build-catalog.ts`:

```ts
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
```

`site/scripts/build-index.ts`:

```ts
// Builds the search index of the site from the marketplace files.
// Usage: node scripts/build-index.ts [marketplace-root] [output-file]
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { buildCatalog } from "./lib/build-catalog.ts";
import { repoSlug } from "./lib/history.ts";

const root = resolve(process.argv[2] ?? resolve(import.meta.dirname, "../.."));
const output = resolve(process.argv[3] ?? resolve(import.meta.dirname, "../src/generated/catalog.json"));

const { catalog, errors } = buildCatalog(root, repoSlug(root));
if (errors.length) {
  console.error(errors.map((e) => `✘ ${e}`).join("\n"));
  process.exit(1);
}
mkdirSync(dirname(output), { recursive: true });
writeFileSync(output, JSON.stringify(catalog));

const counts = Object.entries(Object.groupBy(catalog.items, (i) => i.type)).map(([t, list]) => `${list?.length} ${t}`);
console.log(`✔ Index built: ${counts.join(", ") || "no items"}, ${catalog.updates.length} updates`);
```

- [ ] **Step 4: Run the tests and the type check**

Run: `cd site && npx vitest run --project node && npm run typecheck`
Expected: 34 tests pass, no type errors.

- [ ] **Step 5: Add the keywords**

`.claude-plugin/marketplace.json`:

```diff
diff --git a/.claude-plugin/marketplace.json b/.claude-plugin/marketplace.json
index 85b1b28..9858707 100644
--- a/.claude-plugin/marketplace.json
+++ b/.claude-plugin/marketplace.json
@@ -8,22 +8,26 @@
     {
       "name": "engineering-paved-path",
       "source": "./plugins/engineering-paved-path",
-      "category": "development"
+      "category": "development",
+      "keywords": ["typescript", "react", "nextjs", "fastify", "postgresql", "architecture", "testing", "security", "best-practices"]
     },
     {
       "name": "research-tools",
       "source": "./plugins/research-tools",
-      "category": "development"
+      "category": "development",
+      "keywords": ["research", "web-search", "documentation", "read-only"]
     },
     {
       "name": "architecture-review",
       "source": "./plugins/architecture-review",
-      "category": "development"
+      "category": "development",
+      "keywords": ["architecture", "code-review", "read-only"]
     },
     {
       "name": "sdd-engineering",
       "source": "./plugins/sdd-engineering",
-      "category": "development"
+      "category": "development",
+      "keywords": ["spec-driven-development", "planning", "workflow", "verification", "retro"]
     }
   ]
 }
```

- [ ] **Step 6: Build the real index and validate the catalog**

Run: `(cd site && npm run index) & claude plugin validate --strict . & node scripts/check-marketplace.mjs & wait`
Expected: `✔ Index built: 4 plugin, 17 skill, 7 agent, 1 hook, 4 updates`, `✔ Validation passed`, `✔ Marketplace checks passed (4 plugins)`.

The numbers are correct for the repository on 2026-12-26. If plugins were added since, compare with the folders instead.

- [ ] **Step 7: Commit**

```bash
git add site .claude-plugin/marketplace.json
git commit -m "Build the search index from the marketplace files"
```

---

### Task 4: Search, filters and URLs

**Files:**
- Create: `site/src/catalog/filters.ts`, `routes.ts`, `search.ts`, `labels.ts`, `test-items.ts` (test data)
- Test: `site/src/catalog/filters.test.ts`, `routes.test.ts`, `search.test.ts`, `labels.test.ts`

**Interfaces:**
- Consumes: types from Task 1.
- Produces:
  - `Filters`, `Sort`, `SORTS`, `NO_FILTERS`, `type Search = (query: string) => CatalogItem[]`
  - `applyFilters(items, filters, search): CatalogItem[]`
  - `typeFacets(items)`, `keywordFacets(items)`, `authorFacets(items)`: lists of `{ value, count }`
  - `Route`, `parseHash(hash): Route`, `catalogHash(filters?: Partial<Filters>): string`, `itemHash(id): string`, `HOME`, `UPDATES`
  - `createSearch(items): Search`
  - `TYPE_LABEL`, `TYPE_LABEL_PLURAL`, `countLabel(type, count)`, `installCommand(item, repo)`
  - test data `ITEMS`, `CATALOG`, `makeItem(fields)`

- [ ] **Step 1: Write the test data and the failing tests**

`site/src/catalog/test-items.ts`:

```ts
import type { Catalog, CatalogItem } from "./types.ts";

export function makeItem(fields: Partial<CatalogItem> & Pick<CatalogItem, "type" | "name">): CatalogItem {
  const plugin = fields.plugin ?? (fields.type === "plugin" ? fields.name : "web");
  return {
    id: fields.type === "plugin" ? `plugin/${plugin}` : `${fields.type}/${plugin}/${fields.name}`,
    plugin,
    description: `Description of ${fields.name}.`,
    author: "Web Team",
    keywords: [],
    version: "1.0.0",
    updated: "2026-01-01",
    sourceUrl: `https://github.com/owner/repo/blob/main/${fields.name}`,
    html: "",
    ...fields,
  };
}

export const ITEMS: CatalogItem[] = [
  makeItem({ type: "skill", name: "react-rules", description: "Refactoring React components.", keywords: ["react", "refactoring"] }),
  makeItem({ type: "skill", name: "table-design", description: "PostgreSQL schemas.", keywords: ["postgresql"], html: "<p>Use a <code>btree</code> index.</p>" }),
  makeItem({ type: "agent", name: "reviewer", plugin: "review", author: "Core Team", updated: "2026-02-01" }),
  makeItem({
    type: "plugin",
    name: "web",
    keywords: ["react", "postgresql"],
    html: "<h1>Web</h1>",
    dependencies: [{ name: "review", range: "^1.0.0" }],
    components: ["skill/web/react-rules", "skill/web/table-design"],
  }),
  makeItem({ type: "plugin", name: "review", author: "Core Team", updated: "2026-02-01", dependencies: [], components: ["agent/review/reviewer"] }),
];

export const CATALOG: Catalog = {
  marketplace: "test-market",
  repo: "owner/repo",
  items: ITEMS,
  updates: [
    { plugin: "review", version: "1.0.0", date: "2026-02-01", summary: "Add review" },
    { plugin: "web", version: "1.0.0", date: "2026-01-01", summary: "Add web" },
  ],
};
```

`site/src/catalog/filters.test.ts`:

```ts
import { expect, test } from "vitest";
import { applyFilters, authorFacets, type Filters, keywordFacets, NO_FILTERS, typeFacets } from "./filters.ts";
import { ITEMS } from "./test-items.ts";

const names = (filters: Partial<Filters>, search = () => ITEMS) =>
  applyFilters(ITEMS, { ...NO_FILTERS, ...filters }, search).map((i) => i.name);

test("without filters, plugins come first, then other types, each by name", () => {
  expect(names({})).toEqual(["review", "web", "react-rules", "table-design", "reviewer"]);
});

test("filters by type and author together", () => {
  expect(names({ type: "plugin" })).toEqual(["review", "web"]);
  expect(names({ type: "plugin", author: "Web Team" })).toEqual(["web"]);
});

test("an item must have all chosen keywords", () => {
  expect(names({ keywords: ["react"] })).toEqual(["web", "react-rules"]);
  expect(names({ keywords: ["react", "postgresql"] })).toEqual(["web"]);
});

test("keeps the search order for relevance and filters the results", () => {
  const search = () => [ITEMS[2], ITEMS[0], ITEMS[3]];
  expect(names({ q: "x" }, search)).toEqual(["reviewer", "react-rules", "web"]);
  expect(names({ q: "x", type: "skill" }, search)).toEqual(["react-rules"]);
});

test("a blank query is not a search", () => {
  expect(names({ q: "  " }, () => [])).toHaveLength(ITEMS.length);
});

test("sorts by name and by date", () => {
  expect(names({ sort: "name" })).toEqual(["react-rules", "review", "reviewer", "table-design", "web"]);
  expect(names({ sort: "updated" })).toEqual(["review", "reviewer", "react-rules", "table-design", "web"]);
});

test("does not change the order of the source list", () => {
  const before = ITEMS.map((i) => i.id);
  names({ sort: "name" });
  expect(ITEMS.map((i) => i.id)).toEqual(before);
});

test("counts facets and leaves out empty types", () => {
  expect(typeFacets(ITEMS)).toEqual([
    { value: "plugin", count: 2 },
    { value: "skill", count: 2 },
    { value: "agent", count: 1 },
  ]);
  expect(keywordFacets(ITEMS).map((f) => f.value)).toEqual(["postgresql", "react", "refactoring"]);
  expect(authorFacets(ITEMS)).toEqual([
    { value: "Web Team", count: 3 },
    { value: "Core Team", count: 2 },
  ]);
});
```

`site/src/catalog/routes.test.ts`:

```ts
import { expect, test } from "vitest";
import { type Filters, NO_FILTERS } from "./filters.ts";
import { catalogHash, itemHash, parseHash } from "./routes.ts";

test.each([
  ["", "home"],
  ["#/", "home"],
  ["#/updates", "updates"],
  ["#/catalog", "catalog"],
  ["#/nope", "not-found"],
  ["#/item/%E0%A4%A", "not-found"],
])("%s is the %s page", (hash, page) => {
  expect(parseHash(hash).page).toBe(page);
});

test("filters survive a round trip", () => {
  const filters: Filters = { q: "a & b? #1", type: "skill", keywords: ["react", "c++"], author: "Web Team", sort: "name" };
  expect(parseHash(catalogHash(filters))).toEqual({ page: "catalog", filters });
});

test("default filters are not written to the URL", () => {
  expect(catalogHash()).toBe("#/catalog");
  expect(catalogHash(NO_FILTERS)).toBe("#/catalog");
});

test("drops unknown types and sorts", () => {
  expect(parseHash("#/catalog?type=x&sort=y")).toEqual({ page: "catalog", filters: NO_FILTERS });
});

test("item ids with special characters survive a round trip", () => {
  const id = "hook/demo/PreToolUse (Write|Edit) 100%?";
  expect(parseHash(itemHash(id))).toEqual({ page: "item", id });
});
```

`site/src/catalog/search.test.ts`:

```ts
import { expect, test } from "vitest";
import { createSearch } from "./search.ts";
import { ITEMS, makeItem } from "./test-items.ts";

const search = createSearch(ITEMS);
const names = (query: string) => search(query).map((i) => i.name);

test("finds an item from a plain sentence, best match first", () => {
  expect(names("a skill for refactoring React")[0]).toBe("react-rules");
});

test("finds the start of a word and a word with a typo", () => {
  expect(names("refac")).toContain("react-rules");
  expect(names("postgrseql")).toContain("table-design");
});

test("searches the body text but not its HTML tags", () => {
  expect(names("btree")).toEqual(["table-design"]);
  expect(names("code")).toEqual([]);
});

test("ignores common words", () => {
  expect(names("for the")).toEqual([]);
});

test("a match in the name ranks above a match in the body", () => {
  const items = [
    makeItem({ type: "skill", name: "other", html: "<p>zod</p>" }),
    makeItem({ type: "skill", name: "zod" }),
  ];
  expect(createSearch(items)("zod").map((i) => i.name)).toEqual(["zod", "other"]);
});
```

`site/src/catalog/labels.test.ts`:

```ts
import { expect, test } from "vitest";
import { countLabel, installCommand } from "./labels.ts";
import { ITEMS } from "./test-items.ts";

test("a component installs its plugin", () => {
  expect(installCommand(ITEMS[0], "owner/repo")).toBe("claude plugin install web --marketplace owner/repo");
});

test("counter labels follow the number", () => {
  expect(countLabel("hook", 1)).toBe("hook");
  expect(countLabel("skill", 17)).toBe("skills");
  expect(countLabel("mcp", 1)).toBe("MCP server");
  expect(countLabel("mcp", 2)).toBe("MCP servers");
});
```

- [ ] **Step 2: Run the tests to see them fail**

Run: `cd site && npx vitest run --project node src/catalog`
Expected: FAIL, the four modules cannot be found.

- [ ] **Step 3: Write the implementation**

`site/src/catalog/filters.ts`:

```ts
import { type CatalogItem, ITEM_TYPES, type ItemType } from "./types.ts";

export const SORTS = ["relevance", "name", "updated"] as const;
export type Sort = (typeof SORTS)[number];

export interface Filters {
  q: string;
  type: ItemType | null;
  /** An item must have all of them. */
  keywords: string[];
  author: string | null;
  sort: Sort;
}

export const NO_FILTERS: Filters = { q: "", type: null, keywords: [], author: null, sort: "relevance" };

export type Search = (query: string) => CatalogItem[];

const byName = (a: CatalogItem, b: CatalogItem) => a.name.localeCompare(b.name);
const byType = (a: CatalogItem, b: CatalogItem) => ITEM_TYPES.indexOf(a.type) - ITEM_TYPES.indexOf(b.type);

/** Items that match the filters, in display order. `search` returns the best match first. */
export function applyFilters(items: CatalogItem[], filters: Filters, search: Search): CatalogItem[] {
  const query = filters.q.trim();
  const found = (query ? search(query) : items).filter(
    (item) =>
      (!filters.type || item.type === filters.type) &&
      (!filters.author || item.author === filters.author) &&
      filters.keywords.every((k) => item.keywords.includes(k)),
  );
  if (filters.sort === "name") return found.sort(byName);
  if (filters.sort === "updated") {
    return found.sort((a, b) => (b.updated ?? "").localeCompare(a.updated ?? "") || byName(a, b));
  }
  return query ? found : found.sort((a, b) => byType(a, b) || byName(a, b));
}

export interface Facet<T extends string = string> {
  value: T;
  count: number;
}

function count<T extends string>(values: T[]): Facet<T>[] {
  const counts = new Map<T, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts].map(([value, count]) => ({ value, count }));
}

/** Types that have items, in the fixed order. */
export function typeFacets(items: CatalogItem[]): Facet<ItemType>[] {
  return count(items.map((i) => i.type)).sort((a, b) => ITEM_TYPES.indexOf(a.value) - ITEM_TYPES.indexOf(b.value));
}

/** The most used keywords first. */
export function keywordFacets(items: CatalogItem[]): Facet[] {
  return count(items.flatMap((i) => i.keywords)).sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
}

/** The authors with the most items first. */
export function authorFacets(items: CatalogItem[]): Facet[] {
  return count(items.map((i) => i.author).filter(Boolean)).sort(
    (a, b) => b.count - a.count || a.value.localeCompare(b.value),
  );
}
```

`site/src/catalog/routes.ts`:

```ts
import { type Filters, NO_FILTERS, type Sort, SORTS } from "./filters.ts";
import { ITEM_TYPES, type ItemType } from "./types.ts";

export type Route =
  | { page: "home" }
  | { page: "catalog"; filters: Filters }
  | { page: "item"; id: string }
  | { page: "updates" }
  | { page: "not-found" };

export const HOME = "#/";
export const UPDATES = "#/updates";

export function catalogHash(filters: Partial<Filters> = {}): string {
  const { q, type, keywords, author, sort } = { ...NO_FILTERS, ...filters };
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (type) params.set("type", type);
  for (const keyword of keywords) params.append("keyword", keyword);
  if (author) params.set("author", author);
  if (sort !== NO_FILTERS.sort) params.set("sort", sort);
  const query = params.toString();
  return query ? `#/catalog?${query}` : "#/catalog";
}

export function itemHash(id: string): string {
  return `#/item/${id.split("/").map(encodeURIComponent).join("/")}`;
}

function oneOf<T extends string>(values: readonly T[], value: string | null): T | null {
  return values.find((v) => v === value) ?? null;
}

/** Reads a location hash. Unknown filter values are dropped, unknown pages are "not-found". */
export function parseHash(hash: string): Route {
  const [path, query = ""] = hash.replace(/^#/, "").split(/\?(.*)/s);
  if (path === "" || path === "/") return { page: "home" };
  if (path === "/updates") return { page: "updates" };
  if (path === "/catalog") {
    const params = new URLSearchParams(query);
    return {
      page: "catalog",
      filters: {
        q: params.get("q") ?? "",
        type: oneOf<ItemType>(ITEM_TYPES, params.get("type")),
        keywords: [...new Set(params.getAll("keyword"))],
        author: params.get("author"),
        sort: oneOf<Sort>(SORTS, params.get("sort")) ?? NO_FILTERS.sort,
      },
    };
  }
  if (path.startsWith("/item/")) {
    try {
      return { page: "item", id: decodeURIComponent(path.slice("/item/".length)) };
    } catch {
      return { page: "not-found" };
    }
  }
  return { page: "not-found" };
}
```

`site/src/catalog/search.ts`:

```ts
import MiniSearch from "minisearch";
import type { Search } from "./filters.ts";
import type { CatalogItem } from "./types.ts";

const STOP_WORDS = new Set(
  "a an and are as at be by for from i in is it need of on or that the this to want what when which with".split(" "),
);

const plainText = (html: string) => html.replace(/<[^>]*>/g, " ").replace(/&[a-z#0-9]+;/gi, " ");

/** Indexes the items. The returned function gives the matching items, best first. */
export function createSearch(items: CatalogItem[]): Search {
  const byId = new Map(items.map((item) => [item.id, item]));
  const index = new MiniSearch({
    fields: ["name", "keywords", "description", "type", "body"],
    processTerm: (term) => {
      const word = term.toLowerCase();
      return STOP_WORDS.has(word) ? null : word;
    },
    searchOptions: {
      boost: { name: 6, keywords: 4, description: 3, type: 2, body: 1 },
      prefix: true,
      fuzzy: (term) => (term.length > 3 ? 0.2 : false),
    },
  });
  index.addAll(
    items.map((item) => ({
      id: item.id,
      name: item.name,
      keywords: item.keywords.join(" "),
      description: item.description,
      type: item.type,
      body: plainText(item.html),
    })),
  );
  return (query) => index.search(query).flatMap((result) => byId.get(result.id) ?? []);
}
```

`site/src/catalog/labels.ts`:

```ts
import type { CatalogItem, ItemType } from "./types.ts";

export const TYPE_LABEL: Record<ItemType, string> = {
  plugin: "Plugin",
  skill: "Skill",
  agent: "Agent",
  command: "Command",
  hook: "Hook",
  mcp: "MCP",
};

export const TYPE_LABEL_PLURAL: Record<ItemType, string> = {
  plugin: "Plugins",
  skill: "Skills",
  agent: "Agents",
  command: "Commands",
  hook: "Hooks",
  mcp: "MCP servers",
};

/** Counters read as text next to a number: "1 hook", "17 skills". */
export function countLabel(type: ItemType, count: number): string {
  const label = (count === 1 ? TYPE_LABEL : TYPE_LABEL_PLURAL)[type];
  return type === "mcp" ? (count === 1 ? "MCP server" : label) : label.toLowerCase();
}

/** A component is installed together with its plugin. */
export function installCommand(item: CatalogItem, repo: string): string {
  return `claude plugin install ${item.plugin} --marketplace ${repo}`;
}
```

- [ ] **Step 4: Run the tests and the type check**

Run: `cd site && npx vitest run --project node && npm run typecheck`
Expected: 59 tests pass, no type errors.

- [ ] **Step 5: Commit**

```bash
git add site
git commit -m "Add catalog search, filters and URLs"
```

---

### Task 5: Interface parts

**Files:**
- Create: `site/src/test-setup.ts`, `site/src/navigation.ts`
- Create in `site/src/components/`: `TypeBadge.tsx`, `CopyButton.tsx`, `ThemeButton.tsx`, `SearchField.tsx`, `ItemCard.tsx`, `FilterPanel.tsx`, `UpdateList.tsx`
- Test: `site/src/components/CopyButton.test.tsx`, `ThemeButton.test.tsx`

**Interfaces:**
- Consumes: Task 4.
- Produces:
  - `useHash(): string`, `navigate(hash: string, options?: { replace?: boolean }): void`
  - `<TypeBadge type />`, `<CopyButton text />`, `<ThemeButton />`
  - `<SearchField label placeholder value onChange onSubmit large? />`
  - `<ItemCard item repo />`, `<FilterPanel items filters onChange />`, `<UpdateList updates />`

`SearchField`, `ItemCard`, `FilterPanel` and `UpdateList` have no logic of their own. The tests in Task 6 use them through the pages, the way a person does.

- [ ] **Step 1: Write the test setup and the failing tests**

`site/src/test-setup.ts`:

```ts
import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// jsdom does not implement modal dialogs. The real behaviour is checked in a browser.
HTMLDialogElement.prototype.showModal ??= function () {
  this.open = true;
};
HTMLDialogElement.prototype.close ??= function () {
  this.open = false;
};

afterEach(() => {
  cleanup();
  window.location.hash = "";
});
```

`site/src/components/CopyButton.test.tsx`:

```tsx
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { CopyButton } from "./CopyButton.tsx";

const writeText = vi.fn<(text: string) => Promise<void>>();

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("navigator", { clipboard: { writeText } });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  writeText.mockReset();
});

async function click() {
  render(<CopyButton text="the command" />);
  await act(async () => fireEvent.click(screen.getByRole("button")));
}

test("copies the text and says so for two seconds", async () => {
  writeText.mockResolvedValue();
  await click();
  expect(writeText).toHaveBeenCalledWith("the command");
  expect(screen.getByRole("button")).toHaveTextContent("Copied");
  act(() => vi.advanceTimersByTime(2000));
  expect(screen.getByRole("button")).toHaveTextContent("Copy install");
});

test("says when the browser refuses", async () => {
  writeText.mockRejectedValue(new Error("denied"));
  await click();
  expect(screen.getByRole("button")).toHaveTextContent("Copy failed");
});
```

`site/src/components/ThemeButton.test.tsx`:

```tsx
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test } from "vitest";
import { ThemeButton } from "./ThemeButton.tsx";

afterEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

test("switches the theme and remembers it", async () => {
  document.documentElement.dataset.theme = "dark";
  render(<ThemeButton />);
  await userEvent.click(screen.getByRole("button", { name: "Switch to the light theme" }));
  expect(document.documentElement.dataset.theme).toBe("light");
  expect(localStorage.getItem("theme")).toBe("light");
  expect(screen.getByRole("button", { name: "Switch to the dark theme" })).toBeVisible();
});
```

- [ ] **Step 2: Run the tests to see them fail**

Run: `cd site && npx vitest run --project dom`
Expected: FAIL, `CopyButton.tsx` and `ThemeButton.tsx` cannot be found.

- [ ] **Step 3: Write the implementation**

`site/src/navigation.ts`:

```ts
import { useSyncExternalStore } from "react";

function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

export function useHash(): string {
  return useSyncExternalStore(subscribe, () => window.location.hash);
}

/** Opens a page. `replace` changes the current history entry instead of adding one. */
export function navigate(hash: string, { replace = false } = {}) {
  if (!replace) {
    window.location.hash = hash;
    return;
  }
  window.history.replaceState(null, "", hash);
  window.dispatchEvent(new HashChangeEvent("hashchange")); // replaceState does not fire it
}
```

`site/src/components/TypeBadge.tsx`:

```tsx
import { TYPE_LABEL } from "../catalog/labels.ts";
import type { ItemType } from "../catalog/types.ts";

export function TypeBadge({ type }: { type: ItemType }) {
  return (
    <span className="badge" data-type={type}>
      {TYPE_LABEL[type]}
    </span>
  );
}
```

`site/src/components/CopyButton.tsx`:

```tsx
import { useEffect, useState } from "react";

const LABEL = { idle: "Copy install", copied: "Copied", failed: "Copy failed" };

export function CopyButton({ text }: { text: string }) {
  const [status, setStatus] = useState<keyof typeof LABEL>("idle");

  useEffect(() => {
    if (status === "idle") return;
    const timer = setTimeout(() => setStatus("idle"), 2000);
    return () => clearTimeout(timer);
  }, [status]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
  };

  return (
    <button type="button" className="button copy-button" title={text} onClick={copy}>
      <span aria-live="polite">{LABEL[status]}</span>
    </button>
  );
}
```

`site/src/components/ThemeButton.tsx`:

```tsx
import { useState } from "react";

type Theme = "dark" | "light";

/** The first theme is set by the script in index.html. */
export function ThemeButton() {
  const [theme, setTheme] = useState<Theme>(document.documentElement.dataset.theme === "light" ? "light" : "dark");
  const next: Theme = theme === "dark" ? "light" : "dark";

  const change = () => {
    document.documentElement.dataset.theme = next;
    setTheme(next);
    try {
      localStorage.setItem("theme", next);
    } catch {
      // Storage can be blocked. The theme then lasts until the page is closed.
    }
  };

  return (
    <button type="button" className="icon-button" aria-label={`Switch to the ${next} theme`} onClick={change}>
      <svg viewBox="0 0 16 16" aria-hidden="true">
        {theme === "dark" ? (
          <path d="M13.5 9.8A6 6 0 0 1 6.2 2.5a6 6 0 1 0 7.3 7.3z" />
        ) : (
          <>
            <circle cx="8" cy="8" r="3" />
            <path d="M8 1v2M8 13v2M1 8h2M13 8h2M3 3l1.4 1.4M11.6 11.6 13 13M13 3l-1.4 1.4M4.4 11.6 3 13" />
          </>
        )}
      </svg>
    </button>
  );
}
```

`site/src/components/SearchField.tsx`:

```tsx
interface Props {
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  large?: boolean;
}

export function SearchField({ label, placeholder, value, onChange, onSubmit, large = false }: Props) {
  return (
    <form
      role="search"
      className={large ? "search-field search-field-large" : "search-field"}
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <svg viewBox="0 0 16 16" aria-hidden="true">
        <circle cx="7" cy="7" r="4.5" />
        <path d="M10.5 10.5 14 14" />
      </svg>
      <input
        type="search"
        aria-label={label}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </form>
  );
}
```

`site/src/components/ItemCard.tsx`:

```tsx
import { installCommand } from "../catalog/labels.ts";
import { itemHash } from "../catalog/routes.ts";
import type { CatalogItem } from "../catalog/types.ts";
import { CopyButton } from "./CopyButton.tsx";
import { TypeBadge } from "./TypeBadge.tsx";

export function ItemCard({ item, repo }: { item: CatalogItem; repo: string }) {
  return (
    <article className="card">
      <div className="card-body">
        <div className="card-top">
          <TypeBadge type={item.type} />
          {item.version && <span className="mono faint">v{item.version}</span>}
        </div>
        <h2>{item.name}</h2>
        <p className="card-description">{item.description}</p>
        {item.keywords.length > 0 && (
          <p className="card-keywords mono faint">
            {item.keywords.slice(0, 3).map((keyword) => (
              <span key={keyword}>#{keyword}</span>
            ))}
          </p>
        )}
      </div>
      <div className="card-footer">
        <span className="faint">{item.author}</span>
        <CopyButton text={installCommand(item, repo)} />
        <a className="button button-primary" href={itemHash(item.id)} aria-label={`Open ${item.name}`}>
          Open
        </a>
      </div>
    </article>
  );
}
```

`site/src/components/FilterPanel.tsx`:

```tsx
import { authorFacets, type Filters, keywordFacets, NO_FILTERS, typeFacets } from "../catalog/filters.ts";
import { TYPE_LABEL_PLURAL } from "../catalog/labels.ts";
import type { CatalogItem } from "../catalog/types.ts";

interface Props {
  items: CatalogItem[];
  filters: Filters;
  onChange: (filters: Filters) => void;
}

export function FilterPanel({ items, filters, onChange }: Props) {
  const toggleKeyword = (keyword: string) =>
    filters.keywords.includes(keyword)
      ? filters.keywords.filter((k) => k !== keyword)
      : [...filters.keywords, keyword];
  const keywords = keywordFacets(items).sort((a, b) => a.value.localeCompare(b.value));

  return (
    <div className="filters">
      <div className="filters-top">
        <h2>Filters</h2>
        <button type="button" className="link-button" onClick={() => onChange(NO_FILTERS)}>
          Reset
        </button>
      </div>

      <h3 id="filter-type">Type</h3>
      <ul className="filter-list" aria-labelledby="filter-type">
        {typeFacets(items).map(({ value, count }) => (
          <li key={value}>
            <button
              type="button"
              data-type={value}
              aria-pressed={filters.type === value}
              onClick={() => onChange({ ...filters, type: filters.type === value ? null : value })}
            >
              <span className="dot" aria-hidden="true" />
              {TYPE_LABEL_PLURAL[value]} <span className="count">{count}</span>
            </button>
          </li>
        ))}
      </ul>

      {keywords.length > 0 && (
        <>
          <h3 id="filter-keywords">Keywords</h3>
          <ul className="chips" aria-labelledby="filter-keywords">
            {keywords.map(({ value }) => (
              <li key={value}>
                <button
                  type="button"
                  className="chip"
                  aria-pressed={filters.keywords.includes(value)}
                  onClick={() => onChange({ ...filters, keywords: toggleKeyword(value) })}
                >
                  {value}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      <h3 id="filter-author">Author</h3>
      <ul className="filter-list" aria-labelledby="filter-author">
        {authorFacets(items).map(({ value, count }) => (
          <li key={value}>
            <button
              type="button"
              aria-pressed={filters.author === value}
              onClick={() => onChange({ ...filters, author: filters.author === value ? null : value })}
            >
              {value} <span className="count">{count}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
```

`site/src/components/UpdateList.tsx`:

```tsx
import { itemHash } from "../catalog/routes.ts";
import type { Update } from "../catalog/types.ts";

export function UpdateList({ updates }: { updates: Update[] }) {
  return (
    <ul className="updates">
      {updates.map((update) => (
        <li key={`${update.plugin}@${update.version}`}>
          <a href={itemHash(`plugin/${update.plugin}`)}>
            <span className="badge mono">v{update.version}</span>
            <span className="update-text">
              <strong>{update.plugin}</strong>
              <span>{update.summary}</span>
            </span>
            <time className="mono faint" dateTime={update.date}>
              {update.date}
            </time>
          </a>
        </li>
      ))}
    </ul>
  );
}
```

- [ ] **Step 4: Run all tests and the type check**

Run: `cd site && npm test && npm run typecheck`
Expected: 62 tests pass, no type errors.

- [ ] **Step 5: Commit**

```bash
git add site
git commit -m "Add the interface parts of the catalog site"
```

---

### Task 6: Pages and the working site

**Files:**
- Create in `site/src/pages/`: `HomePage.tsx`, `CatalogPage.tsx`, `ItemPage.tsx`, `UpdatesPage.tsx`, `NotFoundPage.tsx`
- Create: `site/src/components/Header.tsx`, `site/src/components/SearchDialog.tsx`
- Create: `site/src/App.tsx`, `site/src/Loader.tsx`, `site/src/main.tsx`, `site/src/styles.css`, `site/index.html`
- Test: `site/src/App.test.tsx`, `site/src/Loader.test.tsx`

**Interfaces:**
- Consumes: Tasks 4 and 5, and `site/src/generated/catalog.json` from Task 3.
- Produces: `<App catalog />`, `<Loader load />`, and the built site in `site/dist`.

- [ ] **Step 1: Write the failing tests**

`site/src/App.test.tsx`:

```tsx
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { App } from "./App.tsx";
import { CATALOG } from "./catalog/test-items.ts";

beforeEach(() => {
  window.scrollTo = vi.fn();
});
afterEach(() => {
  vi.restoreAllMocks();
});

function open(hash: string) {
  window.location.hash = hash;
  render(<App catalog={CATALOG} />);
  return userEvent.setup();
}
const cards = () => screen.queryAllByRole("article").map((c) => within(c).getByRole("heading").textContent);
const filter = (name: RegExp | string) => within(screen.getByRole("complementary")).getByRole("button", { name });

test("home shows counters, keywords and updates", () => {
  open("#/");
  const stats = within(screen.getByRole("list", { name: "Catalog contents" })).getAllByRole("link");
  expect(stats.map((s) => s.textContent)).toEqual(["2 plugins", "2 skills", "1 agent"]);
  expect(stats[1]).toHaveAttribute("href", "#/catalog?type=skill");
  expect(screen.getByRole("link", { name: "#react" })).toHaveAttribute("href", "#/catalog?keyword=react");
  expect(screen.getByRole("link", { name: /Add review/ })).toHaveAttribute("href", "#/item/plugin/review");
});

test("Enter in the home search opens the catalog with the results", async () => {
  const user = open("#/");
  await user.type(screen.getByRole("searchbox", { name: "Describe what you need" }), "refactoring{Enter}");
  await waitFor(() => expect(cards()).toEqual(["react-rules"]));
  expect(screen.getByRole("searchbox", { name: "Search the catalog" })).toHaveValue("refactoring");
});

test("filters narrow the list, a second click clears a filter and Reset clears all", async () => {
  const user = open("#/catalog");
  expect(cards()).toHaveLength(5);

  await user.click(filter(/^Skills/));
  await waitFor(() => expect(cards()).toEqual(["react-rules", "table-design"]));
  expect(filter(/^Skills/)).toHaveAttribute("aria-pressed", "true");

  await user.click(filter("react"));
  await waitFor(() => expect(cards()).toEqual(["react-rules"]));

  await user.click(filter(/^Skills/));
  await waitFor(() => expect(cards()).toEqual(["web", "react-rules"]));

  await user.click(filter("Reset"));
  await waitFor(() => expect(cards()).toHaveLength(5));
  expect(window.location.hash).toBe("#/catalog");
});

test("the header field filters while typing without new history entries", async () => {
  const user = open("#/catalog?type=skill");
  const before = window.history.length;
  await user.type(screen.getByRole("searchbox", { name: "Search the catalog" }), "btree");
  await waitFor(() => expect(cards()).toEqual(["table-design"]));
  expect(window.location.hash).toBe("#/catalog?q=btree&type=skill");
  expect(window.history.length).toBe(before);
});

test("sorting changes the order", async () => {
  const user = open("#/catalog?type=plugin");
  await user.selectOptions(screen.getByRole("combobox", { name: "Sort by" }), "updated");
  await waitFor(() => expect(window.location.hash).toBe("#/catalog?type=plugin&sort=updated"));
  expect(cards()).toEqual(["review", "web"]);
});

test("an empty result offers a reset", async () => {
  const user = open("#/catalog?type=agent&keyword=react");
  expect(screen.getByText("Nothing matches these filters.")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Reset filters" }));
  await waitFor(() => expect(cards()).toHaveLength(5));
});

test("a plugin page shows its contents, dependencies and body", () => {
  open("#/item/plugin/web");
  expect(screen.getByText("claude plugin install web --marketplace owner/repo")).toBeVisible();
  expect(screen.getByRole("link", { name: "react-rules" })).toHaveAttribute("href", "#/item/skill/web/react-rules");
  expect(screen.getByRole("link", { name: "review ^1.0.0" })).toHaveAttribute("href", "#/item/plugin/review");
  expect(screen.getByRole("heading", { name: "Web" })).toBeVisible();
  expect(document.title).toBe("web · test-market");
});

test("a component page says that the whole plugin is installed", () => {
  open("#/item/skill/web/react-rules");
  expect(screen.getByText("claude plugin install web --marketplace owner/repo")).toBeVisible();
  expect(screen.getByText(/This installs the whole/)).toBeVisible();
});

test.each(["#/nope", "#/item/plugin/nope"])("%s shows Not found", (hash) => {
  open(hash);
  expect(screen.getByRole("heading", { name: "Not found" })).toBeVisible();
});

test("the shortcut opens quick search; arrows and Enter open a result", async () => {
  const user = open("#/");
  await user.keyboard("{Meta>}k{/Meta}");
  await user.type(screen.getByRole("combobox", { name: "Quick search" }), "react");
  const options = screen.getAllByRole("option");
  expect(options.length).toBeGreaterThan(1);
  expect(options[0]).toHaveAttribute("aria-selected", "true");

  await user.keyboard("{ArrowDown}{ArrowUp}{ArrowUp}");
  expect(screen.getAllByRole("option").at(-1)).toHaveAttribute("aria-selected", "true");
  await user.keyboard("{ArrowDown}{Enter}");
  await waitFor(() => expect(window.location.hash).toBe("#/item/skill/web/react-rules"));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("Escape closes quick search", async () => {
  const user = open("#/");
  await user.click(screen.getByRole("button", { name: "Open quick search" }));
  await user.type(screen.getByRole("combobox", { name: "Quick search" }), "zzzzzz");
  expect(screen.getByText("Nothing found")).toBeVisible();
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("the back button returns to the previous filters", async () => {
  const user = open("#/catalog");
  await user.click(filter(/^Agents/));
  await waitFor(() => expect(cards()).toEqual(["reviewer"]));
  act(() => window.history.back());
  await waitFor(() => expect(cards()).toHaveLength(5));
});
```

`site/src/Loader.test.tsx`:

```tsx
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { CATALOG } from "./catalog/test-items.ts";
import { Loader } from "./Loader.tsx";

beforeEach(() => {
  window.scrollTo = vi.fn();
});

test("shows a loading state, then an error, and can try again", async () => {
  const load = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(CATALOG);
  render(<Loader load={load} />);
  expect(screen.getByRole("status")).toHaveTextContent("Loading the catalog…");
  expect(await screen.findByRole("alert")).toHaveTextContent("The catalog could not be loaded.");
  await userEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByRole("heading", { name: /Find the right plugin/ })).toBeVisible();
});
```

- [ ] **Step 2: Run the tests to see them fail**

Run: `cd site && npx vitest run --project dom`
Expected: FAIL, `App.tsx` and `Loader.tsx` cannot be found.

- [ ] **Step 3: Write the header, the search dialog and the pages**

`site/src/components/Header.tsx`:

```tsx
import { useState } from "react";
import { catalogHash, HOME, type Route } from "../catalog/routes.ts";
import type { Catalog } from "../catalog/types.ts";
import { navigate } from "../navigation.ts";
import { SearchField } from "./SearchField.tsx";
import { ThemeButton } from "./ThemeButton.tsx";

const SHORTCUT = /Mac|iPhone|iPad/.test(navigator.userAgent) ? "⌘K" : "Ctrl K";

interface Props {
  catalog: Catalog;
  route: Route;
  onOpenSearch: () => void;
}

export function Header({ catalog, route, onOpenSearch }: Props) {
  const [draft, setDraft] = useState("");
  // On the catalog page the field is the search filter itself; elsewhere it is text that Enter submits.
  const filters = route.page === "catalog" ? route.filters : null;

  const change = (q: string) => {
    if (filters) navigate(catalogHash({ ...filters, q }), { replace: true });
    else setDraft(q);
  };
  const submit = () => {
    if (filters) return;
    navigate(catalogHash({ q: draft.trim() }));
    setDraft("");
  };

  return (
    <header className="header">
      <div className="container header-content">
        <a className="brand" href={HOME}>
          <span className="logo" aria-hidden="true">
            ◆
          </span>
          Catalog
          <span className="brand-name">{catalog.marketplace}</span>
        </a>
        <SearchField
          label="Search the catalog"
          placeholder="Search the catalog…"
          value={filters ? filters.q : draft}
          onChange={change}
          onSubmit={submit}
        />
        <button type="button" className="icon-button shortcut" aria-label="Open quick search" onClick={onOpenSearch}>
          {SHORTCUT}
        </button>
        <ThemeButton />
        <a className="header-link" href={`https://github.com/${catalog.repo}`} target="_blank" rel="noopener noreferrer">
          GitHub ↗
        </a>
      </div>
    </header>
  );
}
```

`site/src/components/SearchDialog.tsx`:

```tsx
import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import type { Search } from "../catalog/filters.ts";
import { itemHash } from "../catalog/routes.ts";
import type { CatalogItem } from "../catalog/types.ts";
import { navigate } from "../navigation.ts";
import { TypeBadge } from "./TypeBadge.tsx";

const LIMIT = 8;

export function SearchDialog({ search, onClose }: { search: Search; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const results = query.trim() ? search(query).slice(0, LIMIT) : [];

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  const open = (item: CatalogItem) => {
    navigate(itemHash(item.id));
    onClose();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
    }
    if (results.length === 0) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((active + step + results.length) % results.length);
    }
    if (event.key === "Enter") {
      event.preventDefault();
      open(results[active]);
    }
  };

  return (
    <dialog
      ref={dialog}
      className="search-dialog"
      aria-label="Quick search"
      onCancel={onClose}
      onClick={(event) => event.target === dialog.current && onClose()}
    >
      <div className="search-dialog-content">
        <input
          autoFocus
          role="combobox"
          aria-label="Quick search"
          aria-expanded={results.length > 0}
          aria-controls="search-results"
          aria-activedescendant={results.length > 0 ? `search-result-${active}` : undefined}
          placeholder="Search plugins, skills and agents…"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
        />
        <ul id="search-results" role="listbox" aria-label="Results">
          {results.map((item, i) => (
            <li
              key={item.id}
              id={`search-result-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseMove={() => setActive(i)}
              onClick={() => open(item)}
            >
              <TypeBadge type={item.type} />
              <span className="result-name">{item.name}</span>
              <span className="result-plugin">{item.type === "plugin" ? "" : item.plugin}</span>
            </li>
          ))}
        </ul>
        {query.trim() !== "" && results.length === 0 && (
          <p className="search-dialog-empty" role="status">
            Nothing found
          </p>
        )}
      </div>
    </dialog>
  );
}
```

`site/src/pages/HomePage.tsx`:

```tsx
import { useState } from "react";
import { keywordFacets, typeFacets } from "../catalog/filters.ts";
import { countLabel } from "../catalog/labels.ts";
import { catalogHash, UPDATES } from "../catalog/routes.ts";
import type { Catalog } from "../catalog/types.ts";
import { SearchField } from "../components/SearchField.tsx";
import { UpdateList } from "../components/UpdateList.tsx";
import { navigate } from "../navigation.ts";

const POPULAR_KEYWORDS = 7;
const LATEST_UPDATES = 4;

export function HomePage({ catalog }: { catalog: Catalog }) {
  const [query, setQuery] = useState("");
  const { items, updates } = catalog;

  return (
    <>
      <section className="hero">
        <p className="eyebrow mono">Plugins · Skills · Agents</p>
        <h1>Find the right plugin and install it with one copy-paste</h1>
        <p className="lead">Search names, descriptions and full documentation of every plugin in this marketplace.</p>
        <SearchField
          large
          label="Describe what you need"
          placeholder='Describe what you need, e.g. "skill for React testing"'
          value={query}
          onChange={setQuery}
          onSubmit={() => navigate(catalogHash({ q: query.trim() }))}
        />
        <ul className="chips" aria-label="Popular keywords">
          {keywordFacets(items)
            .slice(0, POPULAR_KEYWORDS)
            .map(({ value }) => (
              <li key={value}>
                <a className="chip" href={catalogHash({ keywords: [value] })}>
                  #{value}
                </a>
              </li>
            ))}
        </ul>
      </section>

      <ul className="stats" aria-label="Catalog contents">
        {typeFacets(items).map(({ value, count }) => (
          <li key={value}>
            <a href={catalogHash({ type: value })}>
              <strong>{count}</strong> {countLabel(value, count)}
            </a>
          </li>
        ))}
      </ul>

      {updates.length > 0 && (
        <section>
          <div className="section-top">
            <h2>What's new</h2>
            <a href={UPDATES}>All updates →</a>
          </div>
          <UpdateList updates={updates.slice(0, LATEST_UPDATES)} />
        </section>
      )}
    </>
  );
}
```

`site/src/pages/CatalogPage.tsx`:

```tsx
import { useState } from "react";
import { applyFilters, type Filters, NO_FILTERS, type Search, type Sort } from "../catalog/filters.ts";
import { catalogHash } from "../catalog/routes.ts";
import type { Catalog } from "../catalog/types.ts";
import { FilterPanel } from "../components/FilterPanel.tsx";
import { ItemCard } from "../components/ItemCard.tsx";
import { navigate } from "../navigation.ts";

const SORT_LABEL: Record<Sort, string> = { relevance: "Relevance", name: "Name", updated: "Recently updated" };

interface Props {
  catalog: Catalog;
  filters: Filters;
  search: Search;
}

export function CatalogPage({ catalog, filters, search }: Props) {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const found = applyFilters(catalog.items, filters, search);
  const change = (next: Filters) => navigate(catalogHash(next));

  return (
    <div className="catalog">
      <button
        type="button"
        className="button filters-toggle"
        aria-expanded={filtersOpen}
        aria-controls="filters"
        onClick={() => setFiltersOpen(!filtersOpen)}
      >
        {filtersOpen ? "Hide filters" : "Show filters"}
      </button>
      <aside id="filters" data-open={filtersOpen} aria-label="Filters">
        <FilterPanel items={catalog.items} filters={filters} onChange={change} />
      </aside>

      <section>
        <div className="catalog-top">
          <div>
            <h1>Browse the catalog</h1>
            <p className="muted" role="status">
              {found.length} {found.length === 1 ? "item" : "items"}
            </p>
          </div>
          <label className="sort">
            Sort by
            <select
              value={filters.sort}
              onChange={(event) => change({ ...filters, sort: event.target.value as Sort })}
            >
              {Object.entries(SORT_LABEL).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>

        {found.length > 0 ? (
          <div className="cards">
            {found.map((item) => (
              <ItemCard key={item.id} item={item} repo={catalog.repo} />
            ))}
          </div>
        ) : (
          <div className="message">
            <p>Nothing matches these filters.</p>
            <button type="button" className="button button-primary" onClick={() => change(NO_FILTERS)}>
              Reset filters
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
```

`site/src/pages/ItemPage.tsx`:

```tsx
import { TYPE_LABEL_PLURAL, installCommand } from "../catalog/labels.ts";
import { catalogHash, itemHash } from "../catalog/routes.ts";
import { type Catalog, type CatalogItem, ITEM_TYPES } from "../catalog/types.ts";
import { CopyButton } from "../components/CopyButton.tsx";
import { TypeBadge } from "../components/TypeBadge.tsx";

export function ItemPage({ catalog, item }: { catalog: Catalog; item: CatalogItem }) {
  const command = installCommand(item, catalog.repo);
  const isListed = (name: string) => catalog.items.some((i) => i.id === `plugin/${name}`);
  const components = catalog.items.filter((i) => item.components?.includes(i.id));
  const groups = ITEM_TYPES.map((type) => ({ type, members: components.filter((c) => c.type === type) })).filter(
    (g) => g.members.length > 0,
  );

  return (
    <article className="item">
      <nav aria-label="Breadcrumb" className="breadcrumb">
        <a href={catalogHash()}>Catalog</a>
        {item.type !== "plugin" && (
          <>
            {" / "}
            <a href={itemHash(`plugin/${item.plugin}`)}>{item.plugin}</a>
          </>
        )}
      </nav>

      <header>
        <TypeBadge type={item.type} />
        <h1>{item.name}</h1>
        <p className="lead">{item.description}</p>
        <p className="item-meta faint">
          {item.version && <span className="mono">v{item.version}</span>}
          <span>{item.author}</span>
          {item.updated && (
            <span>
              Updated <time dateTime={item.updated}>{item.updated}</time>
            </span>
          )}
          {item.transport && <span>Transport: {item.transport}</span>}
          <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer">
            Source on GitHub ↗
          </a>
        </p>
        {item.keywords.length > 0 && (
          <ul className="chips" aria-label="Keywords">
            {item.keywords.map((keyword) => (
              <li key={keyword}>
                <a className="chip" href={catalogHash({ keywords: [keyword] })}>
                  #{keyword}
                </a>
              </li>
            ))}
          </ul>
        )}
      </header>

      <section className="install" aria-label="Install">
        <code>{command}</code>
        <CopyButton text={command} />
      </section>
      {item.type !== "plugin" && (
        <p className="muted">
          This installs the whole <a href={itemHash(`plugin/${item.plugin}`)}>{item.plugin}</a> plugin.
        </p>
      )}

      {groups.length > 0 && (
        <section>
          <h2>What's inside</h2>
          {groups.map(({ type, members }) => (
            <div key={type}>
              <h3>{TYPE_LABEL_PLURAL[type]}</h3>
              <ul className="chips">
                {members.map((member) => (
                  <li key={member.id}>
                    <a className="chip" data-type={type} href={itemHash(member.id)}>
                      {member.name}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      )}

      {item.dependencies && item.dependencies.length > 0 && (
        <section>
          <h2>Dependencies</h2>
          <p className="muted">Installed automatically.</p>
          <ul className="chips">
            {item.dependencies.map(({ name, range }) => {
              const label = range ? `${name} ${range}` : name;
              return (
                <li key={name}>
                  {isListed(name) ? (
                    <a className="chip" href={itemHash(`plugin/${name}`)}>
                      {label}
                    </a>
                  ) : (
                    <span className="chip">{label}</span>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* Safe: the index builder escapes raw HTML and drops unsafe links, see scripts/lib/markdown.ts. */}
      {item.html && <section className="markdown" dangerouslySetInnerHTML={{ __html: item.html }} />}
    </article>
  );
}
```

`site/src/pages/UpdatesPage.tsx`:

```tsx
import type { Catalog } from "../catalog/types.ts";
import { UpdateList } from "../components/UpdateList.tsx";

export function UpdatesPage({ catalog }: { catalog: Catalog }) {
  return (
    <section className="page">
      <h1>Updates</h1>
      {catalog.updates.length > 0 ? <UpdateList updates={catalog.updates} /> : <p>No updates yet.</p>}
    </section>
  );
}
```

`site/src/pages/NotFoundPage.tsx`:

```tsx
import { catalogHash } from "../catalog/routes.ts";

export function NotFoundPage() {
  return (
    <div className="message">
      <h1>Not found</h1>
      <p>This page does not exist, or the plugin was renamed or removed.</p>
      <a className="button button-primary" href={catalogHash()}>
        Browse the catalog
      </a>
    </div>
  );
}
```

- [ ] **Step 4: Write the app, the loader and the start files**

`site/src/App.tsx`:

```tsx
import { useEffect, useMemo, useState } from "react";
import { HOME, parseHash } from "./catalog/routes.ts";
import { createSearch } from "./catalog/search.ts";
import type { Catalog } from "./catalog/types.ts";
import { Header } from "./components/Header.tsx";
import { SearchDialog } from "./components/SearchDialog.tsx";
import { useHash } from "./navigation.ts";
import { CatalogPage } from "./pages/CatalogPage.tsx";
import { HomePage } from "./pages/HomePage.tsx";
import { ItemPage } from "./pages/ItemPage.tsx";
import { NotFoundPage } from "./pages/NotFoundPage.tsx";
import { UpdatesPage } from "./pages/UpdatesPage.tsx";

const TITLES = { home: "Catalog", catalog: "Browse", updates: "Updates", "not-found": "Not found" };

export function App({ catalog }: { catalog: Catalog }) {
  const route = parseHash(useHash());
  const [searching, setSearching] = useState(false);
  const search = useMemo(() => createSearch(catalog.items), [catalog]);

  const item = route.page === "item" ? catalog.items.find((i) => i.id === route.id) : undefined;
  const title = route.page === "item" ? (item?.name ?? TITLES["not-found"]) : TITLES[route.page];
  const pageKey = route.page === "item" ? route.id : route.page;

  useEffect(() => {
    document.title = `${title} · ${catalog.marketplace}`;
  }, [title, catalog.marketplace]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pageKey]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearching(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <>
      <Header catalog={catalog} route={route} onOpenSearch={() => setSearching(true)} />
      <main className="container">
        {route.page === "home" && <HomePage catalog={catalog} />}
        {route.page === "catalog" && <CatalogPage catalog={catalog} filters={route.filters} search={search} />}
        {route.page === "updates" && <UpdatesPage catalog={catalog} />}
        {item && <ItemPage key={item.id} catalog={catalog} item={item} />}
        {(route.page === "not-found" || (route.page === "item" && !item)) && <NotFoundPage />}
      </main>
      <footer className="footer container">
        <a href={HOME}>{catalog.marketplace}</a>
      </footer>
      {searching && <SearchDialog search={search} onClose={() => setSearching(false)} />}
    </>
  );
}
```

`site/src/Loader.tsx`:

```tsx
import { useEffect, useState } from "react";
import { App } from "./App.tsx";
import type { Catalog } from "./catalog/types.ts";

type State = { status: "loading" } | { status: "failed" } | { status: "ready"; catalog: Catalog };

export function Loader({ load }: { load: () => Promise<Catalog> }) {
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    load().then(
      (catalog) => current && setState({ status: "ready", catalog }),
      () => current && setState({ status: "failed" }),
    );
    return () => {
      current = false;
    };
  }, [load, attempt]);

  if (state.status === "ready") return <App catalog={state.catalog} />;
  if (state.status === "loading") {
    return (
      <p className="message" role="status">
        Loading the catalog…
      </p>
    );
  }
  const retry = () => {
    setState({ status: "loading" });
    setAttempt((n) => n + 1);
  };
  return (
    <div className="message" role="alert">
      <p>The catalog could not be loaded.</p>
      <button type="button" className="button button-primary" onClick={retry}>
        Try again
      </button>
    </div>
  );
}
```

`site/src/main.tsx`:

```tsx
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/600.css";
import "@fontsource/ibm-plex-sans/700.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/600.css";
import "./styles.css";
import type { Catalog } from "./catalog/types.ts";
import { Loader } from "./Loader.tsx";
// The file name gets a content hash, so a cached page never loads the index of another build.
import catalogUrl from "./generated/catalog.json?url&no-inline";

async function loadCatalog(): Promise<Catalog> {
  const response = await fetch(catalogUrl);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Loader load={loadCatalog} />
  </StrictMode>,
);
```

`site/index.html`:

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="description" content="Find a Claude Code plugin, skill or agent and copy its install command." />
    <title>Catalog</title>
    <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='7' fill='%236c9cf0'/%3E%3Cpath d='M16 9l7 7-7 7-7-7z' fill='%230b0c10'/%3E%3C/svg%3E" />
    <script>
      // Runs before the first paint, so the page does not flash in the wrong theme.
      try {
        document.documentElement.dataset.theme = localStorage.getItem("theme") || "";
      } catch {}
      if (!["dark", "light"].includes(document.documentElement.dataset.theme)) {
        document.documentElement.dataset.theme = matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
      }
    </script>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

`site/src/styles.css`:

```css
:root {
  --bg: #0b0c10;
  --surface: #111217;
  --surface-hover: #171920;
  --border: #282a32;
  --text: #ecedf0;
  --muted: #a3a5af;
  --faint: #8b8d98;
  --accent: #6c9cf0;
  --on-accent: #0b0c10;
  --plugin: #6ea2f5;
  --skill: #62c08a;
  --agent: #b18af0;
  --command: #e8975a;
  --hook: #bdbf5a;
  --mcp: #e57373;
  --sans: "IBM Plex Sans", system-ui, sans-serif;
  --mono: "IBM Plex Mono", ui-monospace, monospace;
  color-scheme: dark;
}

:root[data-theme="light"] {
  --bg: #f7f8fa;
  --surface: #ffffff;
  --surface-hover: #eef1f6;
  --border: #d9dce3;
  --text: #16181d;
  --muted: #4d515c;
  --faint: #636773;
  --accent: #2457c5;
  --on-accent: #ffffff;
  --plugin: #2457c5;
  --skill: #17693b;
  --agent: #7137c4;
  --command: #994508;
  --hook: #5f6100;
  --mcp: #b52a2a;
  color-scheme: light;
}

[data-type="plugin"] { --type: var(--plugin); }
[data-type="skill"] { --type: var(--skill); }
[data-type="agent"] { --type: var(--agent); }
[data-type="command"] { --type: var(--command); }
[data-type="hook"] { --type: var(--hook); }
[data-type="mcp"] { --type: var(--mcp); }

*, *::before, *::after { box-sizing: border-box; }
body { margin: 0; background: var(--bg); color: var(--text); font: 400 15px/1.5 var(--sans); }
h1, h2, h3, p, ul { margin: 0; }
h1, h2, h3 { line-height: 1.2; font-weight: 600; }
ul { padding: 0; list-style: none; }
a { color: inherit; text-decoration: none; }
button, input, select { font: inherit; color: inherit; }
button, select { cursor: pointer; }
:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }

.container { width: 100%; max-width: 1180px; margin: 0 auto; padding-inline: 24px; }
.mono { font-family: var(--mono); font-size: 13px; }
.muted { color: var(--muted); }
.faint { color: var(--faint); }
.lead { color: var(--muted); font-size: 17px; }
main { padding-block: 32px 64px; }
.footer { padding-block: 24px; color: var(--faint); font-size: 13px; }

/* Header */
.header { position: sticky; top: 0; z-index: 1; background: var(--surface); border-bottom: 1px solid var(--border); }
.header-content { display: flex; align-items: center; gap: 14px; height: 56px; }
.header .search-field { flex: 1; }
.brand { display: flex; align-items: center; gap: 10px; font-weight: 600; white-space: nowrap; }
.brand-name { padding: 1px 7px; border: 1px solid var(--border); border-radius: 6px; color: var(--faint); font: 400 12px/1.5 var(--mono); }
.logo { display: grid; place-items: center; width: 26px; height: 26px; border-radius: 7px; background: var(--accent); color: var(--on-accent); font-size: 12px; }
.header-link { color: var(--muted); white-space: nowrap; }
.header-link:hover, .section-top a:hover { color: var(--text); }
.icon-button { display: grid; place-items: center; min-width: 36px; height: 36px; padding: 0 8px; border: 1px solid var(--border); border-radius: 8px; background: var(--bg); color: var(--muted); font-size: 13px; white-space: nowrap; }
.icon-button:hover { color: var(--text); }
svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.5; stroke-linecap: round; }

/* Search */
.search-field { position: relative; min-width: 0; }
.search-field svg { position: absolute; top: 50%; left: 13px; translate: 0 -50%; color: var(--faint); }
.search-field input { width: 100%; height: 36px; padding: 0 12px 0 38px; border: 1px solid var(--border); border-radius: 9px; background: var(--bg); }
.search-field-large input { height: 54px; padding-left: 46px; border-radius: 13px; background: var(--surface); font-size: 16px; }
.search-field-large svg { left: 17px; }
input::placeholder { color: var(--faint); opacity: 1; }

.search-dialog { width: min(600px, calc(100vw - 32px)); margin: 12vh auto auto; padding: 0; border: 1px solid var(--border); border-radius: 13px; background: var(--surface); color: var(--text); }
.search-dialog::backdrop { background: rgb(0 0 0 / 60%); }
.search-dialog input { width: 100%; height: 54px; padding: 0 18px; border: 0; background: none; font-size: 16px; outline: none; }
.search-dialog ul { border-top: 1px solid var(--border); }
.search-dialog ul:empty { display: none; }
.search-dialog li { display: flex; align-items: center; gap: 12px; padding: 10px 18px; cursor: pointer; }
.search-dialog li[aria-selected="true"] { background: var(--surface-hover); box-shadow: inset 3px 0 var(--accent); }
.result-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.result-plugin { margin-left: auto; color: var(--faint); font-size: 13px; white-space: nowrap; }
.search-dialog-empty { padding: 16px 18px; border-top: 1px solid var(--border); color: var(--muted); }

/* Badges, chips, buttons */
.badge { display: inline-block; flex: none; padding: 2px 8px; border-radius: 6px; background: color-mix(in srgb, var(--type, var(--accent)) 14%, transparent); color: var(--type, var(--accent)); font: 600 12px/1.5 var(--mono); }
.chips { display: flex; flex-wrap: wrap; gap: 8px; }
.chip { display: block; padding: 3px 11px; border: 1px solid var(--border); border-radius: 99px; background: var(--surface); color: var(--muted); font: 400 13px/1.5 var(--mono); }
a.chip:hover, button.chip:hover { border-color: var(--type, var(--accent)); color: var(--text); }
.chip[aria-pressed="true"] { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 16%, transparent); color: var(--text); }
.button { display: inline-block; padding: 5px 12px; border: 1px solid var(--border); border-radius: 8px; background: var(--bg); font: 600 13px/1.5 var(--sans); white-space: nowrap; }
.button:hover { border-color: var(--faint); }
.button-primary { border-color: var(--accent); background: var(--accent); color: var(--on-accent); }
.copy-button { min-width: 104px; text-align: center; }
.link-button { padding: 0; border: 0; background: none; color: var(--accent); font-size: 13px; }
.message { padding: 80px 24px; text-align: center; color: var(--muted); }
.message > * + * { margin-top: 16px; }
.message h1 { color: var(--text); }

/* Home */
.hero { display: grid; justify-items: center; gap: 18px; padding: 36px 0 48px; text-align: center; }
.eyebrow { color: var(--accent); letter-spacing: 0.08em; text-transform: uppercase; }
.hero h1 { max-width: 720px; font-size: clamp(30px, 5vw, 44px); font-weight: 700; letter-spacing: -0.02em; text-wrap: balance; }
.hero .lead { max-width: 580px; text-wrap: balance; }
.hero .search-field { width: 100%; max-width: 620px; margin-top: 8px; }
.hero .chips { justify-content: center; max-width: 680px; }
.stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 14px; margin-bottom: 48px; }
.stats a { display: block; padding: 16px 18px; border: 1px solid var(--border); border-radius: 12px; background: var(--surface); color: var(--muted); }
.stats a:hover, .updates a:hover { border-color: var(--faint); }
.stats strong { display: block; color: var(--text); font-size: 28px; line-height: 1.2; }
.section-top { display: flex; align-items: baseline; justify-content: space-between; margin-bottom: 16px; }
.section-top h2 { font-size: 19px; }
.section-top a { color: var(--muted); }

.updates { display: grid; gap: 9px; }
.updates a { display: flex; align-items: center; gap: 16px; padding: 14px 18px; border: 1px solid var(--border); border-radius: 12px; background: var(--surface); }
.updates time { flex: none; margin-left: auto; }
.update-text { display: grid; min-width: 0; color: var(--muted); }
.update-text strong { color: var(--text); font-weight: 600; }
.page h1 { margin-bottom: 20px; font-size: 26px; }

/* Catalog */
.catalog { display: grid; grid-template-columns: 240px minmax(0, 1fr); align-items: start; gap: 28px; }
.filters-toggle { display: none; }
.filters-top { display: flex; align-items: baseline; justify-content: space-between; }
.filters h2 { color: var(--faint); font-size: 13px; letter-spacing: 0.06em; text-transform: uppercase; }
.filters h3 { margin: 22px 0 10px; color: var(--muted); font-size: 13px; }
.filters .chips { gap: 6px; }
.filters .chip { padding: 1px 9px; font-size: 12px; }
.filter-list button { display: flex; align-items: center; gap: 9px; width: 100%; padding: 6px 9px; border: 0; border-radius: 8px; background: none; text-align: left; }
.filter-list button:hover { background: var(--surface-hover); }
.filter-list button[aria-pressed="true"] { background: color-mix(in srgb, var(--type, var(--accent)) 16%, transparent); }
.dot { width: 8px; height: 8px; border-radius: 50%; background: var(--type); }
.count { margin-left: auto; color: var(--faint); font-size: 13px; }
[aria-pressed="true"] .count { color: var(--muted); }
.catalog-top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 20px; }
.catalog-top h1 { font-size: 22px; }
.sort { display: flex; align-items: center; gap: 9px; color: var(--muted); font-size: 14px; }
.sort select { padding: 6px 10px; border: 1px solid var(--border); border-radius: 8px; background: var(--surface); color: var(--text); }
.cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr)); gap: 14px; }
.card { display: flex; flex-direction: column; border: 1px solid var(--border); border-radius: 14px; background: var(--surface); }
.card-body { display: grid; flex: 1; align-content: start; gap: 9px; padding: 16px 18px; }
.card-top { display: flex; justify-content: space-between; }
.card h2 { font-size: 16px; overflow-wrap: anywhere; }
.card-description { display: -webkit-box; overflow: hidden; color: var(--muted); font-size: 14px; -webkit-box-orient: vertical; -webkit-line-clamp: 3; line-clamp: 3; }
.card-keywords { display: flex; flex-wrap: wrap; gap: 2px 8px; font-size: 12px; }
.card-footer { display: flex; align-items: center; gap: 7px; padding: 10px 18px; border-top: 1px solid var(--border); font-size: 13px; }
.card-footer > :first-child { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

/* Details */
.item { max-width: 820px; margin: 0 auto; }
.item > * + * { margin-top: 24px; }
.breadcrumb { color: var(--muted); font-size: 14px; }
.breadcrumb a:hover, .item .muted a, .item-meta a { text-decoration: underline; text-underline-offset: 3px; }
.item header { display: grid; justify-items: start; gap: 12px; }
.item header h1 { font-size: 30px; overflow-wrap: anywhere; }
.item-meta { display: flex; flex-wrap: wrap; gap: 4px 18px; font-size: 14px; }
.item section > h2 { margin-bottom: 8px; font-size: 19px; }
.item h3 { margin: 16px 0 8px; color: var(--muted); font-size: 14px; }
.item section > .chips { margin-top: 10px; }
.install { display: flex; align-items: center; gap: 12px; padding: 12px 14px; border: 1px solid var(--border); border-radius: 12px; background: var(--surface); }
.install code { flex: 1; min-width: 0; font: 400 13px/1.6 var(--mono); overflow-wrap: anywhere; }
.install + .muted { margin-top: 10px; font-size: 14px; }

.markdown { padding-top: 24px; border-top: 1px solid var(--border); overflow-wrap: anywhere; }
.markdown > * + * { margin-top: 14px; }
.markdown h1 { font-size: 24px; }
.markdown h2 { margin-top: 32px; font-size: 20px; }
.markdown h3 { margin-top: 24px; color: var(--text); font-size: 17px; }
.markdown ul, .markdown ol { margin: 14px 0 0; padding-left: 24px; }
.markdown ul { list-style: disc; }
.markdown li + li { margin-top: 4px; }
.markdown a { color: var(--accent); text-decoration: underline; text-underline-offset: 3px; }
.markdown code { padding: 1px 5px; border-radius: 5px; background: var(--surface-hover); font: 400 0.88em/1.5 var(--mono); }
.markdown pre { overflow-x: auto; padding: 14px 16px; border: 1px solid var(--border); border-radius: 10px; background: var(--surface); overflow-wrap: normal; }
.markdown pre code { padding: 0; background: none; }
.markdown table { display: block; overflow-x: auto; border-collapse: collapse; overflow-wrap: normal; }
.markdown th, .markdown td { padding: 7px 12px; border: 1px solid var(--border); text-align: left; vertical-align: top; }
.markdown blockquote { margin-inline: 0; padding-left: 16px; border-left: 3px solid var(--border); color: var(--muted); }
.markdown img { max-width: 100%; }

@media (max-width: 800px) {
  .container { padding-inline: 16px; }
  .header-content { gap: 8px; }
  .brand-name, .shortcut, .header-link { display: none; }
  .hero { padding-top: 16px; }
  .catalog { grid-template-columns: minmax(0, 1fr); gap: 16px; }
  .filters-toggle { display: block; justify-self: start; }
  #filters { display: none; }
  #filters[data-open="true"] { display: block; }
  .updates a { flex-wrap: wrap; gap: 8px 14px; }
  .update-text { order: 1; width: 100%; }
}
@media (max-width: 480px) {
  .brand { font-size: 0; gap: 0; }
  .install { flex-direction: column; align-items: stretch; }
}
```

- [ ] **Step 5: Run the tests, the type check and the build**

Run: `cd site && npm run index && { npm test & npm run typecheck & npm run build & wait; }`
Expected: 76 tests pass, no type errors, `✓ built`.

- [ ] **Step 6: Check the built site in a real browser**

jsdom does not lay out pages and has no modal dialogs, so this step is required. The script serves `site/dist` under a sub-path like GitHub Pages and checks every page at 1440 px and 360 px in both themes: sideways scrolling, distance to the header, contrast, console errors and requests to other hosts. It also uses the real keyboard, dialog and clipboard.

It lives outside the repository. `puppeteer-core` uses the installed Chrome; change `executablePath` if Chrome is elsewhere.

`/tmp/catalog-browser/check.mjs`:

```js
import puppeteer from "puppeteer-core";
import { createServer } from "node:http";
import { readFile, mkdir } from "node:fs/promises";
import { extname, join } from "node:path";
const dist = process.argv[2], out = "/tmp/catalog-browser/shots";
await mkdir(out, { recursive: true });
const types = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".woff2":"font/woff2", ".woff":"font/woff" };
const base = "/dev-digest-ai-marketplace-md/"; // same kind of sub-path as GitHub Pages
const server = createServer(async (q, r) => {
  const path = q.url.split("?")[0];
  if (!path.startsWith(base)) { r.writeHead(404).end(); return; }
  try { const f = path.slice(base.length) || "index.html"; const b = await readFile(join(dist, f)); r.writeHead(200, { "content-type": types[extname(f)] ?? "application/octet-stream" }).end(b); }
  catch { r.writeHead(404).end(); }
}).listen(0);
const origin = `http://localhost:${server.address().port}`, url = origin + base;
const browser = await puppeteer.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true });
const problems = [];
const check = (ok, what) => { console.log(ok ? "✔" : "✘", what); if (!ok) problems.push(what); };
const contrast = () => { // text elements below WCAG AA
  const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const rgba = (c) => { ctx.clearRect(0,0,1,1); ctx.fillStyle = c; ctx.fillRect(0,0,1,1); const d = ctx.getImageData(0,0,1,1).data; return [d[0],d[1],d[2],d[3]/255]; };
  const over = (a,b) => a.slice(0,3).map((v,i) => v*a[3]+b[i]*(1-a[3]));
  const lum = (c) => { const [r,g,b] = c.map(v => { v/=255; return v<=.03928 ? v/12.92 : ((v+.055)/1.055)**2.4; }); return .2126*r+.7152*g+.0722*b; };
  const bad = new Set();
  for (const el of document.querySelectorAll("body *")) {
    if (![...el.childNodes].some(n => n.nodeType===3 && n.data.trim()) || !el.checkVisibility()) continue;
    const chain = []; for (let e = el; e; e = e.parentElement) chain.unshift(rgba(getComputedStyle(e).backgroundColor));
    let bg = [255,255,255]; for (const c of chain) bg = over(c,bg);
    const s = getComputedStyle(el), fg = over(rgba(s.color), bg), [a,b] = [lum(fg),lum(bg)].sort((x,y)=>y-x), ratio = (a+.05)/(b+.05);
    const large = parseFloat(s.fontSize) >= 24 || (parseFloat(s.fontSize) >= 18.66 && +s.fontWeight >= 700);
    if (ratio < (large ? 3 : 4.5)) bad.add(`${el.className || el.tagName} "${el.textContent.slice(0,20)}" ${ratio.toFixed(2)}`);
  }
  return [...bad];
};
const pages = { home: "#/", catalog: "#/catalog?type=plugin", all: "#/catalog", plugin: "#/item/plugin/sdd-engineering", skill: "#/item/skill/engineering-paved-path/postgresql-table-design", updates: "#/updates", missing: "#/nope" };
await Promise.all([["desktop",1440,900],["phone",360,740]].flatMap(([size,width,height]) => ["dark","light"].map(async (theme) => {
  const context = await browser.createBrowserContext(), page = await context.newPage();
  page.on("console", m => m.type()==="error" && problems.push(`console: ${m.text()}`));
  page.on("pageerror", e => problems.push(`page error: ${e.message}`));
  page.on("request", r => { if (!r.url().startsWith(origin) && !r.url().startsWith("data:")) problems.push(`outside request: ${r.url()}`); });
  await page.setViewport({ width, height });
  await page.emulateMediaFeatures([{ name: "prefers-color-scheme", value: theme }]);
  for (const [name, hash] of Object.entries(pages)) {
    await page.goto(url + hash); await page.waitForSelector("main h1"); await page.evaluate(() => document.fonts.ready);
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    check(wide <= 0, `${size} ${theme} ${name}: no sideways scroll (${wide})`);
    const gap = await page.evaluate(() => document.querySelector("main").firstElementChild.getBoundingClientRect().top - document.querySelector("header").getBoundingClientRect().bottom);
    check(gap >= 16, `${size} ${theme} ${name}: content starts below the header (${gap})`);
    const low = await page.evaluate(contrast);
    check(low.length === 0, `${size} ${theme} ${name}: contrast ${low.slice(0,4).join("; ")}`);
    await page.screenshot({ path: `${out}/${size}-${theme}-${name}.png` });
  }
  await context.close();
})));
// Real keyboard, dialog, theme and clipboard
const context = await browser.createBrowserContext();
await context.overridePermissions(origin, ["clipboard-read","clipboard-write","clipboard-sanitized-write"]);
const page = await context.newPage(); await page.setViewport({ width: 1440, height: 900 });
await page.goto(url); await page.waitForSelector("main h1");
await page.keyboard.down("Meta"); await page.keyboard.press("k"); await page.keyboard.up("Meta");
await page.waitForSelector("dialog[open]"); await page.keyboard.type("react testing");
check(await page.$eval("dialog", d => d.matches(":modal")), "quick search is modal");
console.log("  results:", await page.$$eval("dialog li .result-name", l => l.map(e => e.textContent)));
await page.screenshot({ path: `${out}/dialog.png` });
await page.keyboard.press("Escape"); await new Promise(r => setTimeout(r, 200));
check(!(await page.$("dialog")), "Escape closes quick search");
await page.click('header button[aria-label^="Switch"]'); const theme = await page.evaluate(() => document.documentElement.dataset.theme);
await page.reload(); await page.waitForSelector("main h1");
check(theme === await page.evaluate(() => document.documentElement.dataset.theme), "theme survives a reload");
await page.goto(url + "#/catalog?type=skill"); await page.waitForSelector(".card .copy-button"); await page.click(".card .copy-button");
console.log("  clipboard:", await page.evaluate(() => navigator.clipboard.readText()));
for (const q of ["skill for React testing","postgres","write a spec","review code"]) { await page.goto(url + "#/catalog?q=" + encodeURIComponent(q)); await page.waitForSelector("main h1"); await new Promise(r => setTimeout(r, 100)); console.log(`  "${q}":`, await page.$$eval(".card h2", l => l.slice(0,4).map(e => e.textContent))); }
await browser.close(); server.close();
console.log(problems.length ? `\n${problems.length} problems:\n` + [...new Set(problems)].join("\n") : "\nNo problems");
```

Run:

```bash
(cd /tmp/catalog-browser && npm init -y >/dev/null && npm install puppeteer-core)
node /tmp/catalog-browser/check.mjs "$PWD/site/dist"
```

Expected: only `✔` lines and `No problems` at the end. The clipboard line shows `claude plugin install engineering-paved-path --marketplace MaxDMT16/dev-digest-ai-marketplace-md`.

- [ ] **Step 7: Look at the screenshots**

Open `desktop-dark-home.png`, `desktop-dark-catalog.png`, `desktop-light-plugin.png`, `phone-dark-all.png` and `dialog.png` in `/tmp/catalog-browser/shots` and compare them with the spec: header aligned with the content, readable counters, two columns of cards on desktop and one on a phone.

- [ ] **Step 8: Commit**

```bash
git add site
git commit -m "Add the catalog site pages"
```

---

### Task 7: GitHub Actions and documentation

**Files:**
- Create: `.github/workflows/site.yml`
- Modify: `README.md`, `CONTRIBUTING.md`, `docs/PLUGIN-GUIDELINES.md`, `CLAUDE.md`

**Interfaces:**
- Consumes: the npm scripts `typecheck`, `test`, `index` and `build`.
- Produces: the deployed site at `https://maxdmt16.github.io/dev-digest-ai-marketplace-md/`, after the owner's release steps.

- [ ] **Step 1: Write the workflow**

`fetch-depth: 0` is required: the index builder stops on a shallow clone. Only the deploy job can write to Pages.

`.github/workflows/site.yml`:

```yaml
name: Site

on:
  pull_request:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read

jobs:
  build:
    runs-on: ubuntu-latest
    defaults:
      run:
        working-directory: site
    steps:
      - uses: actions/checkout@v7
        with:
          fetch-depth: 0 # the index takes update dates from the history
      - uses: actions/setup-node@v7
        with:
          node-version: 22
          cache: npm
          cache-dependency-path: site/package-lock.json
      - run: npm ci
      - run: npm run typecheck
      - run: npm test
      - name: Build the search index
        run: npm run index
      - name: Build the site
        run: npm run build
      - uses: actions/upload-pages-artifact@v5
        if: github.ref == 'refs/heads/main'
        with:
          path: site/dist

  deploy:
    needs: build
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    permissions:
      pages: write
      id-token: write
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    concurrency:
      group: pages
      cancel-in-progress: false
    steps:
      - id: deployment
        uses: actions/deploy-pages@v5
```

- [ ] **Step 2: Update the documentation**

Apply these changes, for example with `git apply`:

`README.md`:

````diff
diff --git a/README.md b/README.md
index 24aa492..c4b2093 100644
--- a/README.md
+++ b/README.md
@@ -3,20 +3,21 @@
 A shared marketplace of Claude Code plugins for any team and any stack.
 Each plugin is a small unit you can install on its own.
 
-## Install
+**[Browse the catalog](https://maxdmt16.github.io/dev-digest-ai-marketplace-md/)** to search the plugins, skills
+and agents and copy an install command.
 
-The repository is private: you need read access to it and working GitHub credentials for `git`, over SSH or
-through `gh auth login` and `gh auth setup-git`.
+## Install
 
-Add the marketplace once:
+Install a plugin with one command. It also adds the marketplace, and dependencies are installed automatically:
 
 ```bash
-claude plugin marketplace add MaxDMT16/dev-digest-ai-marketplace-md
+claude plugin install <plugin> --marketplace MaxDMT16/dev-digest-ai-marketplace-md
 ```
 
-Then install what you need. Dependencies are installed automatically:
+If your Claude Code does not know `--marketplace`, update it, or use two commands:
 
 ```bash
+claude plugin marketplace add MaxDMT16/dev-digest-ai-marketplace-md
 claude plugin install <plugin>@dev-digest-ai-marketplace-md
 ```
 
@@ -36,7 +37,7 @@ claude plugin update <plugin>@dev-digest-ai-marketplace-md
 | [`research-tools`](plugins/research-tools/README.md) | A read-only agent that researches the project and the web | |
 | [`architecture-review`](plugins/architecture-review/README.md) | A read-only agent that checks a diff against your `docs/architecture.md` | |
 
-You can also browse the catalog with `/plugin` in Claude Code.
+You can also browse the plugins with `/plugin` in Claude Code.
 
 ## Contribute
 
````

`CONTRIBUTING.md`:

````diff
diff --git a/CONTRIBUTING.md b/CONTRIBUTING.md
index f1d1f3c..352f4c4 100644
--- a/CONTRIBUTING.md
+++ b/CONTRIBUTING.md
@@ -35,10 +35,14 @@ Read these before you start:
    {
      "name": "my-plugin",
      "source": "./plugins/my-plugin",
-     "category": "productivity"
+     "category": "productivity",
+     "keywords": ["meetings", "notes"]
    }
    ```
 
+   The [catalog site](https://maxdmt16.github.io/dev-digest-ai-marketplace-md/) uses
+   [`keywords`](docs/PLUGIN-GUIDELINES.md#catalog-site) as filters.
+
 5. Check it and try it in a real session:
 
    ```bash
@@ -51,7 +55,8 @@ Read these before you start:
 
 6. Optionally, add yourself as the plugin's owner in [CODEOWNERS](CODEOWNERS).
 
-7. Open a pull request. CI runs the same checks and verifies that changed plugins have a new version.
+7. Open a pull request. CI runs the same checks, verifies that changed plugins have a new version and builds
+   the catalog site.
    The reviewer goes through the [script review](docs/SECURITY.md#script-review) list.
 
 8. After the merge, [tag the release](docs/RELEASES.md#release-a-plugin).
````

`docs/PLUGIN-GUIDELINES.md`:

```diff
diff --git a/docs/PLUGIN-GUIDELINES.md b/docs/PLUGIN-GUIDELINES.md
index 570581d..36de949 100644
--- a/docs/PLUGIN-GUIDELINES.md
+++ b/docs/PLUGIN-GUIDELINES.md
@@ -79,4 +79,19 @@ List the plugins yours needs in `plugin.json`. They are installed automatically:
 - In plugins, `hooks`, `mcpServers` and `permissionMode` in an agent's frontmatter are ignored. Put
   hooks in `hooks/hooks.json`.
 
+## Catalog site
+
+The [site](https://maxdmt16.github.io/dev-digest-ai-marketplace-md/) is built from the plugin files on every
+push to `main`. Everything in a plugin's README, skills, agents and commands becomes public there.
+
+- Set `keywords` in the plugin's entry in `marketplace.json`: lowercase, with hyphens between words. They do not
+  need a version bump there.
+- A skill, agent, command or hook gets a plugin keyword only if its own name or description mentions it. A skill
+  can add its own in `metadata.tags` in its frontmatter.
+- The build fails if a `README.md`, a name or a description is missing, or if `plugin.json` sets custom paths for
+  `skills`, `agents`, `commands`, `hooks` or `mcpServers`. Use the default folders.
+- "What's new" shows the first line of the commit that introduced a version, so make it readable.
+
+To see your plugin on the site before you open a pull request, run `npm ci` and then `npm run dev` in `site/`.
+
 Rules for permissions, secrets and scripts are in [SECURITY.md](SECURITY.md).
```

`CLAUDE.md`:

```diff
diff --git a/CLAUDE.md b/CLAUDE.md
index 3f2f8e9..b073b34 100644
--- a/CLAUDE.md
+++ b/CLAUDE.md
@@ -5,6 +5,8 @@ This repository is a catalog of independent Claude Code plugins, not an applicat
 - `.claude-plugin/marketplace.json`: the catalog. Every plugin folder needs an entry here.
 - `plugins/<name>/`: one flat folder per plugin. Do not group plugins into subfolders; use `category`
   in the catalog entry.
+- `site/`: the public catalog site, built from the files above and deployed by `.github/workflows/site.yml`. It is
+  the only part with a `package.json`; plugins and `scripts/` have no dependencies.
 
 Before adding or changing a plugin, read and follow [CONTRIBUTING.md](CONTRIBUTING.md),
 [docs/PLUGIN-GUIDELINES.md](docs/PLUGIN-GUIDELINES.md) and [docs/SECURITY.md](docs/SECURITY.md). For
```

- [ ] **Step 3: Run what CI runs, from a clean install**

```bash
(cd site && npm ci && npm run index && { npm test & npm run typecheck & npm run build & wait; }) &
node scripts/check-marketplace.mjs origin/main &
node scripts/check-references.mjs &
claude plugin validate --strict . &
(find scripts plugins -name '*.test.mjs' -print0 | xargs -0 node --test) &
wait
git status --short
```

Expected: everything passes. `git status` lists only the files of this task: no `node_modules`, `dist` or `generated`.

- [ ] **Step 4: Commit**

```bash
git add .github/workflows/site.yml README.md CONTRIBUTING.md docs/PLUGIN-GUIDELINES.md CLAUDE.md
git commit -m "Deploy the catalog site with GitHub Actions"
```

- [ ] **Step 5: Hand over to the owner**

Stop here and report. With the owner's yes, push the branch and open a pull request; its `build` job is the first real run of the workflow. Then the owner does the release steps from the spec, in this order: review what becomes public, make the repository public, set the Pages source to "GitHub Actions", merge. After the deploy, open the site and one direct link such as `#/item/plugin/sdd-engineering`.
