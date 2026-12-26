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
