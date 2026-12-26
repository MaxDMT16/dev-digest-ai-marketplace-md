import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import type { Search } from "../catalog/filters.ts";
import { itemHash } from "../catalog/routes.ts";
import type { CatalogItem } from "../catalog/types.ts";
import { navigate } from "../navigation.ts";
import { TypeBadge } from "./TypeBadge.tsx";

const LIMIT = 8;

export function SearchDialog({ search, onClose }: { search: Search; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const results = query.trim() ? search(query).slice(0, LIMIT) : [];

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  const open = (item: CatalogItem) => {
    navigate(itemHash(item.id));
    onClose();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
    }
    if (results.length === 0) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((active + step + results.length) % results.length);
    }
    if (event.key === "Enter") {
      event.preventDefault();
      open(results[active]);
    }
  };

  return (
    <dialog
      ref={dialog}
      className="search-dialog"
      aria-label="Quick search"
      onCancel={onClose}
      onClick={(event) => event.target === dialog.current && onClose()}
    >
      <div className="search-dialog-content">
        <input
          autoFocus
          role="combobox"
          aria-label="Quick search"
          aria-expanded={results.length > 0}
          aria-controls="search-results"
          aria-activedescendant={results.length > 0 ? `search-result-${active}` : undefined}
          placeholder="Search plugins, skills and agents…"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
        />
        <ul id="search-results" role="listbox" aria-label="Results">
          {results.map((item, i) => (
            <li
              key={item.id}
              id={`search-result-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseMove={() => setActive(i)}
              onClick={() => open(item)}
            >
              <TypeBadge type={item.type} />
              <span className="result-name">{item.name}</span>
              <span className="result-plugin">{item.type === "plugin" ? "" : item.plugin}</span>
            </li>
          ))}
        </ul>
        {query.trim() !== "" && results.length === 0 && (
          <p className="search-dialog-empty" role="status">
            Nothing found
          </p>
        )}
      </div>
    </dialog>
  );
}
