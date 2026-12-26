import { parse } from "yaml";

export interface Document {
  data: Record<string, unknown>;
  body: string;
}

const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;

/** Splits a markdown file into its YAML frontmatter and body. Throws when the YAML is invalid. */
export function parseDocument(text: string): Document {
  const match = FRONTMATTER.exec(text);
  if (!match) return { data: {}, body: text };
  const data: unknown = parse(match[1]);
  if (data !== null && (typeof data !== "object" || Array.isArray(data))) {
    throw new Error("frontmatter must be a list of fields");
  }
  return { data: (data ?? {}) as Record<string, unknown>, body: text.slice(match[0].length) };
}
