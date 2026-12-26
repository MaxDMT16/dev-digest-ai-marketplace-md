import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/600.css";
import "@fontsource/ibm-plex-sans/700.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/600.css";
import "./styles.css";
import type { Catalog } from "./catalog/types.ts";
import { Loader } from "./Loader.tsx";
// The file name gets a content hash, so a cached page never loads the index of another build.
import catalogUrl from "./generated/catalog.json?url&no-inline";

async function loadCatalog(): Promise<Catalog> {
  const response = await fetch(catalogUrl);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Loader load={loadCatalog} />
  </StrictMode>,
);
