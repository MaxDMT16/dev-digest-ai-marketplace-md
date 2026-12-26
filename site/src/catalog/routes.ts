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
