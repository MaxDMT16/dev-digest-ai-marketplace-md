import { itemHash } from "../catalog/routes.ts";
import type { Update } from "../catalog/types.ts";

export function UpdateList({ updates }: { updates: Update[] }) {
  return (
    <ul className="updates">
      {updates.map((update) => (
        <li key={`${update.plugin}@${update.version}`}>
          <a href={itemHash(`plugin/${update.plugin}`)}>
            <span className="badge mono">v{update.version}</span>
            <span className="update-text">
              <strong>{update.plugin}</strong>
              <span>{update.summary}</span>
            </span>
            <time className="mono faint" dateTime={update.date}>
              {update.date}
            </time>
          </a>
        </li>
      ))}
    </ul>
  );
}
