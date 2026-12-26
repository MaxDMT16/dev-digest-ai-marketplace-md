import { useEffect, useMemo, useState } from "react";
import { HOME, parseHash } from "./catalog/routes.ts";
import { createSearch } from "./catalog/search.ts";
import type { Catalog } from "./catalog/types.ts";
import { Header } from "./components/Header.tsx";
import { SearchDialog } from "./components/SearchDialog.tsx";
import { useHash } from "./navigation.ts";
import { CatalogPage } from "./pages/CatalogPage.tsx";
import { HomePage } from "./pages/HomePage.tsx";
import { ItemPage } from "./pages/ItemPage.tsx";
import { NotFoundPage } from "./pages/NotFoundPage.tsx";
import { UpdatesPage } from "./pages/UpdatesPage.tsx";

const TITLES = { home: "Catalog", catalog: "Browse", updates: "Updates", "not-found": "Not found" };

export function App({ catalog }: { catalog: Catalog }) {
  const route = parseHash(useHash());
  const [searching, setSearching] = useState(false);
  const search = useMemo(() => createSearch(catalog.items), [catalog]);

  const item = route.page === "item" ? catalog.items.find((i) => i.id === route.id) : undefined;
  const title = route.page === "item" ? (item?.name ?? TITLES["not-found"]) : TITLES[route.page];
  const pageKey = route.page === "item" ? route.id : route.page;

  useEffect(() => {
    document.title = `${title} · ${catalog.marketplace}`;
  }, [title, catalog.marketplace]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pageKey]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearching(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <>
      <Header catalog={catalog} route={route} onOpenSearch={() => setSearching(true)} />
      <main className="container">
        {route.page === "home" && <HomePage catalog={catalog} />}
        {route.page === "catalog" && <CatalogPage catalog={catalog} filters={route.filters} search={search} />}
        {route.page === "updates" && <UpdatesPage catalog={catalog} />}
        {item && <ItemPage key={item.id} catalog={catalog} item={item} />}
        {(route.page === "not-found" || (route.page === "item" && !item)) && <NotFoundPage />}
      </main>
      <footer className="footer container">
        <a href={HOME}>{catalog.marketplace}</a>
      </footer>
      {searching && <SearchDialog search={search} onClose={() => setSearching(false)} />}
    </>
  );
}
