import type { FastifyInstance } from "fastify";
import { cancelOrder, OrderNotFoundError } from "../application/cancel-order.js";
import { listOrders } from "../application/list-orders.js";
import { ORDER_STATUSES, OrderNotCancellableError, type OrderRepository, type OrderStatus } from "../domain/order.js";
import { authenticate, type TokenLookup } from "./auth.js";

const isStatus = (value: string): value is OrderStatus => (ORDER_STATUSES as readonly string[]).includes(value);

export function registerOrderRoutes(app: FastifyInstance, orders: OrderRepository, lookup: TokenLookup): void {
  app.get<{ Querystring: { status?: string } }>("/orders", async (request, reply) => {
    const user = authenticate(request, lookup);
    if (!user) return reply.code(401).send({ error: "unauthorized" });
    const { status } = request.query;
    if (status !== undefined && !isStatus(status)) return reply.code(400).send({ error: "invalid_status" });
    return listOrders(orders, { customerId: user.customerId, status });
  });

  app.post<{ Params: { id: string } }>("/orders/:id/cancel", async (request, reply) => {
    const user = authenticate(request, lookup);
    if (!user) return reply.code(401).send({ error: "unauthorized" });
    try {
      return await cancelOrder(orders, user.customerId, request.params.id);
    } catch (error) {
      if (error instanceof OrderNotFoundError) return reply.code(404).send({ error: "order_not_found" });
      if (error instanceof OrderNotCancellableError) return reply.code(409).send({ error: "order_not_cancellable" });
      throw error;
    }
  });
}
