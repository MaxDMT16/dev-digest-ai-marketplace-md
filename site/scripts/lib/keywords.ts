/** Lowercases, drops dots and turns everything else that is not a letter or a digit into one space. */
function words(text: string): string {
  const plain = text.toLowerCase().replace(/\./g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  return ` ${plain} `;
}

function toList(value: unknown): string[] {
  const list = typeof value === "string" ? value.split(",") : Array.isArray(value) ? value : [];
  return list.filter((k) => typeof k === "string").map((k) => k.trim().toLowerCase()).filter(Boolean);
}

/** Union of the keywords in the catalog entry and in plugin.json. */
export function pluginKeywords(...sources: unknown[]): string[] {
  return [...new Set(sources.flatMap(toList))];
}

/** Plugin keywords that the component itself mentions, plus the tags from its frontmatter. */
export function componentKeywords(fromPlugin: string[], text: string, tags: unknown): string[] {
  const haystack = words(text);
  const mentioned = fromPlugin.filter((k) => haystack.includes(words(k)));
  return [...new Set([...mentioned, ...toList(tags)])];
}
