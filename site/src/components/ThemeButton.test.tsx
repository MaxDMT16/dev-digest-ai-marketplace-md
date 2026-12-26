import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test } from "vitest";
import { ThemeButton } from "./ThemeButton.tsx";

afterEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

test("switches the theme and remembers it", async () => {
  document.documentElement.dataset.theme = "dark";
  render(<ThemeButton />);
  await userEvent.click(screen.getByRole("button", { name: "Switch to the light theme" }));
  expect(document.documentElement.dataset.theme).toBe("light");
  expect(localStorage.getItem("theme")).toBe("light");
  expect(screen.getByRole("button", { name: "Switch to the dark theme" })).toBeVisible();
});
