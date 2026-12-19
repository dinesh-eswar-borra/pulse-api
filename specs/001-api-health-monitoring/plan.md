# Implementation Plan: PulseAPI — API Health and Performance Monitoring System

**Branch**: `001-api-health-monitoring` | **Date**: 2026-12-17 | **Spec**: [spec.md](./spec.md)

## Summary

PulseAPI is a modular TypeScript MERN monorepo delivering automated and manual HTTP GET health monitoring for authorized public endpoints, `30-day` MongoDB TTL-backed history, check-weighted fleet and per-endpoint analytics (`Last 24 hours`, `Last 7 days`), strict SSRF/DNS-rebinding defenses, `httpOnly` cookie authentication with CSRF and logout revocation, and a refined dark-default Atomic Design SaaS interface built to ship cleanly by **December 19, 2026, at 7:40 PM IST**.

## Technical Context

**Language/Version**: TypeScript (strict mode) on Node.js `24.19.0` LTS (compatible with Node `22+`/`24`) and React `18`/`19`

**Primary Dependencies**:
- **Client (`client/`)**: `react`, `react-dom`, `react-router-dom`, `axios`, `recharts`, `lucide-react`, `@fontsource-variable/geist`, `@fontsource-variable/geist-mono`, `tailwindcss` (v4), `@tailwindcss/vite`, `vite`
- **Server (`server/`)**: `express`, `mongoose`, `zod`, `jsonwebtoken`, `bcrypt`, `node-cron`, `cookie-parser`, `cors`, `helmet`, `express-rate-limit`, `dotenv`, `ipaddr.js` (SSRF IPv4/IPv6 classification), Node native `node:http` / `node:https` / `node:dns/promises`

**Storage**: MongoDB Atlas (Mongoose ODM); collections `users`, `monitoredendpoints`, `monitoringcheckresults` (30-day TTL), `revokedtokens` (24-hour TTL)

**Testing**: `vitest`, `supertest`, `MongoMemoryReplSet` via `mongodb-memory-server` (zero-Docker isolated replica-set test database enabling MongoDB transactions; optional `TEST_MONGODB_URI` replica-set override in CI), `@testing-library/react` + `jsdom` (targeted client checks), Postman/manual browser verification

**Target Platform**: Local Windows/macOS/Linux developer environments + MongoDB Atlas; GitHub Actions (`ubuntu-latest`) CI

**Project Type**: Full-stack modular MERN web application (`client/` + `server/`)

**Performance Goals**: `< 200ms` local API response time for dashboard/history queries; `10,000ms` hard outbound probe deadline; `~30s` non-overlapping dashboard refresh

**Constraints**: Single-process `node-cron` scheduler; unified monitoring dispatcher capped at `5` concurrent outbound probes and `25` bounded queued checks; `10` endpoints/user; `1`/`5`/`15`-minute intervals; `64 KiB` max body read (discarded, never stored); no automatic redirects; standard ports `80`/`443` only; no Docker required locally or in runtime; no Redis/microservices

**Scale/Scope**: MVP scoped for individual developer accounts (`<= 10` endpoints/user), 5 core screens (Login, Register, Dashboard, Endpoint Side Drawer, Endpoint Details), and `3–5` genuine Code0 activities integrated throughout implementation

## Constitution Check

*GATE: Passed pre-research and re-verified post-Phase 1 design.*

| Constitutional Gate | Plan Compliance | Notes |
|---|---|---|
| I. Spec-Driven Development | PASS | Follows `constitution.md` (v1.0.0) → `spec.md` (clarified) → `plan.md` + Phase 1 artifacts before `tasks.md` |
| II. MERN & Allowed Stack | PASS | Uses mandated MERN + Tailwind/Recharts/Lucide/Zod/JWT/bcrypt/Node-cron/Vitest/Supertest; `ipaddr.js` justified for SSRF CIDR classification; no Docker/Redis/microservices/Redux |
| III. Premium UI/UX & Atomic Design | PASS | Dark-default (`#090A0D` canvas, `#22D3EE` cyan accent) + cohesive light theme, Geist/Geist Mono, Tailwind v4 CSS-first tokens, Atomic Design (`atoms`→`pages`), real persisted data only |
| IV. Backend Modularity & Contracts | PASS | Thin controllers → services → models; Zod validation; centralized error middleware; `createApp()` separated from `server.ts` startup; contracts in `contracts/api-contracts.md` |
| V. Database Design & Integrity | PASS | 4 documented schemas, unique normalized email index, compound history/scheduler indexes, 30d TTL, `endpointMutex` + MongoDB transactions (`MongoMemoryReplSet` in tests) |
| VI. Security & SSRF Prevention | PASS | `httpOnly` + `SameSite=Strict` cookies, CSRF + Origin checks, `RevokedToken` logout, bcrypt 72-byte guard, DNS-pinned `node:http`/`https` client with SNI intact and redirects disabled |
| VII. Monitoring Reliability & Accuracy | PASS | Unified dispatcher (`5` workers / `25` queue), `45s` ownership-aware lease, `nextRunAt` + `Pending` recovery, `urlGeneration` fencing, `isStale` flag, check-weighted uptime, `No Data` rules |
| VIII–IX. Code Quality & Testing | PASS | Strict TS, ESLint/Prettier, Vitest + Supertest + `MongoMemoryReplSet` covering auth, ownership, CRUD, real SSRF/DNS-pinning tests, race sync, deterministic network mocks |
| X–XIII. Code0, CI, Docs & Deadline | PASS | Code0 Activity #1 incorporated; Activities #2–#5 integrated into implementation sequence; GitHub Actions CI defined; strict Priority 0/1 focus for Dec 19, 2026 deadline |

## Project Structure

### Documentation (this feature)

```text
specs/001-api-health-monitoring/
├── spec.md                     # Clarified functional specification
├── plan.md                     # This file (/speckit-plan output)
├── research.md                 # Phase 0 technical & security decisions
├── data-model.md               # Phase 1 Mongoose schemas, indexes, transitions
├── quickstart.md               # Phase 1 setup, test, and validation guide
├── contracts/
│   └── api-contracts.md        # Phase 1 REST API contracts
├── checklists/
│   └── requirements.md         # Spec quality checklist
└── tasks.md                    # Phase 2 (/speckit-tasks — not created yet)
```

### Source Code (repository root)

```text
pulse-api/
├── .github/workflows/ci.yml
├── .gitignore
├── README.md
├── docs/
│   ├── architecture.md
│   ├── api-reference.md
│   ├── code0-experience.md
│   ├── testing-report.md
│   └── screenshots/
├── client/
│   ├── package.json
│   ├── package-lock.json
│   ├── tsconfig.json
│   ├── vite.config.ts               # Proxies /api -> http://localhost:5000 + @tailwindcss/vite
│   ├── .env.example
│   └── src/
│       ├── main.tsx
│       ├── App.tsx
│       ├── styles/
│       │   ├── tokens.css           # Centralized dark/light CSS custom properties
│       │   └── index.css            # Tailwind v4 CSS-first (@import "tailwindcss"; @theme)
│       ├── types/                   # Shared API DTOs & UI state types
│       ├── utils/                   # Formatters (No Data, ms, %), validation helpers
│       ├── services/                # Axios client (withCredentials + X-CSRF-Token) & API calls
│       ├── context/                 # AuthContext, ThemeContext, ToastContext
│       ├── hooks/                   # useAbortableFetch, useDashboardData, useEndpointDetails
│       ├── components/
│       │   ├── atoms/               # Button, Input, Textarea, Select, Badge, StatusDot, Spinner, Skeleton, PulseLogo
│       │   ├── molecules/           # FormField, MetricTile, SearchInput, StatusBadge, UptimeSparkStrip, PeriodToggle, ThemeToggle, CooldownButton, ConfirmDialog
│       │   ├── organisms/           # SidebarNav, TopHeader, AuthForm, SummaryMetricsBar, ResponseTimeChart, EndpointTable, RecentFailuresList, EndpointDrawer, CheckHistoryTable
│       │   └── templates/           # AuthLayout, DashboardLayout
│       ├── pages/                   # LoginPage, RegisterPage, DashboardPage, EndpointDetailsPage
│       └── tests/                   # Targeted Vitest utility/component checks
└── server/
    ├── package.json
    ├── package-lock.json
    ├── tsconfig.json
    ├── vitest.config.ts
    ├── .env.example
    ├── src/
    │   ├── app.ts                   # Express app factory (Supertest-testable, no listen())
    │   ├── server.ts                # Connects MongoDB, recovers scheduler, starts HTTP server
    │   ├── config/                  # env.ts (Zod-validated), db.ts
    │   ├── models/                  # User, MonitoredEndpoint, MonitoringCheckResult, RevokedToken
    │   ├── validators/              # authValidators, endpointValidators, queryValidators
    │   ├── middleware/              # authMiddleware, csrfMiddleware, rateLimiters, errorHandler, validateRequest
    │   ├── services/                # authService, endpointService, monitorClient, monitorService, analyticsService
    │   ├── jobs/                    # monitorScheduler.ts (single-process node-cron + concurrency semaphore)
    │   ├── controllers/             # Thin controllers: authController, endpointController, analyticsController
    │   ├── routes/                  # authRoutes, endpointRoutes, analyticsRoutes, healthRoutes
    │   ├── utils/                   # urlValidator, ssrfGuard, endpointMutex, concurrencySemaphore, appError, sanitizeError
    │   └── types/                   # Express augmentation & domain DTOs
    └── tests/
        ├── setup.ts                 # MongoMemoryReplSet lifecycle (replica-set transactions)
        ├── unit/                    # SSRF/IP rules, analytics math, validators
        └── integration/             # Auth/CSRF/revocation, ownership/CRUD, SSRF & DNS pinning, scheduler/races, analytics
```

**Structure Decision**: Separate `client/` and `server/` directories with independent `package.json` and `package-lock.json` files (monorepo without heavy workspace tooling), keeping Express `app.ts` decoupled from `server.ts` so Supertest exercises the complete middleware and routing stack without binding a network port.

## Architecture & Security Design

### 1. Authentication, Cookie Transport, CSRF & Logout Revocation
- **Code0 Review Alignment**: Addresses all Code0 security findings without introducing localStorage tokens or Redis.
- **Session Issuance**: `POST /api/auth/register` and `POST /api/auth/login` sign an `HS256` JWT (`sub: userId`, `jti: crypto.randomUUID()`, `exp: 24h`) and set:
  - `pulseapi_token`: `httpOnly: true`, `sameSite: 'strict'`, `secure: env.NODE_ENV === 'production'`, `maxAge: 86_400_000`.
  - `pulseapi_csrf`: random 32-byte hex token, `httpOnly: false`, `sameSite: 'strict'`, `secure: env.NODE_ENV === 'production'`, `maxAge: 86_400_000`.
- **Local Dev Same-Origin Setup**: `client/vite.config.ts` proxies `/api` to `http://localhost:5000`, so `http://localhost:5173` issues same-origin cookie requests seamlessly with `SameSite=Strict` and `secure: false` in `NODE_ENV=development`.
- **CSRF & Origin Guard (`csrfMiddleware.ts`)**: On authenticated `POST`/`PATCH`/`PUT`/`DELETE` requests:
  1. If `Origin` (or `Referer`) is present, verify exact match against `env.CLIENT_ORIGIN`.
  2. Verify `req.get('X-CSRF-Token')` timing-safe equals `req.cookies.pulseapi_csrf`.
- **Logout Revocation**: `POST /api/auth/logout` extracts `jti` and `exp`, writes `{ jti, expiresAt }` into `RevokedToken` (MongoDB TTL auto-cleans after `exp`), and clears both cookies. `authMiddleware` rejects any token whose `jti` exists in `RevokedToken`.
- **Password & Rate Limits**: Zod validates normalized email (`trim().toLowerCase()`), password `>= 8` chars and `Buffer.byteLength(password, 'utf8') <= 72` (no silent truncation), hashes with `bcrypt` (cost `12`), and applies strict `express-rate-limit` on `/api/auth/register` and `/api/auth/login`.

### 2. Secure Outbound Monitoring Client (`monitorClient.ts` + `urlValidator.ts`)
- **Pre-Connection Validation**:
  1. Parse URL via `new URL(rawUrl)`; require `protocol === 'http:' || protocol === 'https:'`; reject embedded `username` or `password`; require standard port (`port === ''` or `'80'` for `http:`, `'443'` for `https:`).
  2. Resolve DNS once via injectable `dnsLookup(hostname)` (`dns.lookup(hostname, { all: true, verbatim: true })`, or parse IP literal directly). Reject empty resolution.
  3. Validate **every** returned IPv4/IPv6 address with `ipaddr.js` (unwrapping IPv4-mapped IPv6 via `toIPv4Address()`): permit only `range() === 'unicast'`; block `loopback`, `private`, `linkLocal` (`169.254.0.0/16` metadata), `carrierGradeNat`, `uniqueLocal`, `multicast`, `unspecified`, and `reserved`.
- **DNS-Pinned Socket Execution**:
  - Pass a custom `lookup` function to `node:http.request` / `node:https.request` returning the already-vetted IP address (`family: 4 | 6`) so Node never executes a second DNS lookup.
  - Preserve `headers: { Host: parsedUrl.host, 'User-Agent': 'PulseAPI-Monitor/1.0' }` and TLS `servername: parsedUrl.hostname` (SNI) with default `rejectUnauthorized: true` (never disable TLS cert verification).
  - Do not follow redirects (`node:http`/`node:https` does not auto-follow `3xx`). Any `300–399` response is recorded as failed (`"Redirect responses are not allowed (HTTP 3xx)"`).
- **Bounds & Sanitization**:
  - Single `AbortController` / timer enforcing `10,000 ms` total deadline across DNS, TCP/TLS, headers, and body read.
  - Measure latency with `performance.now()` (rounded to integer `ms`) only when an HTTP response status is received; set `responseTimeMs: null` on DNS/network/timeout/SSRF failures.
  - Stream response chunks up to `65,536` bytes (`64 KiB`), discard chunks immediately (never stored), and destroy stream cleanly once `64 KiB` is reached or response ends.
  - Map low-level Node/TLS/DNS errors to safe human-readable messages (`"Request timed out after 10s"`, `"DNS resolution failed"`, `"Connection refused or host unreachable"`, `"Destination blocked by security policy"`, `"TLS verification failed"`), omitting internal IPs, stack traces, or host topology.

### 3. Unified Monitoring Dispatcher, Concurrency & Synchronized Persistence (`monitorScheduler.ts` + `monitorService.ts`)
- **Unified Dispatcher & Bounded Queue**: Initial, manual, and scheduled checks all flow through `monitorService` backed by `concurrencySemaphore` (`MAX_CONCURRENT_CHECKS = 5`, `MAX_QUEUED_CHECKS = 25`). An in-memory `pendingOrActiveEndpoints` set prevents duplicate queued or running checks for the same `endpointId` (`409 CHECK_IN_PROGRESS` on manual trigger; skipped on scheduler/initial dispatch). If the `25`-slot queue is full, manual triggers return `503 SERVICE_BUSY` immediately.
- **Single-Process Scheduler & Pending Recovery**: One `node-cron` task ticks every `15` seconds (`*/15 * * * * *`, skipped in `NODE_ENV === 'test'`). Creation and confirmed URL replacement set `nextRunAt = now + intervalMinutes * 60_000` so periodic ticks never race newly dispatched initial checks. `monitorScheduler` inspects `concurrencySemaphore.getAvailableCapacity()` before querying/dispatching both due endpoints (`nextRunAt <= now`) and recoverable `Pending` endpoints (`status: 'Pending'`, `lastCheckedAt: null`, unlocked, not queued) after restart or queue saturation—never fabricating missed downtime checks.
- **Post-Slot Execution Lease (`45s`) & Ownership-Aware Release**:
  1. Only **after** obtaining one of the `5` worker slots (never while waiting in queue), the worker generates `checkLockToken = randomUUID()` and atomically acquires `checkLockUntil = now + 45_000` on `MonitoredEndpoint` (where `checkLockUntil` is `null` or `< now`).
  2. Snapshot `{ endpointId, userId, url, urlGeneration, intervalMinutes }` and execute `monitorClient.probe(url)` (`10s` deadline) **without** holding `endpointMutex`.
  3. Acquire `endpointMutex` **only** for the short MongoDB ACID transaction (`session.withTransaction()` — no unsafe non-transactional fallback): verify `{ _id: endpointId, urlGeneration, checkLockToken }` still matches, update `MonitoredEndpoint` (`status`, `lastCheckedAt`, `lastResponseTimeMs`, `lastStatusCode`, `lastErrorMessage`, `nextRunAt = now + intervalMinutes * 60_000`, `checkLockUntil: null`, `checkLockToken: null`), and insert `MonitoringCheckResult`. If deleted or URL changed mid-flight, abort/discard without inserting.
  4. In `finally`, execute an ownership-aware release (`updateOne({ _id: endpointId, checkLockToken }, { $set: { checkLockUntil: null, checkLockToken: null } })`) so an expired worker never clears a newer worker's active lease.
- **Stale Indicator**: Computed on DTO projection (`isStale = status !== 'Pending' && lastCheckedAt !== null && (now - lastCheckedAt) > (intervalMinutes * 2 + 1) * 60_000`); never overwrites `Operational` or `Down` with `Pending`.

### 4. Analytics Calculations (`analyticsService.ts`)
- **Windows**: `24h` (`now - 24h`) and `7d` (`now - 7d`).
- **Check-Weighted Uptime**: `totalChecks === 0 ? null : Number(((successfulChecks / totalChecks) * 100).toFixed(2))`.
- **Average Response Time**: MongoDB `$avg` over non-null `responseTimeMs` records in window, rounded via `Math.round()`, or `null` when zero eligible timings exist.
- **Trend Aggregation**: MongoDB `$group` using `$dateTrunc` (`unit: 'hour'` for `24h`, `unit: 'hour', binSize: 6` for `7d`) yielding clean, sparse-safe time buckets without fabricating empty intervals.

## Premium Frontend Design & Atomic Architecture

- **Visual Tokens (`client/src/styles/tokens.css` & `client/src/styles/index.css` via Tailwind CSS v4 + `@tailwindcss/vite`)**:
  - Uses Tailwind v4 CSS-first configuration (`@import "tailwindcss";` and `@theme` tokens mapped to CSS custom properties in `tokens.css`; no legacy `tailwind.config.ts`).
  - **Dark (Default)**: `--bg-canvas: #090A0D`, `--bg-surface: #111318`, `--bg-elevated: #171A21`, `--border-subtle: #232732`, `--text-primary: #F3F5F8`, `--text-secondary: #9CA3AF`, `--accent: #22D3EE`, `--accent-hover: #06B6D4`.
  - **Light**: `--bg-canvas: #F8FAFC`, `--bg-surface: #FFFFFF`, `--bg-elevated: #F1F5F9`, `--border-subtle: #E2E8F0`, `--text-primary: #0F172A`, `--text-secondary: #475569`, `--accent: #0891B2`, `--accent-hover: #0E7490`.
  - **Semantic Statuses**: `Operational` (`#10B981`), `Down` (`#EF4444`), `Pending` (`#F59E0B`), `No Data` (`#64748B`), `Stale` (`#F59E0B` subtle outline badge alongside existing status).
  - **Typography**: `@fontsource-variable/geist` (`--font-sans`) + `@fontsource-variable/geist-mono` (`--font-mono`, `font-variant-numeric: tabular-nums` on all metrics, latencies, status codes, and timestamps).
- **Screens & Layout**:
  1. `LoginPage` & `RegisterPage` (`AuthLayout`): Minimal centered crisp container with `PulseLogo`, single-column form, inline validation, safe error alert, theme toggle.
  2. `DashboardPage` (`DashboardLayout`): Collapsible sidebar + compact top bar (page title, `24h`/`7d` `PeriodToggle`, `ThemeToggle`, `+ Add Endpoint` CTA); `SummaryMetricsBar` (4 compact hairline-bordered tiles—not oversized cards); split analytics row (`ResponseTimeChart` via Recharts + `RecentFailuresList`); `EndpointTable` with search, status filter, sortable columns, 14-tick `UptimeSparkStrip`, `isStale` indicator, and inline manual-check/edit/delete triggers.
  3. `EndpointDrawer` (accessible slide-over): Create/edit endpoint form with `1/5/15m` segmented selector, explicit URL-secret warning banner, and `ConfirmDialog` intercepting URL edits (warning that history will reset).
  4. `EndpointDetailsPage` (`DashboardLayout`): Breadcrumb back to dashboard, endpoint header + `CooldownButton` (`30s` live countdown) + Edit/Delete actions, per-endpoint uptime/latency trend chart, and `CheckHistoryTable` (`20` records/page newest-first, outcome filter, safe failure reasons).
- **Data Fetching & Refresh (`useDashboardData.ts`)**: Uses `AbortController` on unmount/window switch, ignores overlapping 30s polls while a request is in flight (`isFetchingRef`), pauses polling when `document.hidden`, and triggers immediate silent refresh after endpoint CRUD or manual checks.

## Testing & CI Strategy

- **Server Unit & Integration (`server/tests/` via Vitest + Supertest + `MongoMemoryReplSet`)**:
  - `unit/ssrfValidator.test.ts`: IPv4/IPv6/IPv4-mapped IPv6, loopback, RFC1918, `169.254.169.254`, non-80/443 ports, embedded credentials.
  - `unit/analyticsMath.test.ts`: Check-weighted uptime rounding, `No Data` (`null`) rules, `null` latency exclusion, `isStale` derivation.
  - `integration/auth.test.ts`: Register, normalized email duplicate (`409`), `>72`-byte password rejection, `httpOnly` + `SameSite=Strict` cookie check, CSRF/Origin rejection (`403`), logout `RevokedToken` enforcement (`401`).
  - `integration/endpoints.test.ts`: Ownership isolation (`404`), 10-endpoint cap (`409`), search/filter/sort, metadata edit preserving history, URL edit confirmation + history reset, delete cascade.
  - `integration/monitorSecurity.test.ts`: **Real SSRF & DNS-pinning verification**—verifies prohibited targets (direct IP + mocked DNS returning `127.0.0.1`) open zero outbound sockets (`http.request` never called), and verifies pinned socket `lookup` invokes DNS resolution exactly once while passing original `Host` and TLS `servername` (plus controlled local/mocked transport tests for `200`, `302` redirect failure, `500`, `10s` timeout, `64 KiB` cap, duplicate-queue/overlap `409`, `503 SERVICE_BUSY` queue saturation, `429` cooldown, `45s` ownership-aware lease release, `Pending` initial check recovery, and transactional URL-change/deletion synchronization races).
- **Client Targeted Tests (`client/src/tests/`)**: Utility formatting (`No Data`, rounding, stale labels) + key form/status component rendering via Vitest + Testing Library.
- **Manual Verification**: Postman collection verification of all 12 API endpoints, plus real-browser visual QA across Chrome/Edge desktop (`1280px+`), tablet (`768px`), and mobile (`375px`) in dark and light themes with captured screenshots in `docs/screenshots/`.
- **GitHub Actions (`.github/workflows/ci.yml`)**: Runs on push/PR to `main` using `npm ci`, `lint`, `format:check`, `typecheck`, `test` (`MongoMemoryReplSet`), and `build` for both `server` and `client`.

## Phased Implementation Sequence & Integrated Code0 Plan

1. **Scaffold & Tooling**: Root `.gitignore`, `server/` & `client/` TypeScript strict configs, ESLint, Prettier, `.env.example`, lockfiles, `.github/workflows/ci.yml`.
2. **Database & Core Models**: `config/env.ts`, `config/db.ts`, Mongoose models + indexes (`User`, `MonitoredEndpoint`, `MonitoringCheckResult`, `RevokedToken`). *(Planned Code0 Activity #2: MongoDB schema & index review/refinement)*
3. **Authentication & Security Middleware**: `authService`, `authController`, `authMiddleware`, `csrfMiddleware`, `rateLimiters`, `errorHandler`.
4. **Endpoint Management APIs**: `urlValidator`, `endpointService`, `endpointController`, `endpointRoutes`. *(Planned Code0 Activity #3: Backend API & Zod validation development)*
5. **Secure Monitoring Engine & Dispatcher**: `monitorClient` (DNS pinning, SNI, 10s deadline, 64 KiB cap, no redirects), `monitorService` (unified dispatcher, `5`/`25` semaphore, `45s` ownership-aware lease, `endpointMutex` + MongoDB transactions), `monitorScheduler` (`node-cron`, `Pending` recovery, capacity-capped dispatch). *(Planned Code0 Activity #4: SSRF/DNS-pinning & race-condition security debugging/review)*
6. **Analytics APIs**: `analyticsService` (`24h`/`7d`, check-weighted uptime, whole-ms averages, `isStale`, paginated `20`/page history) + `analyticsController`.
7. **Design System & Atomic Frontend**: `tokens.css`, Geist fonts, `atoms/`, `molecules/`, `organisms/`, `templates/`, `pages/`, contexts, and hooks.
8. **Frontend–Backend Integration**: Wire Axios CSRF/cookie interceptors, `useDashboardData` 30s polling, `EndpointDrawer`, `ConfirmDialog`, and live error/empty/loading states.
9. **Automated & Manual Verification**: Execute Vitest + Supertest suites, Postman checks, and real-browser dark/light responsive QA. *(Planned Code0 Activity #5: Automated test development & verification)*
10. **Documentation & Submission**: Finalize `README.md` (all 9 mandatory sections), `docs/` (`architecture.md`, `api-reference.md`, `code0-experience.md`, `testing-report.md`, `screenshots/`), verify green CI, and push to public `pulse-api` repository before **Dec 19, 2026, 7:40 PM IST**.

## Risks, Assumptions & Complexity Tracking

No constitutional violations exist. The following justified technical risks require disciplined execution during `/speckit-tasks` and `/speckit-implement`:

| Area | Risk / Assumption | Mitigation |
|---|---|---|
| Delivery Timeline | ~51 hours remaining until Dec 19, 2026, 7:40 PM IST | Strictly enforce Priority 0 first; keep UI components minimal and reusable; defer all Priority 2 extras |
| `bcrypt` Native Build on Windows | Native `bcrypt` addon compilation if prebuilds miss Node 24 ABI | Verify `npm install bcrypt` during Phase 1 scaffolding; only switch to `bcryptjs` via documented constitutional amendment if prebuild fails |
| `MongoMemoryReplSet` Binary Download in CI/Sandbox | First run downloads MongoDB binary (~80 MB) for replica-set tests | Cache `~/.cache/mongodb-binaries` in `.github/workflows/ci.yml` or pass a replica-set `TEST_MONGODB_URI` via an isolated GitHub Actions service |
| TLS SNI + IP Pinning in Node `https` | Passing resolved IP in `lookup` while preserving hostname cert check | Explicitly set `servername: parsedUrl.hostname` and `headers.Host` while keeping `rejectUnauthorized: true`, verified by dedicated unit/integration tests |
