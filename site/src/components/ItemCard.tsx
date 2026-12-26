import { installCommand } from "../catalog/labels.ts";
import { itemHash } from "../catalog/routes.ts";
import type { CatalogItem } from "../catalog/types.ts";
import { CopyButton } from "./CopyButton.tsx";
import { TypeBadge } from "./TypeBadge.tsx";

export function ItemCard({ item, repo }: { item: CatalogItem; repo: string }) {
  return (
    <article className="card">
      <div className="card-body">
        <div className="card-top">
          <TypeBadge type={item.type} />
          {item.version && <span className="mono faint">v{item.version}</span>}
        </div>
        <h2>{item.name}</h2>
        <p className="card-description">{item.description}</p>
        {item.keywords.length > 0 && (
          <p className="card-keywords mono faint">
            {item.keywords.slice(0, 3).map((keyword) => (
              <span key={keyword}>#{keyword}</span>
            ))}
          </p>
        )}
      </div>
      <div className="card-footer">
        <span className="faint">{item.author}</span>
        <CopyButton text={installCommand(item, repo)} />
        <a className="button button-primary" href={itemHash(item.id)} aria-label={`Open ${item.name}`}>
          Open
        </a>
      </div>
    </article>
  );
}
