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
