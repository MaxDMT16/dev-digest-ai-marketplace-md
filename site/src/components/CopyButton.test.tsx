import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { CopyButton } from "./CopyButton.tsx";

const writeText = vi.fn<(text: string) => Promise<void>>();

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("navigator", { clipboard: { writeText } });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  writeText.mockReset();
});

async function click() {
  render(<CopyButton text="the command" />);
  await act(async () => fireEvent.click(screen.getByRole("button")));
}

test("copies the text and says so for two seconds", async () => {
  writeText.mockResolvedValue();
  await click();
  expect(writeText).toHaveBeenCalledWith("the command");
  expect(screen.getByRole("button")).toHaveTextContent("Copied");
  act(() => vi.advanceTimersByTime(2000));
  expect(screen.getByRole("button")).toHaveTextContent("Copy install");
});

test("says when the browser refuses", async () => {
  writeText.mockRejectedValue(new Error("denied"));
  await click();
  expect(screen.getByRole("button")).toHaveTextContent("Copy failed");
});
