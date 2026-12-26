import { useState } from "react";
import { keywordFacets, typeFacets } from "../catalog/filters.ts";
import { countLabel } from "../catalog/labels.ts";
import { catalogHash, UPDATES } from "../catalog/routes.ts";
import type { Catalog } from "../catalog/types.ts";
import { SearchField } from "../components/SearchField.tsx";
import { UpdateList } from "../components/UpdateList.tsx";
import { navigate } from "../navigation.ts";

const POPULAR_KEYWORDS = 7;
const LATEST_UPDATES = 4;

export function HomePage({ catalog }: { catalog: Catalog }) {
  const [query, setQuery] = useState("");
  const { items, updates } = catalog;

  return (
    <>
      <section className="hero">
        <p className="eyebrow mono">Plugins · Skills · Agents</p>
        <h1>Find the right plugin and install it with one copy-paste</h1>
        <p className="lead">Search names, descriptions and full documentation of every plugin in this marketplace.</p>
        <SearchField
          large
          label="Describe what you need"
          placeholder='Describe what you need, e.g. "skill for React testing"'
          value={query}
          onChange={setQuery}
          onSubmit={() => navigate(catalogHash({ q: query.trim() }))}
        />
        <ul className="chips" aria-label="Popular keywords">
          {keywordFacets(items)
            .slice(0, POPULAR_KEYWORDS)
            .map(({ value }) => (
              <li key={value}>
                <a className="chip" href={catalogHash({ keywords: [value] })}>
                  #{value}
                </a>
              </li>
            ))}
        </ul>
      </section>

      <ul className="stats" aria-label="Catalog contents">
        {typeFacets(items).map(({ value, count }) => (
          <li key={value}>
            <a href={catalogHash({ type: value })}>
              <strong>{count}</strong> {countLabel(value, count)}
            </a>
          </li>
        ))}
      </ul>

      {updates.length > 0 && (
        <section>
          <div className="section-top">
            <h2>What's new</h2>
            <a href={UPDATES}>All updates →</a>
          </div>
          <UpdateList updates={updates.slice(0, LATEST_UPDATES)} />
        </section>
      )}
    </>
  );
}
