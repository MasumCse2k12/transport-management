# Ayon Transport — Architecture, DB & System Design

> **অয়ন ট্রান্সপোর্ট** · Maliat Bazar, Tularampur, Narail Sadar · Proprietor: Raju Adhikari
> Business: renting small and medium pickups (ছোট-মাঝারি পিকআপ ভাড়া) to move goods.

---

## 1. Problem and goals

Today the business runs on phone calls and WhatsApp. Customers don't know the price until they call. The owner keeps
bookings in his head or a notebook, which leads to double-bookings, forgotten advances and no revenue overview.

| Goal | How the system addresses it |
|---|---|
| Customers can book without calling | Mobile-first booking form with a **live fare estimate** |
| No double-booking of a truck | **PostgreSQL exclusion constraint** on (vehicle, time range) |
| Track bookings and payments | Booking state machine + audit history; bKash TrxID verification queue |
| Works on cheap Android phones and slow 3G/4G | Bangla-first UI, ~105 KB gzipped JS for public pages, admin code-split |
| Owner manages it from his phone | Admin panel with a bottom tab bar and card layouts on mobile |
| Low running cost | One small VPS (2 vCPU / 2–4 GB) runs everything with Docker Compose |

### Non-functional targets
- p95 API latency < 200 ms; public pages usable on 3G.
- Expected load is tiny (tens of bookings/day), but the design scales to multiple branches (see §9).
- Security: admin behind JWT; customer data accessible only with **booking code + phone**; rate limiting.

---

## 2. High-level architecture

```mermaid
flowchart LR
  subgraph Client
    C[Customer<br/>mobile browser]
    O[Owner / Manager<br/>admin panel]
  end

  subgraph VPS["VPS"]
    N[Nginx container<br/>static SPA + /api reverse proxy]
    B[Spring Boot 4 API container<br/>Java 25, virtual threads]
    P[(PostgreSQL 17<br/>installed on host)]
    R[(Redis 8<br/>installed on host)]
  end

  SMS[[SMS gateway<br/>SSL Wireless / BulkSMSBD]]
  WA[[WhatsApp / tel: links]]

  C -- HTTPS --> N
  O -- HTTPS --> N
  N -- /api --> B
  B -- JPA / Flyway --> P
  B -- cache, rate-limit --> R
  B -. async after commit .-> SMS
  C -. click-to-chat .-> WA
```

**Style:** a **modular monolith**, split by feature (not by layer). One deployable keeps operations simple for a
one-truck-owner business. The module boundaries are clean enough to split into services later if that is ever needed.

```
backend/src/main/java/com/ayontransport/
├── auth/          AdminUser, JWT login, bootstrap owner account
├── booking/       Booking aggregate, state machine, history, domain events  ← core
├── customer/      Customer (identified by phone)
├── vehicle/       Fleet CRUD + cached public list
├── driver/        Driver CRUD
├── pricing/       PricingRule, FareCalculator (pure), fare estimate
├── payment/       Cash / bKash / Nagad payments + verification
├── notification/  SmsGateway port + after-commit async listener
├── dashboard/     Aggregated stats (Redis-cached)
├── common/        Sealed exceptions, ProblemDetail handler, RateLimiter, PageResponse
└── config/        Security (JWT), cache/async, typed @ConfigurationProperties
```

Frontend:
```
frontend/src/
├── lib/         api client (ProblemDetail-aware), auth context, i18n (bn/en), formatters, types
├── components/  PublicLayout (sticky Call/WhatsApp bar on mobile), UI kit
└── pages/       Home, Book (live estimate), Track (+ bKash submission)
    └── admin/   Dashboard, Bookings (cards on mobile, table on desktop), BookingDetail,
                 Payments queue, Fleet (vehicles + drivers), Pricing — lazy-loaded
```

---

## 3. Tech stack and why

| Layer | Choice | Reason |
|---|---|---|
| Language | **Java 25 (LTS)** | Records, sealed types, pattern matching, virtual threads, compact object headers |
| Framework | **Spring Boot 4.2** | Jakarta EE 11, Hibernate 7, Jackson 3, modular starters |
| Build | **Gradle 9.6 (Kotlin DSL)** + wrapper | Toolchain pins JDK 25 |
| DB | **PostgreSQL 17** | `btree_gist` exclusion constraints, partial unique indexes, `timestamptz` |
| Migrations | **Flyway** | Versioned SQL. Hibernate only *validates* the schema |
| Cache / limits | **Redis 8** | Spring Cache, fixed-window rate limiting |
| Auth | Spring Security **OAuth2 Resource Server** with HS256 JWT | No extra JWT library; stateless |
| API docs | springdoc-openapi 3 | `/swagger-ui.html` |
| Web | **React 19 + TypeScript + Vite 8** | Fast builds, small bundles |
| Styling | **Tailwind CSS 4** | Mobile-first utilities, custom brand theme taken from the business card colours |
| Data fetching | TanStack Query 5 | Caching, retries, polling for the dashboard |
| Routing | React Router 7 | Lazy admin routes |

### Java 25 features used (and where)
| Feature | Where |
|---|---|
| Records (DTOs, config, events) | `*Dtos.java`, `AppProperties`, `BookingEvent` |
| Sealed classes and interfaces | `AppException` (exhaustive `switch` with no `default`), `BookingEvent` |
| Pattern matching for `switch`, **record deconstruction patterns**, guards (`when`) | `BookingNotificationListener` |
| Unnamed variables `_` (JEP 456) | `AppException.status()`, notification patterns |
| Virtual threads (`spring.threads.virtual.enabled`) | Every HTTP request and `@Async` task |
| Compact canonical constructors for validation and defaults | `AppProperties.Jwt`, `CreateBookingRequest` |
| Compact object headers (JEP 519) | `-XX:+UseCompactObjectHeaders` in the Dockerfile (smaller heap on a small VPS) |
| `Stream.toList()`, text blocks, `String.formatted` | JPQL queries, SMS templates |

---

## 4. Domain model and booking lifecycle

```mermaid
stateDiagram-v2
  [*] --> PENDING: customer submits
  PENDING --> CONFIRMED: owner confirms (+ agreed fare)
  PENDING --> CANCELLED
  CONFIRMED --> ASSIGNED: vehicle + driver assigned
  CONFIRMED --> CANCELLED
  ASSIGNED --> CONFIRMED: un-assign
  ASSIGNED --> IN_PROGRESS: trip started
  ASSIGNED --> CANCELLED
  IN_PROGRESS --> COMPLETED: final fare recorded
  COMPLETED --> [*]
  CANCELLED --> [*]
```

- Transitions are defined in one place, `BookingStatus.allowedNext()`, and covered by unit tests.
- `Booking.transitionTo()` is the **only** way to change status, so every change writes a `booking_status_history` row.
- Customers can cancel online only while the booking is `PENDING` or `CONFIRMED`.
- `@Version` optimistic locking stops two admins from making conflicting edits (the second gets a 409).

### Fare formula (`FareCalculator`, pure and unit-tested)
```
total = ceil10( max(minimumFare, baseFare + km × perKmRate + loaders × labourCharge) )
tripDuration = max(2h, ceil(2 × km / 25 km/h) + 1h)     // round trip + loading; blocks the truck's calendar
```
The owner can edit every rate per vehicle type from **Admin → Pricing**. The estimate is advisory; the owner sets the
`final_fare` on confirm or complete.

---

## 5. Database design

```mermaid
erDiagram
  customers ||--o{ bookings : places
  pricing_rules ||--o{ vehicles : "categorises"
  pricing_rules ||--o{ bookings : "requested type"
  vehicles ||--o{ bookings : "assigned to"
  drivers ||--o{ bookings : drives
  bookings ||--o{ booking_status_history : audit
  bookings ||--o{ payments : "paid by"

  customers { bigint id PK
    varchar full_name
    varchar phone UK
    varchar address }
  pricing_rules { bigint id PK
    varchar vehicle_type UK
    numeric base_fare
    numeric per_km_rate
    numeric per_hour_wait
    numeric minimum_fare
    numeric labour_charge }
  vehicles { bigint id PK
    varchar registration_no UK
    varchar vehicle_type FK
    varchar model
    int capacity_kg
    varchar status }
  drivers { bigint id PK
    varchar full_name
    varchar phone UK
    varchar license_no UK
    bool active }
  bookings { bigint id PK
    varchar booking_code UK
    bigint customer_id FK
    varchar vehicle_type FK
    bigint vehicle_id FK
    bigint driver_id FK
    timestamptz scheduled_at
    timestamptz estimated_end_at
    numeric estimated_fare
    numeric final_fare
    varchar status
    bigint version }
  booking_status_history { bigint id PK
    bigint booking_id FK
    varchar from_status
    varchar to_status
    varchar changed_by
    timestamptz changed_at }
  payments { bigint id PK
    bigint booking_id FK
    varchar method
    numeric amount
    varchar transaction_id
    varchar status }
  admin_users { bigint id PK
    varchar phone UK
    varchar password_hash
    varchar role }
```

Full DDL: `backend/src/main/resources/db/migration/V1__init_schema.sql`.

### Key design decisions
1. **Double-booking prevention in the database, not just in code**
   ```sql
   CONSTRAINT no_vehicle_overlap EXCLUDE USING gist (
       vehicle_id WITH =,
       tstzrange(scheduled_at, estimated_end_at, '[)') WITH &&
   ) WHERE (vehicle_id IS NOT NULL AND status IN ('ASSIGNED','IN_PROGRESS'))
   ```
   This holds even under concurrent requests or across several API instances, where an application-level check
   alone would have a race. The service also runs a pre-check (`vehicleBusy`) so it can return a friendly message.
   The constraint is the final guarantee and is mapped to HTTP 409.
2. **Customers are identified by phone, with no password.** This matches how rural customers work today. The phone
   is verified by OTP (see §9), and tracking needs the verified phone plus the booking code. A wrong code and a wrong phone return the same 404, so no booking data leaks.
3. **Duplicate bKash TrxIDs are rejected** by a partial unique index: `UNIQUE (method, transaction_id) WHERE transaction_id IS NOT NULL`.
4. **Money is `NUMERIC(10,2)`** and `BigDecimal`, never floating point. **Times are `timestamptz`** stored in UTC and shown in `Asia/Dhaka`.
5. **CHECK constraints** mirror the enums and business rules (`estimated_end_at > scheduled_at`, cash needs no TrxID, and so on).
6. **Indexes:** `(status, scheduled_at)` for the admin list and dashboard, `customer_id`, and `payments(status)` for the verification queue.
7. **Payment → booking is a plain FK id** in JPA (not a relation), which keeps the payment module decoupled.

---

## 6. Redis usage

| Key pattern | Purpose | TTL |
|---|---|---|
| `ayon:cache:publicVehicles::*` | Public fleet list (landing page hot path) | 10 min, evicted on fleet change |
| `ayon:cache:pricingRules::*` | Pricing rules (used by every estimate) | 10 min, evicted on pricing change |
| `ayon:cache:dashboard::*` | Admin dashboard aggregates | 10 min, evicted on any booking/payment change |
| `ayon:rl:booking:phone:{phone}` | 5 bookings / hour / phone | 1 h |
| `ayon:rl:booking:ip:{ip}` | 15 bookings / hour / IP | 1 h |
| `ayon:rl:login:{ip}` | 10 login attempts / 15 min | 15 min |

Redis is configured with `allkeys-lru` and a 128 MB cap. Nothing in it is a source of truth, so losing Redis only costs
cache warmth.

---

## 7. Key flows

### 7.1 Customer booking
```mermaid
sequenceDiagram
  actor C as Customer
  participant W as React app
  participant A as API
  participant R as Redis
  participant DB as Postgres
  participant S as SMS (async)

  C->>W: enter phone
  W->>A: POST /api/public/otp/request
  A-->>W: {bypass: true, codeLength: 4}
  C->>W: enter last 4 digits of phone (BYPASS mode)
  W->>A: POST /api/public/otp/verify
  A-->>W: customer JWT (subject = phone)
  C->>W: fill form
  W->>A: POST /api/public/fare-estimate (debounced)
  A->>R: pricingRules cache hit
  A-->>W: breakdown + total
  C->>W: Confirm
  W->>A: POST /api/customer/bookings (Bearer customer JWT)
  A->>R: INCR rate-limit keys (phone, IP)
  A->>DB: upsert customer, insert booking + history (1 tx)
  A-->>W: 201 {bookingCode AYN-XXXXXX, fare, bKash no.}
  A-)S: after commit: "বুকিং গ্রহণ করা হয়েছে" SMS
```

### 7.2 Owner assigns a truck
`POST /api/admin/bookings/{id}/assign` → checks vehicle is AVAILABLE and driver is active → runs the `vehicleBusy` pre-check →
`saveAndFlush`, so the exclusion constraint fires inside the request → publishes `StatusChanged` → the customer gets an SMS
with the driver's name and phone.

### 7.3 bKash payment (manual verification, no merchant API needed)
1. Customer uses bKash **Send Money** to 01730-038838, then submits the TrxID on the Track page.
2. The payment lands in **Admin → Payments** as `PENDING`.
3. The owner checks the bKash app and taps Verify or Reject. Verified amounts count toward revenue and the booking's "paid" total.

> Upgrade path: integrate the bKash Tokenized Checkout API (merchant account) using the same `payments` table with an
> `IPN` callback. The verification queue then becomes automatic.

---

## 8. API reference

All errors are **RFC 9457 `application/problem+json`**: `{status, title, detail, errors?}`.

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/api/public/vehicles` | – | Available fleet (cached) |
| GET | `/api/public/pricing` | – | Pricing per vehicle type (cached) |
| GET | `/api/public/info` | – | bKash / WhatsApp numbers |
| POST | `/api/public/fare-estimate` | – | `{vehicleType, distanceKm, labourCount}` → breakdown |
| POST | `/api/public/otp/request` | – | `{phone}` → `{bypass, codeLength, expiresInSeconds}` (rate-limited) |
| POST | `/api/public/otp/verify` | – | `{phone, code}` → customer session JWT (15 min) |
| POST | `/api/customer/bookings` | Customer | Create booking for the verified phone (rate-limited) |
| GET | `/api/customer/bookings` | Customer | My last 20 bookings |
| POST | `/api/customer/bookings/track` | Customer | `{bookingCode}` → status, timeline, driver, payments |
| POST | `/api/customer/bookings/cancel` | Customer | Cancel (PENDING/CONFIRMED only) |
| POST | `/api/customer/payments` | Customer | Submit bKash/Nagad TrxID |
| POST | `/api/auth/login` | – | `{phone, password}` → JWT (rate-limited) |
| GET | `/api/admin/dashboard` | JWT | Stats + upcoming trips |
| GET | `/api/admin/bookings?status&vehicleType&from&to&q&page&size` | JWT | Search / paginate |
| GET | `/api/admin/bookings/{id}` | JWT | Detail + allowed next actions |
| POST | `/api/admin/bookings/{id}/confirm\|assign\|unassign\|start\|complete\|cancel` | JWT | State transitions |
| POST | `/api/admin/bookings/{id}/payments/cash` | JWT | Record cash |
| GET | `/api/admin/payments/pending` | JWT | Verification queue |
| POST | `/api/admin/payments/{id}/review` | JWT | `{approve: bool}` |
| GET/POST/PUT/PATCH | `/api/admin/vehicles[/{id}[/status]]` | JWT | Fleet CRUD |
| GET/POST/PUT/PATCH | `/api/admin/drivers[/{id}[/active]]` | JWT | Driver CRUD |
| PUT | `/api/admin/pricing/{vehicleType}` | JWT | Update rates |

Interactive docs: `http://localhost:8080/swagger-ui.html`.

---

## 9. Security
- **Admin auth:** BCrypt passwords; a 12-hour HS256 JWT with `roles` claim (`OWNER`/`MANAGER`) mapped to `ROLE_*`; stateless, CSRF off (no cookies).
- **Customer OTP:** customers verify their phone first (`/api/public/otp/*`) and get a 15-minute JWT with role `CUSTOMER`
  and subject = phone. Every `/api/customer/**` call uses the phone from that token, so nobody can book or track with
  someone else's number. Codes live in Redis for 2 minutes, allow 5 wrong attempts and are single-use. Both times are
  configurable (`OTP_CODE_TTL`, `OTP_SESSION_TTL`).
  - **`OTP_MODE=BYPASS` (current, no SMS gateway yet):** the code is the **last `OTP_BYPASS_DIGITS` (4) digits of the
    phone number**. The UI tells the customer this, and the backend logs a warning at startup.
  - **`OTP_MODE=SMS`:** a random 6-digit code is sent through `SmsGateway`. Switch to it once a real gateway is implemented.
- **Abuse:** Redis rate limits on booking and login; Bean Validation with a BD phone regex.
- **Proxy:** Nginx *overwrites* `X-Forwarded-For`, so clients cannot spoof their IP to dodge the rate limit.
- **Ops:** non-root container user; secrets via env vars; change `JWT_SECRET` and `ADMIN_PASSWORD` before going live.
- **TODO before production:** HTTPS (Caddy or certbot), turn off Swagger (`springdoc.swagger-ui.enabled=false`), and nightly `pg_dump` backups to off-site storage.

---

## 10. Deployment and scaling

**Phase 1 (now):** one VPS (around $6–12/month, e.g. a Hetzner or DigitalOcean Singapore region) with PostgreSQL and Redis
installed on the host and the backend and frontend containers on the host network (deployed by Jenkins).

**Phase 2 (growth or more branches):**
```mermaid
flowchart LR
  CDN[Cloudflare CDN<br/>static assets] --> LB[Nginx / LB]
  LB --> A1[API #1]
  LB --> A2[API #2]
  A1 & A2 --> PG[(Postgres primary)]
  PG --> RR[(Read replica<br/>dashboard / reports)]
  A1 & A2 --> RC[(Redis)]
```
- The API is stateless (JWT plus Redis-held state), so it scales horizontally with no code changes.
- Double-booking safety is already guaranteed by Postgres, not by in-memory locks.
- Add a `branch_id` to vehicles and bookings for multi-branch operation.

### Roadmap ideas
- Real SMS gateway implementation of `SmsGateway` (≈ ৳0.25–0.35/SMS in Bangladesh).
- Real SMS gateway → set `OTP_MODE=SMS` (OTP flow and "My bookings" already exist).
- Distance auto-calculation with a maps API (Google Distance Matrix or Barikoi, a BD-local alternative).
- Driver PWA: accept trip, start/complete, live GPS location.
- bKash Tokenized Checkout for automatic payment confirmation.
- Monthly revenue and vehicle-utilisation reports (read replica).
- Testcontainers integration tests (Postgres + Redis) in CI.
