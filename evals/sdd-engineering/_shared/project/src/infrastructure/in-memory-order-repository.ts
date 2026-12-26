import type { Order, OrderFilter, OrderRepository } from "../domain/order.js";

export class InMemoryOrderRepository implements OrderRepository {
  private readonly orders = new Map<string, Order>();

  constructor(initial: Order[] = []) {
    for (const order of initial) this.orders.set(order.id, order);
  }

  async list(filter: OrderFilter, page: { limit: number; offset: number }): Promise<Order[]> {
    return [...this.orders.values()]
      .filter((o) => o.customerId === filter.customerId && (!filter.status || o.status === filter.status))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(page.offset, page.offset + page.limit);
  }

  async findById(id: string): Promise<Order | null> {
    return this.orders.get(id) ?? null;
  }

  async save(order: Order): Promise<void> {
    this.orders.set(order.id, order);
  }
}
