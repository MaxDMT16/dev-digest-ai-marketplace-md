import { cancel, type Order, type OrderRepository } from "../domain/order.js";

export class OrderNotFoundError extends Error {}

export async function cancelOrder(orders: OrderRepository, customerId: string, orderId: string): Promise<Order> {
  const order = await orders.findById(orderId);
  // Another customer's order looks the same as a missing one.
  if (!order || order.customerId !== customerId) throw new OrderNotFoundError(orderId);
  const cancelled = cancel(order);
  await orders.save(cancelled);
  return cancelled;
}
