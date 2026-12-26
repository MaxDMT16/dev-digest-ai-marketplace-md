// Builds the search index of the site from the marketplace files.
// Usage: node scripts/build-index.ts [marketplace-root] [output-file]
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { buildCatalog } from "./lib/build-catalog.ts";
import { repoSlug } from "./lib/history.ts";

const root = resolve(process.argv[2] ?? resolve(import.meta.dirname, "../.."));
const output = resolve(process.argv[3] ?? resolve(import.meta.dirname, "../src/generated/catalog.json"));

const { catalog, errors } = buildCatalog(root, repoSlug(root));
if (errors.length) {
  console.error(errors.map((e) => `✘ ${e}`).join("\n"));
  process.exit(1);
}
mkdirSync(dirname(output), { recursive: true });
writeFileSync(output, JSON.stringify(catalog));

const counts = Object.entries(Object.groupBy(catalog.items, (i) => i.type)).map(([t, list]) => `${list?.length} ${t}`);
console.log(`✔ Index built: ${counts.join(", ") || "no items"}, ${catalog.updates.length} updates`);
