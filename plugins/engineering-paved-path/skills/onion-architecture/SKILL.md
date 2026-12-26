---
name: onion-architecture
description: Use when adding or changing backend code in a layered TypeScript service (new route, service, repository, adapter, port, database query, external integration), or when reviewing backend code for layering, dependency direction, or where logic belongs.
---

# Onion Architecture

Dependency-direction rules for a backend. `[S#]` = source in [README.md](README.md); ❌ → ✅ pairs are in [examples.md](examples.md). This skill only decides *where* a line goes and *what it may import*. If the project uses Fastify, Drizzle or Zod, their APIs are covered by `engineering-paved-path:fastify-best-practices`, `engineering-paved-path:drizzle-orm-patterns` and `engineering-paved-path:zod`; TypeScript by `engineering-paved-path:typescript-expert`.

## Precedence: read first

1. **Project rules win.** `docs/architecture.md`, `AGENTS.md` and `CLAUDE.md` override this skill. If they describe another architecture, follow them and stop using this skill.
2. **Then the local convention** for names and file split. File names below, such as `routes.ts`, are examples. Map the rings to the names the project uses, and do not rename files to fit this skill.
3. **Then the rules below.** Dependency and security rules beat neighbouring code: where existing code breaks one, the lines you add still follow it. Names, file split and style follow the neighbouring code; say so when that differs from this skill.
4. **Change only what the task needs.** Do not refactor other modules.

## The Dependency Rule

Source dependencies point **inward only** [S4][S11][S1]. An inner ring never names anything from an outer ring: no import, no type, no class name. The inner ring **declares an interface (port)**; an outer ring implements it; the composition root plugs it in [S1][S2][S6]. The core must compile and be tested without infrastructure [S3].

**Violating the letter is violating the spirit.** An `import type` of the database schema, a container parameter "for now", a row type that "happens to match the DTO": each is a dependency on an outer ring.

## Rings

| Ring (inner → outer) | Typical files | May import |
|---|---|---|
| **Domain** | pure rules, calculations, constants, contracts and their inferred types | other domain files, a pure validation library |
| **Ports** | interfaces for stores and external services | domain only; signatures use domain types, never SDK or row types [S7] |
| **Application** | `service.ts`, use cases | domain, ports |
| **Infrastructure** | `repository.ts`, adapters, database schema, job runners | inner rings, ORM, SDKs, file system; implements ports and maps rows or SDK payloads to domain types |
| **Presentation** | `routes.ts` handlers, request context | services, contracts, error types |
| **Composition root** | application entry point, container, wiring block of a module | everything; the only code that creates repositories and adapters |

Small kernel files that import nothing, such as error classes or retry helpers, may be used from any ring.

## Forbidden imports: each one is a High finding

| Import | Allowed only in |
|---|---|
| web framework types (`FastifyRequest`, `FastifyReply`) | presentation, composition root |
| ORM, database schema, row types (`$inferSelect`) | infrastructure |
| SDKs of external services | adapters |
| the DI container (value or type) | composition root and wiring blocks |
| concrete adapter classes or functions | composition root, tests |
| application modules, from an adapter | nowhere |
| another module's service, repository or constants | nowhere; use a port or the module's public interface [S7][S17] |
| I/O of any kind in the domain | nowhere |

## Practices

**Presentation** [S15][S16][S17]
- A handler reads the request input and the caller's identity, calls one service method and returns. No business branching and no queries.
- Validate with the framework's schema or validation middleware. If it has none, parse once at the top of the handler.
- Request and reply objects never enter a service; pass plain values.
- Services report failures as application errors. The presentation layer turns them into responses, using the framework's mechanism.

**Repositories** [S9][S14][S20]
- Queries live only in repositories. Row types stay inside; public methods take and return domain types. The mapper lives in the repository [S4].
- An atomic write of several statements is **one repository method** with a transaction [S20]. A use case that spans repositories gets a `withTransaction` port [S8]. The transaction object never passes through a service.

**Boundaries** [S23][S24]
- Parse once at each edge, then trust the type: HTTP input, third-party payloads, environment, JSON columns.
- A pure validation library is fine in the domain. Do not validate parsed values again inside the core.

**DI and wiring** [S2][S3]
- A service gets **narrow, explicit dependencies** through its constructor. Passing the whole container is a **service locator**: hidden dependencies and casts in tests.
- When you extend a service that already takes the container, do not add new reads from it. Give the new method its own narrow dependencies (examples §2b).
- A service never creates its repository or an adapter. The wiring block does.
- Dependencies that need a secret may be async and may fail: inject a function that returns them.
- The store interface is declared next to the service that needs it, in domain types.

**External services** [S7][S12]
- A new capability is a port method in domain terms, an implementation in the adapter, and a fake for tests.
- Retries, timeouts and mapping of SDK types and errors live in the adapter. Tokens never leave it.
- Read secrets through the project's configuration or secrets port; if there is none, read the environment in the composition root and pass values in. Never read `process.env` in a module.

**Tests by ring.** Domain: plain unit tests without mocks. Application: the service with fakes of its ports and in-memory stores, no casts. Infrastructure and routes: integration tests against the real database or an in-process server.

## Where does X go

| New … | Goes in |
|---|---|
| Endpoint | handler and contract |
| Use case, orchestration | service method; it does not need a route |
| Query, row mapping, transaction | repository |
| Pure rule, calculation, DTO shaping | domain file of the module |
| Literal or limit | constants of the module |
| Call to an external service | port, adapter and fake |
| Something other modules need | public interface of the module |
| Job handler | registered in the wiring block; its body calls a service |
| Environment variable | the project's configuration schema; if there is none, the composition root |

## Red flags: stop

| Thought | Reality |
|---|---|
| "One query, I'll move it to a repository later." | Later does not come. Repository now. |
| "The neighbouring module does it this way." | Neighbour style never overrides the Dependency Rule. |
| "Passing the whole container is simpler." | Service locator. Name the two or three dependencies. |
| "The service already has the container, one more read is free." | That grows the locator (examples §2b). |
| "The row type matches the domain shape anyway." | Until a column changes. Map in the repository. |
| "It's only `import type`, erased at runtime." | The inner ring still knows the outer one. |
| "A port method is overkill; call the SDK here." | Port, adapter and fake are three short edits and keep tests hermetic. |
| "It's a convention nit." | An outward dependency is a design defect: **High**. |

## Review checklist

Items 1–5 are **High** (Dependency Rule broken), 6–9 are **Medium**. Report each as `file:line — ring A → ring B — fix (examples.md §N)`.

1. ORM, schema, row types or a transaction object outside infrastructure?
2. An SDK, `process.env` or a token outside adapters, configuration and the composition root?
3. A service takes the container or creates its own repository or adapter? Name it: **service locator**.
4. Repository or port signatures leak row or SDK types?
5. The domain gains I/O; an adapter imports a module; a module imports another module's internals?
6. Route thin, with input validated once at the edge?
7. Service wired from outside, tests use fakes without casts?
8. Multi-statement writes atomic?
9. New external capability has a port, an adapter with timeout and retry, and a fake?
