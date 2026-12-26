import type { FastifyRequest } from "fastify";

export interface SignedInUser {
  customerId: string;
}

/** Maps a bearer token to a customer. Every token belongs to exactly one customer. */
export type TokenLookup = (token: string) => SignedInUser | null;

export function authenticate(request: FastifyRequest, lookup: TokenLookup): SignedInUser | null {
  const [scheme, token] = (request.headers.authorization ?? "").split(" ");
  return scheme === "Bearer" && token ? lookup(token) : null;
}
