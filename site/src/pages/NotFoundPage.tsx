import { catalogHash } from "../catalog/routes.ts";

export function NotFoundPage() {
  return (
    <div className="message">
      <h1>Not found</h1>
      <p>This page does not exist, or the plugin was renamed or removed.</p>
      <a className="button button-primary" href={catalogHash()}>
        Browse the catalog
      </a>
    </div>
  );
}
