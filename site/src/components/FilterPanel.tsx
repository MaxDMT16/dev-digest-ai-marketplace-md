import { authorFacets, type Filters, keywordFacets, NO_FILTERS, typeFacets } from "../catalog/filters.ts";
import { TYPE_LABEL_PLURAL } from "../catalog/labels.ts";
import type { CatalogItem } from "../catalog/types.ts";

interface Props {
  items: CatalogItem[];
  filters: Filters;
  onChange: (filters: Filters) => void;
}

export function FilterPanel({ items, filters, onChange }: Props) {
  const toggleKeyword = (keyword: string) =>
    filters.keywords.includes(keyword)
      ? filters.keywords.filter((k) => k !== keyword)
      : [...filters.keywords, keyword];
  const keywords = keywordFacets(items).sort((a, b) => a.value.localeCompare(b.value));

  return (
    <div className="filters">
      <div className="filters-top">
        <h2>Filters</h2>
        <button type="button" className="link-button" onClick={() => onChange(NO_FILTERS)}>
          Reset
        </button>
      </div>

      <h3 id="filter-type">Type</h3>
      <ul className="filter-list" aria-labelledby="filter-type">
        {typeFacets(items).map(({ value, count }) => (
          <li key={value}>
            <button
              type="button"
              data-type={value}
              aria-pressed={filters.type === value}
              onClick={() => onChange({ ...filters, type: filters.type === value ? null : value })}
            >
              <span className="dot" aria-hidden="true" />
              {TYPE_LABEL_PLURAL[value]} <span className="count">{count}</span>
            </button>
          </li>
        ))}
      </ul>

      {keywords.length > 0 && (
        <>
          <h3 id="filter-keywords">Keywords</h3>
          <ul className="chips" aria-labelledby="filter-keywords">
            {keywords.map(({ value }) => (
              <li key={value}>
                <button
                  type="button"
                  className="chip"
                  aria-pressed={filters.keywords.includes(value)}
                  onClick={() => onChange({ ...filters, keywords: toggleKeyword(value) })}
                >
                  {value}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      <h3 id="filter-author">Author</h3>
      <ul className="filter-list" aria-labelledby="filter-author">
        {authorFacets(items).map(({ value, count }) => (
          <li key={value}>
            <button
              type="button"
              aria-pressed={filters.author === value}
              onClick={() => onChange({ ...filters, author: filters.author === value ? null : value })}
            >
              {value} <span className="count">{count}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
