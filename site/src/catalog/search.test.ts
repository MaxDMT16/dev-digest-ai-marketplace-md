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
