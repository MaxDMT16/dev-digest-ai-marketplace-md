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
