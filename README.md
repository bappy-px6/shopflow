# ShopFlow

An e-commerce backend built as a **modular monolith** to practice backend architecture and process.
Stack: TypeScript (native ESM), NestJS 12, PostgreSQL, Redis.

## Run it

```bash
docker compose up -d          # Postgres + Redis
cp .env.example .env          # set JWT_SECRET to something long and random
npm install
npm run start:dev             # or: npm run build && node --env-file=.env dist/main.js
npm test
```

Check it's alive: `GET http://localhost:3000/health` (verifies Postgres and Redis).

## Architecture

```
src/
  config/        env validation (app refuses to boot on bad config)
  infra/         shared technical plumbing (Redis). No business logic.
  modules/
    users/       owns the User table. Exposes UsersService only.
    auth/        register/login, JWT, @Auth(Role) guard. Depends on users.
    catalog/     products, pagination, Redis cache-aside. Exposes CatalogService.
    health/      liveness/readiness
```

### Module rules (the part that matters)

1. **A module's database tables belong to it alone.** No other module imports its entities or repositories.
2. **Cross-module calls go through the exported service**, never around it. `UsersModule` exports `UsersService` and nothing else.
3. **Dependencies point one way.** `auth -> users`. Later: `orders -> catalog`, `payments -> orders`. If two modules need each other, you have a design problem, so extract a third module or use events.
4. **No cross-module foreign keys in code.** Reference other modules' data by ID. This keeps a future service split cheap.

If you hold these rules, splitting a module into its own service later is mostly moving files and replacing a method call with a network call.

### Decisions already made (and why)

| Decision | Why |
|---|---|
| Money as integer cents | Floats can't represent decimals exactly. |
| Same error for bad email and bad password | Don't reveal which accounts exist. |
| Password max length 72 | bcrypt ignores bytes past 72. |
| DTO `whitelist` + `forbidNonWhitelisted` | Rejects fields like `isAdmin` (mass assignment). |
| Cache-aside with swallowed Redis errors | Cache is an optimization. Redis outage must not take the API down. |
| Invalidate cache on write | Avoids stale reads for the whole TTL. |
| Env validation at boot | Fail at deploy time, not at the first request. |

### Known shortcuts (fix these on purpose)

- `synchronize: true` auto-alters the schema. **Replace with migrations before Phase 2.** It's unsafe in production.
- No rate limiting on `/auth/*`.
- No refresh tokens or logout. JWTs are valid until expiry.
- Admins are created by editing the DB. Add a seed script.
- Tests are unit-only. Add e2e tests against real Postgres/Redis (Testcontainers or the compose services).

## Roadmap

Each phase introduces one new hard problem. Do them in order.

**Phase 1 - Foundation (done):** modules, auth, roles, validation, cache-aside, health.

**Phase 2 - Data discipline**
- TypeORM migrations; remove `synchronize`.
- Seed script (admin user, sample products).
- e2e tests with a real database.
- Structured logging with request IDs (`pino`), global exception filter with a consistent error shape.

**Phase 3 - Orders and consistency** *(the core lesson)*
- `cart` and `orders` modules.
- Create an order inside **one DB transaction**: check stock, decrement stock, insert order and items.
- Prevent overselling under concurrency (`SELECT ... FOR UPDATE` or an atomic conditional `UPDATE`). Write a test that fires 50 parallel orders at 10 units of stock.
- Price snapshots: copy price onto the order item so later price changes don't rewrite history.
- Order state machine: `pending -> paid -> shipped -> delivered`, `cancelled`. Illegal transitions throw.

**Phase 4 - Payments and idempotency**
- `payments` module with a fake provider behind an interface.
- `Idempotency-Key` header so a retried request never charges twice.
- Webhook endpoint with signature verification and dedupe.

**Phase 5 - Async work**
- BullMQ on Redis: order confirmation emails, stock-release for unpaid orders after N minutes.
- Retries with backoff, dead-letter handling.
- Transactional outbox pattern so "order saved" and "event published" can't diverge.

**Phase 6 - Performance and operations**
- Rate limiting, pagination via cursors, DB indexes verified with `EXPLAIN ANALYZE`.
- Metrics (Prometheus), tracing (OpenTelemetry), a load test (k6) to find your real bottleneck.
- Dockerfile (multi-stage), CI pipeline (typecheck, test, build), graceful shutdown under load.

**Phase 7 - Decide about splitting**
- Pick the one module with a genuinely different scaling or ownership profile and extract it behind an HTTP or message interface. If it's painful, find out which module rule you broke.
# shopflow
