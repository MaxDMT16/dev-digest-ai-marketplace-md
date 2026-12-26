import { posix } from "node:path";
import MarkdownIt from "markdown-it";

const EXTERNAL = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i;

/** Path of a relative link inside the repository. It cannot leave the repository root. */
function resolvePath(href: string, file: string): string {
  const base = href.startsWith("/") ? "/" : `/${posix.dirname(file)}`;
  return posix.join(base, href);
}

/**
 * Renders markdown to HTML. Raw HTML is escaped, unsafe schemes are not linked (markdown-it's default), and
 * relative links and images point to GitHub.
 * @param file path of the markdown file from the repository root
 */
export function renderMarkdown(source: string, file: string, repo: string): string {
  const md = new MarkdownIt({ html: false, linkify: false });
  const blob = `https://github.com/${repo}/blob/main`;
  const raw = `https://raw.githubusercontent.com/${repo}/main`;

  md.core.ruler.push("repository-links", (state) => {
    for (const block of state.tokens) {
      for (const token of block.children ?? []) {
        if (token.type === "link_open") {
          const href = String(token.attrGet("href") ?? "");
          // The site uses the hash for routes, so an anchor has to open the file on GitHub.
          if (href.startsWith("#")) token.attrSet("href", `${blob}/${file}${href}`);
          else if (!EXTERNAL.test(href)) token.attrSet("href", blob + resolvePath(href, file));
          token.attrSet("target", "_blank");
          token.attrSet("rel", "noopener noreferrer");
        }
        if (token.type === "image") {
          const src = String(token.attrGet("src") ?? "");
          if (!EXTERNAL.test(src)) token.attrSet("src", raw + resolvePath(src, file));
        }
      }
    }
  });

  return md.render(source);
}
