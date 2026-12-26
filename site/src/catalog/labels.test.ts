import { expect, test } from "vitest";
import { countLabel, installCommand } from "./labels.ts";
import { ITEMS } from "./test-items.ts";

test("a component installs its plugin", () => {
  expect(installCommand(ITEMS[0], "owner/repo")).toBe("claude plugin install web --marketplace owner/repo");
});

test("counter labels follow the number", () => {
  expect(countLabel("hook", 1)).toBe("hook");
  expect(countLabel("skill", 17)).toBe("skills");
  expect(countLabel("mcp", 1)).toBe("MCP server");
  expect(countLabel("mcp", 2)).toBe("MCP servers");
});
