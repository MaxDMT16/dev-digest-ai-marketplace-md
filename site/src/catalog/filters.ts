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
