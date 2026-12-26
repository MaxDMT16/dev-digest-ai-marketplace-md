import { expect, test } from "vitest";
import { renderMarkdown } from "./markdown.ts";

const render = (source: string) => renderMarkdown(source, "plugins/demo/README.md", "owner/repo");

test("escapes raw HTML", () => {
  const html = render('<script>alert(1)</script>\n\n<img src=x onerror="alert(1)">');
  expect(html).not.toContain("<script");
  expect(html).not.toContain("<img");
  expect(html).toContain("&lt;script&gt;");
});

test("does not link unsafe schemes", () => {
  expect(render("[x](javascript:alert(1))")).not.toContain("<a");
});

test("points relative links to the file on GitHub", () => {
  expect(render("[x](skills/a/SKILL.md)")).toContain(
    'href="https://github.com/owner/repo/blob/main/plugins/demo/skills/a/SKILL.md"',
  );
  expect(render("[x](../../docs/SECURITY.md#secrets)")).toContain(
    'href="https://github.com/owner/repo/blob/main/docs/SECURITY.md#secrets"',
  );
});

test("a link cannot leave the repository", () => {
  expect(render("[x](../../../../../evil)")).toContain('href="https://github.com/owner/repo/blob/main/evil"');
});

test("points anchors to GitHub, because the hash is used for routes", () => {
  expect(render("[x](#usage)")).toContain(
    'href="https://github.com/owner/repo/blob/main/plugins/demo/README.md#usage"',
  );
});

test("leaves external links alone and opens links in a new tab", () => {
  const html = render("[x](https://example.com/a)");
  expect(html).toContain('href="https://example.com/a"');
  expect(html).toContain('target="_blank" rel="noopener noreferrer"');
});

test("points relative images to the raw file", () => {
  expect(render("![x](img/a.png)")).toContain(
    'src="https://raw.githubusercontent.com/owner/repo/main/plugins/demo/img/a.png"',
  );
});
