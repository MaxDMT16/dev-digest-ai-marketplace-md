import type { Catalog } from "../catalog/types.ts";
import { UpdateList } from "../components/UpdateList.tsx";

export function UpdatesPage({ catalog }: { catalog: Catalog }) {
  return (
    <section className="page">
      <h1>Updates</h1>
      {catalog.updates.length > 0 ? <UpdateList updates={catalog.updates} /> : <p>No updates yet.</p>}
    </section>
  );
}
