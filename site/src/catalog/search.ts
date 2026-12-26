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
