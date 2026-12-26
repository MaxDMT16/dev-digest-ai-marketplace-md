import { TYPE_LABEL_PLURAL, installCommand } from "../catalog/labels.ts";
import { catalogHash, itemHash } from "../catalog/routes.ts";
import { type Catalog, type CatalogItem, ITEM_TYPES } from "../catalog/types.ts";
import { CopyButton } from "../components/CopyButton.tsx";
import { TypeBadge } from "../components/TypeBadge.tsx";

export function ItemPage({ catalog, item }: { catalog: Catalog; item: CatalogItem }) {
  const command = installCommand(item, catalog.repo);
  const isListed = (name: string) => catalog.items.some((i) => i.id === `plugin/${name}`);
  const components = catalog.items.filter((i) => item.components?.includes(i.id));
  const groups = ITEM_TYPES.map((type) => ({ type, members: components.filter((c) => c.type === type) })).filter(
    (g) => g.members.length > 0,
  );

  return (
    <article className="item">
      <nav aria-label="Breadcrumb" className="breadcrumb">
        <a href={catalogHash()}>Catalog</a>
        {item.type !== "plugin" && (
          <>
            {" / "}
            <a href={itemHash(`plugin/${item.plugin}`)}>{item.plugin}</a>
          </>
        )}
      </nav>

      <header>
        <TypeBadge type={item.type} />
        <h1>{item.name}</h1>
        <p className="lead">{item.description}</p>
        <p className="item-meta faint">
          {item.version && <span className="mono">v{item.version}</span>}
          <span>{item.author}</span>
          {item.updated && (
            <span>
              Updated <time dateTime={item.updated}>{item.updated}</time>
            </span>
          )}
          {item.transport && <span>Transport: {item.transport}</span>}
          <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer">
            Source on GitHub ↗
          </a>
        </p>
        {item.keywords.length > 0 && (
          <ul className="chips" aria-label="Keywords">
            {item.keywords.map((keyword) => (
              <li key={keyword}>
                <a className="chip" href={catalogHash({ keywords: [keyword] })}>
                  #{keyword}
                </a>
              </li>
            ))}
          </ul>
        )}
      </header>

      <section className="install" aria-label="Install">
        <code>{command}</code>
        <CopyButton text={command} />
      </section>
      {item.type !== "plugin" && (
        <p className="muted">
          This installs the whole <a href={itemHash(`plugin/${item.plugin}`)}>{item.plugin}</a> plugin.
        </p>
      )}

      {groups.length > 0 && (
        <section>
          <h2>What's inside</h2>
          {groups.map(({ type, members }) => (
            <div key={type}>
              <h3>{TYPE_LABEL_PLURAL[type]}</h3>
              <ul className="chips">
                {members.map((member) => (
                  <li key={member.id}>
                    <a className="chip" data-type={type} href={itemHash(member.id)}>
                      {member.name}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      )}

      {item.dependencies && item.dependencies.length > 0 && (
        <section>
          <h2>Dependencies</h2>
          <p className="muted">Installed automatically.</p>
          <ul className="chips">
            {item.dependencies.map(({ name, range }) => {
              const label = range ? `${name} ${range}` : name;
              return (
                <li key={name}>
                  {isListed(name) ? (
                    <a className="chip" href={itemHash(`plugin/${name}`)}>
                      {label}
                    </a>
                  ) : (
                    <span className="chip">{label}</span>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* Safe: the index builder escapes raw HTML and drops unsafe links, see scripts/lib/markdown.ts. */}
      {item.html && <section className="markdown" dangerouslySetInnerHTML={{ __html: item.html }} />}
    </article>
  );
}
