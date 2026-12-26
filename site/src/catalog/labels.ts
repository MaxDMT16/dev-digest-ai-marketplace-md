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
