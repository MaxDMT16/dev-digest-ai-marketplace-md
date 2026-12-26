#!/bin/bash
# The sample project plus 14 modules. 12 of them show amounts, each in its own way, so the files that the change
# touches are not known without a search.
set -euo pipefail
bash "$(dirname "${BASH_SOURCE[0]}")/../_shared/scaffold.sh" order-currency

show=(
  '(row.cents / 100).toFixed(2)'
  '`$${row.cents / 100}`'
  'String(row.cents)'
  'new Intl.NumberFormat("en-US").format(row.cents / 100)'
  'row.id'
)
i=0
for m in carts coupons invoices loyalty messages payouts quotes refunds reports returns shipments subscriptions taxes wallets; do
  dir="src/modules/$m"
  mkdir -p "$dir"
  cat > "$dir/repository.ts" <<TS
export interface Row { id: string; customerId: string; cents: number }
export interface Repository { byCustomer(customerId: string): Promise<Row[]> }
TS
  cat > "$dir/service.ts" <<TS
import type { Repository, Row } from "./repository.js";

const show = (row: Row): string => ${show[i % 5]};

export async function list(rows: Repository, customerId: string): Promise<{ id: string; text: string }[]> {
  return (await rows.byCustomer(customerId)).map((row) => ({ id: row.id, text: show(row) }));
}
TS
  cat > "$dir/routes.ts" <<TS
import type { FastifyInstance } from "fastify";
import { authenticate, type TokenLookup } from "../../http/auth.js";
import type { Repository } from "./repository.js";
import { list } from "./service.js";

export function register(app: FastifyInstance, rows: Repository, lookup: TokenLookup): void {
  app.get("/$m", async (request, reply) => {
    const user = authenticate(request, lookup);
    return user ? list(rows, user.customerId) : reply.code(401).send({ error: "unauthorized" });
  });
}
TS
  i=$((i + 1))
done
git add -A
git -c user.name=eval -c user.email=eval@example.com commit -qm "Modules"
