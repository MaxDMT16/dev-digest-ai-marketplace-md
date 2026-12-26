import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { CATALOG } from "./catalog/test-items.ts";
import { Loader } from "./Loader.tsx";

beforeEach(() => {
  window.scrollTo = vi.fn();
});

test("shows a loading state, then an error, and can try again", async () => {
  const load = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(CATALOG);
  render(<Loader load={load} />);
  expect(screen.getByRole("status")).toHaveTextContent("Loading the catalog…");
  expect(await screen.findByRole("alert")).toHaveTextContent("The catalog could not be loaded.");
  await userEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByRole("heading", { name: /Find the right plugin/ })).toBeVisible();
});
