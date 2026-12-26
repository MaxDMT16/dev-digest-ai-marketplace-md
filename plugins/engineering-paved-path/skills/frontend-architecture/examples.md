# frontend-architecture — examples

Folder trees and ❌ bad → ✅ good pairs for [SKILL.md](SKILL.md). Sources: [README.md](README.md).

## Folder trees

### Route-colocated (good up to medium apps)

```
src/
├── app/
│   ├── layout.tsx
│   ├── customers/
│   │   ├── page.tsx                      # thin Server page → renders <CustomersListView/>
│   │   └── _components/CustomersListView/ # 'use client' view + its constants/helpers/styles
│   └── shops/[shopId]/orders/
│       ├── page.tsx
│       ├── helpers.ts                    # route-level: used by several components below
│       ├── constants.ts
│       └── _components/
│           ├── FilterBar/
│           ├── OrderRow/
│           └── OrderStatusCell/
│               ├── OrderStatusCell.tsx
│               ├── OrderStatusCell.test.tsx
│               ├── index.ts              # export { OrderStatusCell } from './OrderStatusCell'
│               ├── constants.ts          # only when it has constants
│               ├── helpers.ts            # only when it has helpers
│               └── hooks/                # only when it has UI hooks
├── components/                           # cross-route UI (app-shell, price-badge)
└── lib/
    ├── api.ts                            # the one API client
    ├── hooks/orders.ts                   # React Query hooks per resource
    └── order-status.ts                   # domain helpers shared by 2+ routes
```

### Feature-based (larger apps) with a thin `app/`

```
src/
├── app/(dashboard)/orders/[id]/page.tsx    # imports from features/, composes them
├── features/
│   ├── orders/
│   │   ├── api/get-order.ts              # fetcher + query hook + schema
│   │   ├── components/OrderPanel.tsx
│   │   ├── domain/order.ts               # isOrderStale(), no React
│   │   └── server/{data.ts,actions.ts}   # 'server-only' DAL, 'use server' actions
│   └── shipments/                        # never imports from features/orders
├── components/ui/                        # generic UI kit
├── lib/                                  # api client, env.ts, single-purpose libs
└── config/                               # app-wide constants
```

---

## 1. Business logic in the component → domain function + hook

❌
```tsx
function OrderRow({ order }: { order: Order }) {
  const stale =
    order.status !== 'SHIPPED' &&
    Date.now() - new Date(order.createdAt).getTime() > 7 * 24 * 3600 * 1000;
  return <Row muted={stale}>{order.title}</Row>;
}
```

✅
```ts
// domain (plain TS, unit-tested without rendering)
const STALE_AFTER_MS = 7 * 24 * 3600 * 1000;
export const isOrderStale = (o: Order, now = Date.now()) =>
  o.status !== 'SHIPPED' && now - Date.parse(o.createdAt) > STALE_AFTER_MS;
```
```tsx
function OrderRow({ order }: { order: Order }) {
  return <Row muted={isOrderStale(order)}>{order.title}</Row>;
}
```

## 2. Copying server data into state → select from the cache

❌
```tsx
const { data: shops } = useShops();
const [selected, setSelected] = useState<Shop | null>(null);   // stale copy
useEffect(() => { if (shops) setSelected(shops[0]); }, [shops]);
```

✅
```tsx
// the data hook, with the API layer
function useSelectedShop(selectedId: string | null) {
  return useQuery({
    queryKey: ['shops'],
    queryFn: api.getShops,
    select: (shops) => shops.find((s) => s.id === selectedId) ?? shops[0], // derived, never stored
  });
}

// the component
const [selectedId, setSelectedId] = useState<string | null>(null); // store the ID
const { data: selected } = useSelectedShop(selectedId);
```
A context may also expose `activeShop` derived from the query on each render. Only the ID lives in state.

## 3. Dumping-ground utils → topic modules with owners

❌
```
src/utils/helpers.ts   // formatDate, countByStatus, mapApiOrder, debounce, isAdmin …
```

✅
```
src/lib/format-price.ts                    # one topic: price display (the single source for it)
src/lib/order-status.ts                    # countByStatus: domain, shared by 2 routes
app/.../OrderHistoryDrawer/helpers.ts      # helpers used only by OrderHistoryDrawer
```
A new shared formatter for another topic (durations) gets its own file, e.g. `src/lib/format-duration.ts`. For example, it does not go into a price formatter.

## 4. Constants at the wrong level

❌ `src/constants.ts` holding `MAX_VISIBLE_ORDERS` that only `OrdersPanel` uses.

✅
```ts
// OrdersPanel.tsx: one consumer, so module-level and not exported
// (or OrdersPanel/constants.ts if that is the folder convention)
const MAX_VISIBLE_ORDERS = 50;
```
❌ The same list redeclared in each component:
```ts
const STATUS_ORDER: OrderStatus[] = ['NEW', 'PAID', 'SHIPPED'];
```
✅ Promote it to a domain module once several routes need it, and import it from there:
```ts
// src/lib/order-status.ts
export const STATUS_ORDER = ['NEW', 'PAID', 'SHIPPED'] as const satisfies readonly OrderStatus[];
```

## 5. Render functions and boolean props → components and composition

❌
```tsx
function OrderCard({ order, compact, showTotal, showLines, highlightNew }: Props) {
  const renderBadge = (s: OrderStatus) => <span className={…}>{s}</span>;
  return (
    <div>
      {showLines && order.lines.map((l) => renderBadge(l.status))}
      {showTotal && !compact && <Price value={order.total} />}
    </div>
  );
}
```

✅
```tsx
function StatusBadge({ status }: { status: OrderStatus }) { … }

function OrderCard({ order, variant = 'default', children }: {
  order: Order; variant?: 'default' | 'compact'; children?: React.ReactNode;
}) {
  return <Card variant={variant}><OrderCardHeader order={order} />{children}</Card>;
}

// caller decides what to show
<OrderCard order={order}>
  <OrderLines lines={order.lines} highlight="NEW" />
  <PriceBadge value={order.total} />
</OrderCard>
```

## 6. Feature importing a sibling feature

❌
```ts
// features/shipments/components/ShipmentRow.tsx
import { OrderPanel } from '@/features/orders/components/OrderPanel';
```

✅ Compose in the page; or, if both need the same piece, promote it to shared.
```tsx
// app/shipments/[id]/page.tsx
<ShipmentDetails id={id} aside={<OrderPanel shipmentId={id} />} />
```

## 7. `'use client'` too high → on the leaf

❌
```tsx
// app/shops/layout.tsx
'use client';                     // whole subtree becomes client code
export default function Layout({ children }) { … <SearchBox /> … }
```

✅
```tsx
// app/shops/layout.tsx  (Server Component)
export default function Layout({ children }) {
  return <Shell header={<SearchBox />}>{children}</Shell>;
}
// _components/SearchBox/SearchBox.tsx
'use client';
export function SearchBox() { const [q, setQ] = useState(''); … }
```

> **Examples 8–9 apply only to data model (b), a Next app with a server-only DAL.** In an app that calls an external backend through client data hooks, a new page uses a data hook plus a mutation hook instead (see SKILL.md, "Next.js data and mutations (N3)").

## 8. Server Component calling its own Route Handler → call the data layer

❌
```tsx
export default async function Page() {
  const res = await fetch('http://localhost:3000/api/orders'); // extra hop, breaks at build
  return <Orders items={await res.json()} />;
}
```

✅
```tsx
import { getOrders } from '@/features/orders/server/data'; // 'server-only' DAL
export default async function Page({ params }: { params: Promise<{ shopId: string }> }) {
  const { shopId } = await params;
  return <Orders items={await getOrders(shopId)} />;
}
```

## 9. Fat Server Action → thin action over the DAL

❌
```ts
'use server';
export async function shipOrder(id: string) {
  await db.update(orders).set({ status: 'SHIPPED' }).where(eq(orders.id, id)); // no validation, no auth
}
```

✅
```ts
// features/orders/server/actions.ts
'use server';
const Input = z.object({ id: z.string().uuid() });

export async function shipOrderAction(raw: unknown) {
  const parsed = Input.safeParse(raw);
  if (!parsed.success) return { ok: false, error: 'invalid-input' } as const; // expected error = value
  await shipOrder(parsed.data.id);   // DAL: verifySession() + ownership check + DTO
  revalidatePath('/shops/[shopId]/orders', 'page');
  return { ok: true } as const;
}
```

## 10. `export *` barrel → direct imports

❌
```ts
// features/orders/index.ts
export * from './components';
export * from './api';
export * from './domain';
```

✅
```ts
import { OrderPanel } from '@/features/orders/components/OrderPanel';
// a thin per-component index is fine:  OrderList/index.ts → export { OrderList } from './OrderList';
```
