import { TYPE_LABEL } from "../catalog/labels.ts";
import type { ItemType } from "../catalog/types.ts";

export function TypeBadge({ type }: { type: ItemType }) {
  return (
    <span className="badge" data-type={type}>
      {TYPE_LABEL[type]}
    </span>
  );
}
