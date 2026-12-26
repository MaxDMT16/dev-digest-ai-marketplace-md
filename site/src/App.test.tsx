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
