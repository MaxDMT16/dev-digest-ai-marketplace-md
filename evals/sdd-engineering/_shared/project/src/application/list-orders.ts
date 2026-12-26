import type { Order, OrderRepository, OrderStatus } from "../domain/order.js";

export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

export interface ListOrdersInput {
  customerId: string;
  status?: OrderStatus;
  limit?: number;
  offset?: number;
}

export function listOrders(orders: OrderRepository, input: ListOrdersInput): Promise<Order[]> {
  const limit = Math.min(input.limit ?? DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE);
  return orders.list({ customerId: input.customerId, status: input.status }, { limit, offset: input.offset ?? 0 });
}
