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
