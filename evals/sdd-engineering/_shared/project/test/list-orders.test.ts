import { expect, test } from "vitest";
import { DEFAULT_PAGE_SIZE, listOrders } from "../src/application/list-orders.js";
import type { Order } from "../src/domain/order.js";
import { InMemoryOrderRepository } from "../src/infrastructure/in-memory-order-repository.js";

const order = (n: number, customerId = "c1"): Order => ({
  id: `${customerId}-${n}`,
  customerId,
  status: "paid",
  totalCents: 1000,
  note: null,
  createdAt: new Date(2026, 0, 1, 0, n),
});

test("returns one page of the customer's orders, newest first", async () => {
  const mine = Array.from({ length: 30 }, (_, n) => order(n));
  const result = await listOrders(new InMemoryOrderRepository([...mine, order(99, "c2")]), { customerId: "c1" });
  expect(DEFAULT_PAGE_SIZE).toBe(20);
  expect(result).toHaveLength(20);
  expect(result[0]?.id).toBe("c1-29");
});
