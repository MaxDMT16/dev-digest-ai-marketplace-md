import { useEffect, useState } from "react";
import { App } from "./App.tsx";
import type { Catalog } from "./catalog/types.ts";

type State = { status: "loading" } | { status: "failed" } | { status: "ready"; catalog: Catalog };

export function Loader({ load }: { load: () => Promise<Catalog> }) {
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    load().then(
      (catalog) => current && setState({ status: "ready", catalog }),
      () => current && setState({ status: "failed" }),
    );
    return () => {
      current = false;
    };
  }, [load, attempt]);

  if (state.status === "ready") return <App catalog={state.catalog} />;
  if (state.status === "loading") {
    return (
      <p className="message" role="status">
        Loading the catalog…
      </p>
    );
  }
  const retry = () => {
    setState({ status: "loading" });
    setAttempt((n) => n + 1);
  };
  return (
    <div className="message" role="alert">
      <p>The catalog could not be loaded.</p>
      <button type="button" className="button button-primary" onClick={retry}>
        Try again
      </button>
    </div>
  );
}
