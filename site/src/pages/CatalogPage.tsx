import { useState } from "react";
import { applyFilters, type Filters, NO_FILTERS, type Search, type Sort } from "../catalog/filters.ts";
import { catalogHash } from "../catalog/routes.ts";
import type { Catalog } from "../catalog/types.ts";
import { FilterPanel } from "../components/FilterPanel.tsx";
import { ItemCard } from "../components/ItemCard.tsx";
import { navigate } from "../navigation.ts";

const SORT_LABEL: Record<Sort, string> = { relevance: "Relevance", name: "Name", updated: "Recently updated" };

interface Props {
  catalog: Catalog;
  filters: Filters;
  search: Search;
}

export function CatalogPage({ catalog, filters, search }: Props) {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const found = applyFilters(catalog.items, filters, search);
  const change = (next: Filters) => navigate(catalogHash(next));

  return (
    <div className="catalog">
      <button
        type="button"
        className="button filters-toggle"
        aria-expanded={filtersOpen}
        aria-controls="filters"
        onClick={() => setFiltersOpen(!filtersOpen)}
      >
        {filtersOpen ? "Hide filters" : "Show filters"}
      </button>
      <aside id="filters" data-open={filtersOpen} aria-label="Filters">
        <FilterPanel items={catalog.items} filters={filters} onChange={change} />
      </aside>

      <section>
        <div className="catalog-top">
          <div>
            <h1>Browse the catalog</h1>
            <p className="muted" role="status">
              {found.length} {found.length === 1 ? "item" : "items"}
            </p>
          </div>
          <label className="sort">
            Sort by
            <select
              value={filters.sort}
              onChange={(event) => change({ ...filters, sort: event.target.value as Sort })}
            >
              {Object.entries(SORT_LABEL).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>

        {found.length > 0 ? (
          <div className="cards">
            {found.map((item) => (
              <ItemCard key={item.id} item={item} repo={catalog.repo} />
            ))}
          </div>
        ) : (
          <div className="message">
            <p>Nothing matches these filters.</p>
            <button type="button" className="button button-primary" onClick={() => change(NO_FILTERS)}>
              Reset filters
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
