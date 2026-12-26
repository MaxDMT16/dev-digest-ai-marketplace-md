# onion-architecture — examples

Module tree with rings, then ❌ bad → ✅ good pairs for [SKILL.md](SKILL.md). Sources: [README.md](README.md).

The code is illustrative: a small order service.

## Module tree with rings

```
src/
├── app.ts                  # COMPOSITION ROOT: builds the app, registers modules
├── container.ts            # COMPOSITION ROOT: builds adapters
├── config.ts               # boundary: environment parsed once
├── errors.ts               # kernel, no imports
├── contracts/              # DOMAIN: schemas and inferred types
├── ports.ts                # PORTS: PaymentGateway, MailSender
├── adapters/
│   ├── payments/           # INFRASTRUCTURE: implements PaymentGateway
│   └── fakes.ts            # test fakes of every port
├── db/schema.ts            # INFRASTRUCTURE: never imported above the repository
└── modules/orders/
    ├── routes.ts           # wiring block (composition) + PRESENTATION handlers
    ├── service.ts          # APPLICATION: use cases; declares the store interface
    ├── repository.ts       # INFRASTRUCTURE: queries, mapping, transactions
    ├── helpers.ts          # DOMAIN: pure rules
    └── constants.ts        # DOMAIN: literals
```

---

## 1. Drizzle in a route → service + repository

❌
```ts
app.post('/orders/:id/sync', { schema: { params: IdParams } }, async (req) => {
  const { customerId } = await getContext(container, req);
  const [order] = await container.db
    .select()
    .from(t.orders)
    .where(and(eq(t.orders.customerId, customerId), eq(t.orders.id, req.params.id)));
  if (!order) throw new NotFoundError('Order not found');

  const gateway = await container.payments();
  const payments = await gateway.listPayments(order.id);
  for (const payment of payments) {
    await container.db.insert(t.payments).values({ /* … */ }).onConflictDoUpdate({ /* … */ });
  }
  await container.db.update(t.orders).set({ lastSyncedAt: new Date() }).where(eq(t.orders.id, order.id));
  // …
});
```
Presentation reaches two rings down (infrastructure) and orchestrates the use case itself.

✅
```ts
// routes.ts — handler only parses, delegates, returns
app.post('/orders/:id/sync', { schema: { params: IdParams } }, async (req) => {
  const { customerId } = await getContext(app.container, req);
  return service.syncPayments(customerId, req.params.id);
});

// service.ts — use case in domain terms (Payment is a shared contract type)
async syncPayments(customerId: string, orderId: string) {
  const order = await this.deps.orders.getById(customerId, orderId);
  if (!order) throw new NotFoundError('Order not found');
  const payments = await (await this.deps.payments()).listPayments(order.id);
  await this.deps.paymentStore.replacePayments(customerId, order.id, payments); // one repository method, one transaction
  return { synced: payments.length };
}
```
File split: routes → service → repository. Wiring: see §2.

---

## 2. `Container` as service locator → narrow deps, wired once

❌
```ts
export class OrderService {
  private orders: OrderRepository;
  constructor(private container: Container) {
    this.orders = new OrderRepository(container.db);   // service builds its own infrastructure
  }
// routes.ts
  const service = new OrderService(app.container);
```
The real dependency list (`db`, `jobs`, `mail`) is hidden. Tests must fake the whole container:
```ts
const service = new CustomerService({ db } as unknown as Container);
```

✅
```ts
// service.ts — application declares what it needs, in domain types
export interface OrdersStore {
  findOpen(customerId: string): Promise<Order | undefined>;
  getById(customerId: string, id: string): Promise<Order | undefined>;
  insert(values: NewOrder): Promise<Order>;
}
export interface OrderServiceDeps {
  orders: OrdersStore;
  jobs: Pick<JobRunner, 'enqueue' | 'register'>;
  mail: MailSender;
}
export class OrderService {
  constructor(private readonly deps: OrderServiceDeps) {}
}

// routes.ts — wiring block: the only Container reads in this module, runs once at registration
export default async function ordersRoutes(appBase: FastifyInstance) {
  const app = appBase.withTypeProvider<ZodTypeProvider>();
  const c = app.container;
  const service = new OrderService({ orders: new OrderRepository(c.db), jobs: c.jobs, mail: c.mail });
  // …handlers call service.* only
}
```
- Secret-backed ports are async and may throw `ConfigError`: inject `payments: () => c.payments()`, `exchangeRates: (currency) => c.exchangeRates(currency)`, not the resolved client.
- A repository shared across modules comes from its `Container` getter in the wiring block (`c.customerRepo`), never from `import { CustomerRepository } from '../customers/repository.js'` inside another module.
- `Pick<Container, 'mail' | 'jobs'>` is only a migration step when you are already reworking an **existing** service's constructor. New services take the explicit deps object above.

### 2b. Adding a method to a service that already takes `Container`

❌ growing the locator
```ts
async syncRefunds(customerId: string, orderId: string) {
  const gateway = await this.container.payments();                    // new hidden dependency
  await new RefundsRepository(this.container.db).replaceAll(/* … */); // new `new` inside the service
}
```

✅ — the new method gets narrow deps; the existing constructor stays as it is
```ts
export interface RefundSyncDeps { orders: OrdersStore; refunds: RefundsStore; payments: () => Promise<PaymentGateway> }

export class OrderService {
  constructor(private container: Container, private refundSync?: RefundSyncDeps) { /* existing body unchanged */ }

  async syncRefunds(customerId: string, orderId: string) {
    if (!this.refundSync) throw new ConfigError('refund sync is not wired');
    const { orders, refunds, payments } = this.refundSync;   // only these; no this.container reads
    // …
  }
}

// routes.ts wiring block
const service = new OrderService(c, {
  orders: new OrderRepository(c.db), refunds: new RefundsRepository(c.db), payments: () => c.payments(),
});
```
Equally fine: a sibling class (`RefundSyncService`) with narrow deps, wired in the same block. Either way the new method is testable with fakes and no `Container` cast.

---

## 3. Row types as the domain model → mapping inside the repository

❌ — the repository exports its row type and returns it to the service
```ts
export type OrderRow = typeof t.orders.$inferSelect;
  async list(customerId: string): Promise<OrderRow[]> {
```
❌ — so a pure domain file depends on the DB schema
```ts
import * as t from '../../db/schema.js';
/** Map a persisted order row to the API `Order` DTO. */
export function toOrderDto(row: typeof t.orders.$inferSelect): Order {
```
❌ — application signature typed by a table
```ts
import * as schema from '../../db/schema.js';
async shipOrder(
  customerId: string,
  payment: PaymentRow,
  order: typeof schema.orders.$inferSelect,
```
Add a column or rename one and the domain, the use case and the DTO all change with the schema.

✅
```ts
// repository.ts — the row type and its mapper stay here
type OrderRow = typeof t.orders.$inferSelect;          // not exported
function toOrder(row: OrderRow): Order { /* field mapping */ }

export class OrderRepository implements OrdersStore {
  async getById(customerId: string, id: string): Promise<Order | undefined> {
    const [row] = await this.db.select().from(t.orders).where(/* … */);
    return row ? toOrder(row) : undefined;
  }
}
```
- Domain type choice (pragmatic): reuse the shared contract (`Order`, `Customer`) when it fits; otherwise declare a small module type in `types.ts` or at the top of `service.ts`. No rich entities required.
- A helper that needs a "row-like" input declares its own interface, for example `interface SettingsRow { key: string; value: unknown }`, with no schema import.

---

## 4. Manual `parse` in the handler → schema-first route

❌
```ts
app.post(
  '/orders/:id/refund',
  { schema: { params: IdParams }, config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
  async (req) => {
  const { customerId } = await getContext(container, req);
  const body = RefundRequest.parse(req.body ?? {});
```

✅ for **new** routes
```ts
app.post(
  '/orders/:id/refund',
  { schema: { params: IdParams, body: RefundRequest.default({}) }, config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
  async (req) => {
    const { customerId } = await getContext(app.container, req);
    return service.refund(customerId, req.params.id, req.body, req.log); // service sees only its Logger type
  },
);
```

---

## 5. Application imports a concrete adapter → pure code moves inward

❌
```ts
import type { Container } from '../../container.js';
import { parsePriceList } from '../../adapters/payments/price-list-parser.js';
import * as schema from '../../db/schema.js';
export async function loadPriceList(
  container: Container,
  customers: CustomerRepository,
  customerId: string,
  order: OrderRow,
  customerRow: typeof schema.customers.$inferSelect,
): Promise<PriceList> {
```
Three outward edges in one file: the container, a concrete adapter folder, the DB schema.

✅
```ts
// src/price-list.ts — parsePriceList has no I/O, so it is domain code living in the wrong folder.
// It moves to a pure file outside modules/ that imports nothing (a kernel file, usable from any ring).
// The use case and the adapter both import it from there; an adapter never imports from a module.

// application: the use case
import { parsePriceList } from '../../price-list.js';
export async function loadPriceList(
  deps: { gateway: PaymentGateway; orderLines: OrderLinesStore },
  order: OrderRef,                   // domain type: { id, total }
  customer: CustomerRef,             // from ports.ts
): Promise<PriceList> { /* … */ }
```

---

## 6. SDK in a service → port method in domain terms

❌
```ts
import { StripeClient } from 'stripe';
export class RefundsService {
  async sync(order: OrderRow) {
    const stripe = new StripeClient({ auth: process.env.PAYMENTS_TOKEN });
    const { data } = await stripe.refunds.list({ order: order.id });
    await this.container.db.insert(t.refunds).values(/* … */);
  }
}
```
Five High findings: SDK in the application ring, a secret read outside the secrets port, SDK types (`data`) in the use case, Drizzle in the service, `this.container` as a service locator. The row type `OrderRow` in the signature is a sixth (checklist 1).

✅ (three short edits)
```ts
// 1. src/ports.ts — port, domain types only
export interface PaymentGateway {
  // …existing methods
  listRefunds(orderId: string): Promise<{ id: string; amount: number }[]>;
}

// 2. src/adapters/payments/stripe.ts — SDK, retry/timeout and mapping stay here
async listRefunds(orderId: string) {
  return withRetry(() =>
    withTimeout(
      (async () => {
        const res = await this.stripe.refunds.list({ order: orderId });
        return res.data.map((r) => ({ id: r.id, amount: r.amount })); // SDK type ends here
      })(),
      TIMEOUT,
    ),
  );
}

// 3. src/adapters/fakes.ts — FakePaymentGateway gets a canned listRefunds()

// service.ts
async syncRefunds(customerId: string, orderId: string) {
  const order = await this.deps.orders.getById(customerId, orderId);
  if (!order) throw new NotFoundError('Order not found');
  const refunds = await (await this.deps.payments()).listRefunds(order.id);
  await this.deps.refunds.replaceAll(order.id, refunds);
}
```

---

## 7. Non-atomic multi-statement write → one repository method with a transaction

❌ — in a route, and not atomic: a failure after the `delete` leaves the order with no lines
```ts
const gateway = await container.payments();
const detail = await gateway.getOrderDetail(order.id);
await container.db.delete(t.orderLines).where(eq(t.orderLines.orderId, order.id));
if (detail.lines.length > 0) {
  await container.db.insert(t.orderLines).values(detail.lines.map(/* … */));
}
await container.db.delete(t.orderDiscounts).where(eq(t.orderDiscounts.orderId, order.id));
// … insert discounts, update orders
```

✅ — the repository owns the transaction [S20]
```ts
// repository.ts
async replaceLines(orderId: string, detail: OrderDetail): Promise<void> {
  await this.db.transaction(async (tx) => {
    await tx.delete(t.orderLines).where(eq(t.orderLines.orderId, orderId));
    if (detail.lines.length > 0) await tx.insert(t.orderLines).values(detail.lines.map(toOrderLineRow(orderId)));
    await tx.delete(t.orderDiscounts).where(eq(t.orderDiscounts.orderId, orderId));
    // … discounts, orders update
  });
}
```
When one use case must commit writes of **several** repositories together, add a port instead of passing `tx` through the service [S8]:
```ts
// application declares it
export interface UnitOfWork {
  withTransaction<T>(fn: (stores: { payments: PaymentsStore; customers: CustomersStore }) => Promise<T>): Promise<T>;
}
// infrastructure implements it with db.transaction and tx-bound repositories; tests use a pass-through fake
```

---

## 8. Service test through a fake container → fakes of its ports

❌
```ts
const service = new CustomerService({ db } as unknown as Container);

function makeContainer(mail: MailSender): Container {
  return { mail, payments: async () => ({ /* … */ }), clock: { /* … */ } } as unknown as Container;
}
```
The cast hides which deps are used; a new `this.container.x` in the service compiles and fails only at runtime. A pure use-case test now needs Postgres.

✅
```ts
import type { Order } from '../src/contracts/order.js';
import { FakeMailSender } from '../src/adapters/fakes.js';

const order: Order = { id: 'o1', customerId: 'c1', total: 1250 };
const enqueued: unknown[] = [];
const service = new OrderService({
  orders: {                                                  // in-memory store, no Postgres
    findOpen: async () => undefined,
    getById: async () => undefined,
    insert: async (v) => ({ ...order, customerId: v.customerId, total: v.total }),
  },
  jobs: {
    enqueue: async (_customerId, _kind, p) => { enqueued.push(p); return { id: 'j1', done: Promise.resolve() }; },
    register: () => {},
  },
  mail: new FakeMailSender(),
});
await service.add('c1', 1250);
expect(enqueued).toHaveLength(1);
```
Test the repository against a real database, and the route through the in-process server.
