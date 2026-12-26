export const ORDER_STATUSES = ["pending", "paid", "shipped", "cancelled"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export interface Order {
  id: string;
  customerId: string;
  status: OrderStatus;
  totalCents: number;
  note: string | null; // free text typed by the customer
  createdAt: Date;
}

export interface OrderFilter {
  customerId: string;
  status?: OrderStatus;
}

export interface OrderRepository {
  /** Newest first. */
  list(filter: OrderFilter, page: { limit: number; offset: number }): Promise<Order[]>;
  findById(id: string): Promise<Order | null>;
  save(order: Order): Promise<void>;
}

export class OrderNotCancellableError extends Error {}

export function cancel(order: Order): Order {
  if (order.status === "shipped") throw new OrderNotCancellableError(order.id);
  return { ...order, status: "cancelled" };
}
