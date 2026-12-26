import { useState } from "react";
import { catalogHash, HOME, type Route } from "../catalog/routes.ts";
import type { Catalog } from "../catalog/types.ts";
import { navigate } from "../navigation.ts";
import { SearchField } from "./SearchField.tsx";
import { ThemeButton } from "./ThemeButton.tsx";

const SHORTCUT = /Mac|iPhone|iPad/.test(navigator.userAgent) ? "⌘K" : "Ctrl K";

interface Props {
  catalog: Catalog;
  route: Route;
  onOpenSearch: () => void;
}

export function Header({ catalog, route, onOpenSearch }: Props) {
  const [draft, setDraft] = useState("");
  // On the catalog page the field is the search filter itself; elsewhere it is text that Enter submits.
  const filters = route.page === "catalog" ? route.filters : null;

  const change = (q: string) => {
    if (filters) navigate(catalogHash({ ...filters, q }), { replace: true });
    else setDraft(q);
  };
  const submit = () => {
    if (filters) return;
    navigate(catalogHash({ q: draft.trim() }));
    setDraft("");
  };

  return (
    <header className="header">
      <div className="container header-content">
        <a className="brand" href={HOME}>
          <span className="logo" aria-hidden="true">
            ◆
          </span>
          Catalog
          <span className="brand-name">{catalog.marketplace}</span>
        </a>
        <SearchField
          label="Search the catalog"
          placeholder="Search the catalog…"
          value={filters ? filters.q : draft}
          onChange={change}
          onSubmit={submit}
        />
        <button type="button" className="icon-button shortcut" aria-label="Open quick search" onClick={onOpenSearch}>
          {SHORTCUT}
        </button>
        <ThemeButton />
        <a className="header-link" href={`https://github.com/${catalog.repo}`} target="_blank" rel="noopener noreferrer">
          GitHub ↗
        </a>
      </div>
    </header>
  );
}
