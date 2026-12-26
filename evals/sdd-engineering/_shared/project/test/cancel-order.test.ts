import { expect, test } from "vitest";
import { cancelOrder } from "../src/application/cancel-order.js";
import { OrderNotCancellableError, type Order } from "../src/domain/order.js";
import { InMemoryOrderRepository } from "../src/infrastructure/in-memory-order-repository.js";

const order = (status: Order["status"]): Order => ({
  id: "o1",
  customerId: "c1",
  status,
  totalCents: 1000,
  note: null,
  createdAt: new Date(2026, 0, 1),
});

test("cancels a paid order", async () => {
  const result = await cancelOrder(new InMemoryOrderRepository([order("paid")]), "c1", "o1");
  expect(result.status).toBe("cancelled");
});

test("does not cancel a shipped order", async () => {
  const orders = new InMemoryOrderRepository([order("shipped")]);
  await expect(cancelOrder(orders, "c1", "o1")).rejects.toBeInstanceOf(OrderNotCancellableError);
});
