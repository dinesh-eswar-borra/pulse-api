---

description: "Dependency-ordered implementation tasks for PulseAPI"
---

# Tasks: PulseAPI — API Health and Performance Monitoring System

**Input**: Design documents from `/specs/001-api-health-monitoring/`

**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/api-contracts.md`, `quickstart.md`, `.specify/memory/constitution.md`

**Delivery Deadline**: December 19, 2026, at 7:40 PM IST

## Format: `[ID] [P?] [Story?] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: User story mapping (`[US1]`–`[US6]`) on implementation and verification tasks; omitted on shared scaffolding, foundational schema setup, and final submission phases
- Every task includes exact target file path(s) and requirement/entity traceability

---

## Phase 1: Project Scaffolding, Dependency Installation & Environment Configuration

**Purpose**: Initialize the modular `client/` and `server/` TypeScript monorepo, verify Windows + Node.js `v24.19.0` dependency compatibility, configure linting/formatting/strict TS, and document Code0 Activity #1.

- [ ] T001 Create root `.gitignore` excluding `node_modules/`, `dist/`, `.env`, `.env.*` (except `.env.example`), coverage outputs, and scratch logs in `.gitignore`
- [ ] T002 Initialize backend package, install dependencies (`express`, `mongoose`, `zod`, `jsonwebtoken`, `bcrypt`, `node-cron`, `cookie-parser`, `cors`, `helmet`, `express-rate-limit`, `dotenv`, `ipaddr.js`, and dev deps `typescript`, `tsx`, `vitest`, `supertest`, `mongodb-memory-server`, `@types/*`, `eslint`, `prettier`), and verify `bcrypt` native prebuild and `MongoMemoryReplSet` (`mongodb-memory-server`) compatibility on Windows + Node.js 24 in `server/package.json` and `server/package-lock.json`
- [ ] T003 [P] Initialize frontend package and install dependencies (`react`, `react-dom`, `react-router-dom`, `axios`, `recharts`, `lucide-react`, `@fontsource-variable/geist`, `@fontsource-variable/geist-mono`, `tailwindcss@^4`, `@tailwindcss/vite`, `vite`, `@vitejs/plugin-react`, `typescript`, `vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `jsdom`, `eslint`, `prettier`) on Windows + Node.js 24 in `client/package.json` and `client/package-lock.json`
- [ ] T004 [P] Configure backend strict TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`), ESLint, Prettier, and `.env.example` placeholders in `server/tsconfig.json`, `server/eslint.config.js`, `server/.prettierrc`, and `server/.env.example`
- [ ] T005 [P] Configure frontend strict TypeScript, ESLint, Prettier, `@tailwindcss/vite` plugin, Vite `/api` proxy (`http://localhost:5000`), and `.env.example` in `client/tsconfig.json`, `client/eslint.config.js`, `client/.prettierrc`, `client/vite.config.ts`, and `client/.env.example`
- [ ] T006 **[Code0 Activity #1 — Documentation Checkpoint]** Document the completed read-only Code0 architecture and security review (20 findings received; accepted cookie/CSRF/DNS-pinning/TTL/stale-indicator recommendations vs. deferred/rejected items and their influence on `plan.md`) truthfully in `docs/code0-experience.md`
- [ ] T007 **Phase 1 Verification**: Run `npm run typecheck --prefix server`, `npm run typecheck --prefix client`, `npm run lint --prefix server`, and `npm run lint --prefix client` against starter entrypoints; confirm zero config errors and `package-lock.json` files committed
- [ ] T008 **Git Checkpoint**: Review diff and commit Phase 1 scaffolding (`chore: scaffold pulse-api client and server monorepo`)

**Checkpoint**: Monorepo tooling compiles cleanly on Windows + Node.js 24 with lockfiles committed.

---

## Phase 2: MongoDB Connection, Models & Indexes

**Purpose**: Establish environment validation, MongoDB Atlas connection lifecycle, and all Mongoose schemas/indexes defined in `data-model.md`.

- [ ] T009 Implement Zod-validated environment configuration loader (`NODE_ENV`, `PORT`, `MONGODB_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `CLIENT_ORIGIN`, `MONITOR_CRON_SCHEDULE`) in `server/src/config/env.ts`
- [ ] T010 Implement MongoDB connection and graceful disconnect helper (handling startup errors without leaking connection strings) in `server/src/config/db.ts`
- [ ] T011 [P] Create `User` Mongoose schema (`User.name`, `User.email`, `User.passwordHash`, `User.createdAt`, `User.updatedAt`) and unique `{ email: 1 }` index per `data-model.md` in `server/src/models/User.ts`
- [ ] T012 [P] Create `MonitoredEndpoint` Mongoose schema (`MonitoredEndpoint.userId`, `MonitoredEndpoint.name`, `MonitoredEndpoint.url`, `MonitoredEndpoint.description`, `MonitoredEndpoint.intervalMinutes`, `MonitoredEndpoint.urlGeneration`, `MonitoredEndpoint.status`, `MonitoredEndpoint.lastCheckedAt`, `MonitoredEndpoint.lastResponseTimeMs`, `MonitoredEndpoint.lastStatusCode`, `MonitoredEndpoint.lastErrorMessage`, `MonitoredEndpoint.lastManualCheckAt`, `MonitoredEndpoint.nextRunAt`, `MonitoredEndpoint.checkLockUntil`, `MonitoredEndpoint.checkLockToken`, `MonitoredEndpoint.createdAt`, `MonitoredEndpoint.updatedAt`) and indexes per `data-model.md` in `server/src/models/MonitoredEndpoint.ts`
- [ ] T013 [P] Create `MonitoringCheckResult` Mongoose schema (`MonitoringCheckResult.endpointId`, `MonitoringCheckResult.userId`, `MonitoringCheckResult.urlGeneration`, `MonitoringCheckResult.trigger`, `MonitoringCheckResult.checkedAt`, `MonitoringCheckResult.isSuccess`, `MonitoringCheckResult.statusCode`, `MonitoringCheckResult.responseTimeMs`, `MonitoringCheckResult.failureReason`, `MonitoringCheckResult.expiresAt`) and compound + 30-day TTL indexes per `data-model.md` in `server/src/models/MonitoringCheckResult.ts`
- [ ] T014 [P] Create `RevokedToken` Mongoose schema (`RevokedToken.jti`, `RevokedToken.expiresAt`) and unique + 24h TTL indexes per `data-model.md` in `server/src/models/RevokedToken.ts`
- [ ] T015 **[Code0 Activity #3 — MongoDB Schema & Integration Review]** Use Code0 to review Mongoose schemas, TTL indexes, compound query indexes, and ownership projections against `data-model.md`; independently verify index definitions via `server/tests/integration/` dry check, record outcome in `docs/code0-experience.md`, and run `npm run typecheck --prefix server` + commit (`feat(db): add mongoose models and ttl indexes`)

**Checkpoint**: Database connection and all 4 Mongoose schemas/indexes pass TypeScript strict check and Code0 schema review.

---

## Phase 3: Authentication, Authorization, CSRF Protection & Session Management `[US1]`

**Goal**: Deliver secure registration, login, `httpOnly` cookie sessions (`24h`), CSRF/Origin protection, server-side logout revocation, and centralized error handling (`FR-001`–`FR-007`, `FR-024`).

**Independent Test**: Register, duplicate-email reject (`DEV@example.com`), reject `<8` chars or `>72` UTF-8 bytes password, login, fetch `/api/auth/me`, enforce CSRF/Origin on `POST`, logout and confirm revoked JWT returns `401`.

- [ ] T016 [P] [US1] Implement `AppError` hierarchy and safe error sanitization utilities (no stack traces or secrets in production) in `server/src/utils/appError.ts` and `server/src/utils/sanitizeError.ts` (`FR-024`)
- [ ] T017 [P] [US1] Implement Express `Request.user` type augmentation and auth/API DTO types in `server/src/types/express.d.ts` and `server/src/types/api.ts`
- [ ] T018 [P] [US1] Implement Zod auth validators normalizing email (`trim().toLowerCase()`) and enforcing `8`-char min / `72`-byte UTF-8 max on password without silent truncation (`User.name`, `User.email`, `User.passwordHash` in `data-model.md`) in `server/src/validators/authValidators.ts` (`FR-001`–`FR-003`)
- [ ] T019 [P] [US1] Implement `validateRequest` middleware and centralized `errorHandler` middleware in `server/src/middleware/validateRequest.ts` and `server/src/middleware/errorHandler.ts` (`FR-024`)
- [ ] T020 [US1] Implement `authService` (bcrypt cost 12 hashing, credential check, JWT `24h` signing with `jti`, `RevokedToken` insertion on logout) in `server/src/services/authService.ts` (`FR-001`–`FR-004`)
- [ ] T021 [US1] Implement `authMiddleware` (verify `pulseapi_token` `httpOnly` cookie + reject `RevokedToken` `jti`), `csrfMiddleware` (`Origin`/`Referer` + double-submit `X-CSRF-Token` vs. `pulseapi_csrf`), and `rateLimiters` (strict auth limits + general API limits) in `server/src/middleware/authMiddleware.ts`, `server/src/middleware/csrfMiddleware.ts`, and `server/src/middleware/rateLimiters.ts` (`FR-004`–`FR-006`, `FR-014`)
- [ ] T022 [US1] Implement thin `authController`, `authRoutes` (`/api/auth/register`, `/login`, `/logout`, `/me`), and `healthRoutes` (`/api/health`) per `contracts/api-contracts.md` in `server/src/controllers/authController.ts`, `server/src/routes/authRoutes.ts`, and `server/src/routes/healthRoutes.ts` (`FR-001`–`FR-005`)
- [ ] T023 [US1] Implement `createApp()` Express factory (Helmet, CORS restricted to `CLIENT_ORIGIN` with credentials, JSON body limit, cookie-parser, routes, `errorHandler`) separated from `server.ts` startup in `server/src/app.ts` and `server/src/server.ts`
- [ ] T024 [US1] **Phase 3 Verification & Commit**: Run `npm run typecheck --prefix server` and `npm run lint --prefix server`, verify `/api/health` and auth routes start cleanly without runtime errors, and commit (`feat(auth): implement cookie jwt auth, csrf guard, and logout revocation`)

**Checkpoint**: User Story 1 backend authentication, CSRF, and revocation work end-to-end.

---

## Phase 4: Endpoint CRUD APIs & Validation `[US2]`

**Goal**: Enable authenticated users to create, list/search/filter/sort, update (with URL-change history reset confirmation), and delete up to `10` endpoints with synchronized persistence (`FR-008`–`FR-014`, `FR-024`).

**Independent Test**: Enforce 10-endpoint cap (`409`), reject malformed/credentialed/non-80/443 URLs, preserve history on metadata edits, require `confirmHistoryReset: true` on URL change (`urlGeneration` incremented), and cascade-delete history safely.

- [ ] T025 [P] [US2] Implement static URL syntax, scheme (`http:`/`https:`), credential rejection, and standard port (`80`/`443`) validator in `server/src/utils/urlValidator.ts` (`FR-008`, `FR-010`, `FR-023`)
- [ ] T026 [P] [US2] Implement Zod validators for endpoint creation, partial updates (`confirmHistoryReset`), and list/query parameters (`MonitoredEndpoint.name`, `MonitoredEndpoint.url`, `MonitoredEndpoint.description`, `MonitoredEndpoint.intervalMinutes` in `data-model.md`) in `server/src/validators/endpointValidators.ts` and `server/src/validators/queryValidators.ts` (`FR-008`, `FR-010`–`FR-012`)
- [ ] T027 [P] [US2] Implement per-endpoint async mutex (`endpointMutex`) and mandatory MongoDB transaction helper (`session.withTransaction()` with no unsafe non-transactional fallback), holding `endpointMutex` solely during short DB critical sections (never during outbound HTTP requests) so monitoring-result persistence, URL replacement, and endpoint deletion never interleave in `server/src/utils/endpointMutex.ts` (`FR-012`, `FR-013`, `FR-022`)
- [ ] T028 [US2] Implement `endpointService` enforcing strict `userId` ownership, `10`-endpoint cap (`409`), search/status-filter/sort, `isStale`/`checkInProgress`/`manualCooldownRemainingSeconds` DTO projections, initializing `nextRunAt = now + intervalMinutes * 60_000` on create, metadata edit preserving history, synchronized transactional URL-change history reset (`urlGeneration += 1`, `status: 'Pending'`, `nextRunAt = now + intervalMinutes * 60_000`, `checkLockUntil: null`, `checkLockToken: null`), and synchronized transactional cascade deletion inside `endpointMutex` in `server/src/services/endpointService.ts` (`FR-006`, `FR-008`, `FR-011`–`FR-014`)
- [ ] T029 [US2] Implement thin `endpointController` and `endpointRoutes` (`/api/endpoints`, `/api/endpoints/:id`) wired into `server/src/app.ts` per `contracts/api-contracts.md` in `server/src/controllers/endpointController.ts`, `server/src/routes/endpointRoutes.ts`, and `server/src/app.ts`
- [ ] T030 **[Code0 Activity #2 — Backend API Development]** Use Code0 to review/assist with `endpointService` & `endpointController` REST contract compliance, ownership isolation, and synchronized URL-change/delete edge cases; independently verify all contract status codes and update `docs/code0-experience.md`
- [ ] T031 [US2] **Phase 4 Verification**: Run `npm run typecheck --prefix server` and `npm run lint --prefix server` and verify endpoint CRUD routes register cleanly in `createApp()`
- [ ] T032 [US2] **Git Checkpoint**: Commit Phase 4 endpoint CRUD APIs (`feat(endpoints): implement crud apis, validation, and lifecycle sync`)

**Checkpoint**: User Story 2 endpoint lifecycle APIs and synchronization primitives are complete.

---

## Phase 5: Secure Outbound HTTP Client & SSRF Protection `[US3]`

**Goal**: Implement the DNS-pinned `node:http`/`node:https` monitoring client blocking all non-public IPv4/IPv6 ranges, disabling redirects, preserving TLS SNI/cert validation, and enforcing `10s` deadline + `64 KiB` read cap (`FR-018`–`FR-020`, `FR-023`–`FR-024`).

**Independent Test**: Prohibited IPs/hostnames (including mocked DNS returning `127.0.0.1` or `169.254.169.254`) fail before any socket opens; valid destinations invoke DNS once, pin IP on socket, preserve `Host`/SNI, fail `3xx` redirects, time out at `10s`, and stop reading at `64 KiB`.

- [ ] T033 [P] [US3] Implement `ssrfGuard` using `ipaddr.js` + injectable `dnsLookup` (`dns.lookup(..., { all: true, verbatim: true })`) to unwrap IPv4-mapped IPv6 and reject all non-`unicast` ranges (loopback, private, link-local, CGNAT, ULA, multicast, unspecified, reserved) in `server/src/utils/ssrfGuard.ts` (`FR-023`)
- [ ] T034 [US3] Implement `monitorClient` using `node:http`/`node:https` with custom DNS-pinned `lookup`, preserved `Host` + TLS `servername` (SNI) + `rejectUnauthorized: true`, redirects disabled (`3xx` failed), `10,000 ms` total deadline, `64 KiB` discarded body cap, monotonic `performance.now()` whole-ms timing, and sanitized failure reasons in `server/src/services/monitorClient.ts` (`FR-018`–`FR-020`, `FR-023`–`FR-024`)
- [ ] T035 [US3] Integrate `ssrfGuard` pre-save DNS validation into `endpointService` create and URL-update flows so unsafe public-looking hostnames are rejected at configuration time as well as probe time in `server/src/services/endpointService.ts` (`FR-010`, `FR-023`)
- [ ] T036 **[Code0 Activity #4 — Security Review, Debugging & Refactoring]** Use Code0 to audit `ssrfGuard` and `monitorClient` for DNS-rebinding TOCTOU gaps, IPv4-mapped IPv6 bypasses, TLS SNI mismatches, deadline timer leaks, and error-message leakage; apply verified fixes and document findings in `docs/code0-experience.md`
- [ ] T037 [US3] **Phase 5 Verification & Commit**: Run `npm run typecheck --prefix server` and `npm run lint --prefix server`, verify zero `any` or unsafe TLS flags (`rejectUnauthorized: false` absent), and commit (`feat(security): add ssrf guard and dns-pinned monitor client`)

**Checkpoint**: Outbound probing client and SSRF/DNS-rebinding defenses are hardened and verified.

---

## Phase 6: Scheduled & Manual Monitoring Engine `[US3]`

**Goal**: Implement the single-process `node-cron` scheduler, global `5`-slot concurrency semaphore, atomic overlap leases, `30s` manual check cooldown, and synchronized result persistence (`FR-015`–`FR-022`).

**Independent Test**: Endpoint creation dispatches an initial check with `nextRunAt = now + intervalMinutes * 60_000`; `node-cron` recovers `Pending` initial checks after restart or queue saturation and limits dispatch to available capacity; manual checks return `200 OK` on completion, `409` on queued/active duplicate, `429` on `30s` cooldown, and `503 SERVICE_BUSY` when the `25`-slot queue is full; `45s` lease ownership prevents expired workers from clearing active leases; deleted/URL-changed endpoints never receive stale results.

- [ ] T038 [P] [US3] Implement bounded counting semaphore (`MAX_CONCURRENT_CHECKS = 5`, `MAX_QUEUED_CHECKS = 25`) exposing `getAvailableCapacity()` and rejecting overflow immediately in `server/src/utils/concurrencySemaphore.ts` (`FR-021`)
- [ ] T039 [US3] Implement unified `monitorService` dispatcher coordinating initial, scheduled, and manual checks: prevent duplicate queued/active checks per `endpointId` (`409 CHECK_IN_PROGRESS` on manual, skip on scheduled/initial); reject manual checks with `503 SERVICE_BUSY` when queue is full and return `200 OK` on completion; acquire `45-second` lease (`MonitoredEndpoint.checkLockUntil = now + 45_000`, `MonitoredEndpoint.checkLockToken = randomUUID()`) **after** obtaining a worker slot; run `monitorClient.probe(url)` (`10s` deadline) without holding `endpointMutex`; acquire `endpointMutex` only for the MongoDB transaction verifying `{ _id, urlGeneration, checkLockToken }` before inserting `MonitoringCheckResult` and updating `MonitoredEndpoint` (`nextRunAt = now + intervalMinutes * 60_000`); and perform ownership-aware lease release (`{ _id, checkLockToken }`) in `finally` in `server/src/services/monitorService.ts` (`FR-015`–`FR-022`)
- [ ] T040 [US3] Wire non-blocking initial check dispatch through the unified `monitorService` dispatcher into `endpointService` create and confirmed URL-change flows (with `nextRunAt = now + intervalMinutes * 60_000`) in `server/src/services/endpointService.ts` (`FR-012`, `FR-015`)
- [ ] T041 [US3] Implement `monitorScheduler` (single `node-cron` ticker skipping `NODE_ENV=test`, recovering unlocked/unqueued `Pending` initial checks after restart or queue saturation, and dispatching due checks capped by `concurrencySemaphore.getAvailableCapacity()`) and `POST /api/endpoints/:id/check` controller/route (`200 OK` / `409` / `429` / `503`) in `server/src/jobs/monitorScheduler.ts`, `server/src/controllers/endpointController.ts`, and `server/src/routes/endpointRoutes.ts` (`FR-015`–`FR-017`, `FR-022`)
- [ ] T042 [US3] Wire `monitorScheduler.start()` and `SIGTERM`/`SIGINT` graceful shutdown into `server/src/server.ts` (`FR-022`)
- [ ] T043 [US3] **Phase 6 Verification & Commit**: Run `npm run typecheck --prefix server` and `npm run lint --prefix server`, verify scheduler startup/shutdown lifecycle in dev mode, and commit (`feat(monitor): add single-process scheduler, semaphore, and synced persistence`)

**Checkpoint**: User Story 3 automated and manual monitoring engine is functional end-to-end.

---

## Phase 7: Monitoring History & Analytics APIs `[US4]` `[US5]`

**Goal**: Implement check-weighted fleet and per-endpoint analytics (`24h`/`7d`), whole-ms latency averages excluding `null`, `No Data` handling, `14`-tick recent checks, recent failures, and `20`/page history pagination (`FR-011`, `FR-025`–`FR-029`, `FR-031`–`FR-032`).

**Independent Test**: Fleet and endpoint analytics return `null` (never `100%` or `0 ms`) when zero checks or zero latencies exist, match exact hand-calculated check-weighted uptime (`toFixed(2)`), paginate history at `20` items/page newest-first, and surface `isStale` without changing `Operational`/`Down` to `Pending`.

- [ ] T044 [P] [US4] Implement Zod query validators for analytics `window` (`'24h' | '7d'`) and history pagination (`page`, `limit <= 20`, `outcome`) in `server/src/validators/queryValidators.ts` (`FR-027`, `FR-032`)
- [ ] T045 [US4] Implement `analyticsService` for fleet dashboard (`GET /api/analytics/dashboard`: status counts, `staleCount`, check-weighted `uptimePercentage` `toFixed(2)` or `null`, `$avg` non-null `responseTimeMs` rounded to whole ms or `null`, `$dateTrunc` trend buckets, up to 10 recent failures) and per-endpoint analytics + `20`/page newest-first history + batched 14-tick `recentChecks` in `server/src/services/analyticsService.ts` (`FR-025`–`FR-029`, `FR-031`–`FR-032`)
- [ ] T046 [US5] Wire `analyticsService.getEndpointAnalytics` and `getEndpointHistory` into `endpointController` (`GET /api/endpoints/:id`, `GET /api/endpoints/:id/history`) and `listEndpoints` (`recentChecks`) in `server/src/controllers/endpointController.ts`, `server/src/services/endpointService.ts`, and `server/src/routes/endpointRoutes.ts` (`FR-031`–`FR-032`)
- [ ] T047 [US4] Implement `analyticsController` and `analyticsRoutes` (`GET /api/analytics/dashboard`) and register under `/api/analytics` in `server/src/controllers/analyticsController.ts`, `server/src/routes/analyticsRoutes.ts`, and `server/src/app.ts` per `contracts/api-contracts.md` (`FR-031`)
- [ ] T048 [US4] **Phase 7 Verification**: Run `npm run typecheck --prefix server` and `npm run lint --prefix server` and verify `server/npm run build` compiles cleanly to `dist/`
- [ ] T049 [US4] **Git Checkpoint**: Commit Phase 7 analytics and history APIs (`feat(analytics): add dashboard, endpoint trend, and paginated history apis`)

**Checkpoint**: Complete PulseAPI backend API surface matches `contracts/api-contracts.md`.

---

## Phase 8: Frontend Design System & Atomic Design Components `[US6]`

**Goal**: Build the centralized dark-default/light-theme CSS token system, Geist typography, shared formatting utilities, and reusable `atoms/` and `molecules/` components (`FR-026`, `FR-033`).

**Independent Test**: Dark (`#090A0D` / `#22D3EE`) and light (`#F8FAFC` / `#0891B2`) themes switch cleanly via CSS custom properties; status badges render icon + text + color; `No Data`, `ms`, and `%` formatters render distinctly from numeric `0`.

- [ ] T050 [P] [US6] Define CSS-first Tailwind CSS v4 design system (`@import "tailwindcss";`, `@theme` token mappings) with centralized dark (default) and light CSS custom properties, typography (`@fontsource-variable/geist`, `@fontsource-variable/geist-mono`), `tabular-nums`, hairline borders, and reduced-motion rules in `client/src/styles/tokens.css` and `client/src/styles/index.css` (`FR-033`)
- [ ] T051 [P] [US6] Define frontend TypeScript domain/API DTOs (`User`, `Endpoint`, `CheckResult`, `DashboardAnalytics`, `ApiError`) and formatting/validation utilities (`formatUptime`, `formatLatency`, `formatRelativeTime`, `extractApiError`) in `client/src/types/api.ts` and `client/src/utils/formatters.ts` (`FR-028`, `FR-029`)
- [ ] T052 [P] [US6] Implement `ThemeContext` (default `'dark'`, `localStorage` preference persistence, `data-theme` root attribute) and `ToastContext` in `client/src/context/ThemeContext.tsx` and `client/src/context/ToastContext.tsx` (`FR-033`)
- [ ] T053 [P] [US6] Implement Atomic UI primitives (`PulseLogo`, `Button`, `Input`, `Textarea`, `Select`, `Badge`, `StatusDot`, `Spinner`, `Skeleton`) in `client/src/components/atoms/` (`FR-026`, `FR-033`)
- [ ] T054 [P] [US6] Implement Molecular UI components (`FormField`, `MetricTile`, `SearchInput`, `StatusBadge` with text+icon+color for `Operational (Up)`/`Down`/`Pending`/`No Data`/`Stale`, `UptimeSparkStrip`) in `client/src/components/molecules/` (`FR-025`, `FR-026`, `FR-033`)
- [ ] T055 [P] [US6] Implement interactive Molecular controls (`PeriodToggle` for `24h`/`7d`, `ThemeToggle`, `CooldownButton` with live `30s` countdown, `ConfirmDialog` with focus trap & ESC support, `ToastContainer`) in `client/src/components/molecules/` (`FR-013`, `FR-016`, `FR-033`)
- [ ] T056 [US6] Import Geist fonts, `tokens.css`, and `index.css` cleanly in `client/src/main.tsx` and update page `<title>` / favicon in `client/index.html`
- [ ] T057 [US6] **Phase 8 Verification**: Run `npm run typecheck --prefix client` and `npm run build --prefix client` to verify tokens, fonts, and atomic components bundle cleanly
- [ ] T058 [US6] **Git Checkpoint**: Commit Phase 8 design system and Atomic Design building blocks (`feat(ui): add centralized design system, tokens, and atomic components`)

**Checkpoint**: Design system and reusable Atomic Design library compile cleanly with dark/light theme support.

---

## Phase 9: Authentication Screens & Application Layout `[US1]` `[US6]`

**Goal**: Implement the Axios cookie/CSRF client, `AuthContext`, `AuthLayout`, `DashboardLayout` (sidebar + header), `LoginPage`, `RegisterPage`, and protected routing (`FR-001`–`FR-005`, `FR-030`, `FR-033`).

**Independent Test**: Unauthenticated visits to `/` or `/endpoints/:id` redirect to `/login`; registration and login validate inputs inline; header/sidebar adapt across desktop, tablet, and mobile; logout clears session state and redirects to `/login`.

- [ ] T059 [P] [US1] Implement `apiClient.ts` (`axios.create({ baseURL: '/api', withCredentials: true })` reading `pulseapi_csrf` cookie into `X-CSRF-Token` header on mutating requests) and `authApi.ts` in `client/src/services/apiClient.ts` and `client/src/services/authApi.ts` (`FR-001`–`FR-005`)
- [ ] T060 [US1] Implement `AuthContext` (hydrates current user via `GET /api/auth/me` on mount, provides `login`, `register`, `logout`, loading state, and `401` session expiration handling) in `client/src/context/AuthContext.tsx` (`FR-001`–`FR-005`)
- [ ] T061 [P] [US1] Implement `AuthForm` organism and `AuthLayout` template (centered restrained dark/light cardless layout with `PulseLogo`, `ThemeToggle`, inline field errors, safe error banner) in `client/src/components/organisms/AuthForm.tsx` and `client/src/components/templates/AuthLayout.tsx` (`FR-001`–`FR-003`, `FR-033`)
- [ ] T062 [P] [US6] Implement `SidebarNav`, `TopHeader`, and responsive `DashboardLayout` template (collapsible mobile drawer/nav, user identity + sign out, zero horizontal overflow) in `client/src/components/organisms/SidebarNav.tsx`, `client/src/components/organisms/TopHeader.tsx`, and `client/src/components/templates/DashboardLayout.tsx` (`FR-030`, `FR-033`)
- [ ] T063 [US1] Implement `LoginPage`, `RegisterPage`, and `App.tsx` React Router routes (`ProtectedRoute` / `PublicOnlyRoute` + fallback not-found handling) in `client/src/pages/LoginPage.tsx`, `client/src/pages/RegisterPage.tsx`, and `client/src/App.tsx` (`FR-001`–`FR-005`, `FR-030`)
- [ ] T064 [US1] **Phase 9 Verification & Commit**: Run `npm run typecheck --prefix client`, `npm run lint --prefix client`, and `npm run build --prefix client`; commit (`feat(client-auth): add auth pages, layouts, and csrf api client`)

**Checkpoint**: Authentication screens, layouts, and protected route shell build and run cleanly.

---

## Phase 10: Premium Monitoring Dashboard & Endpoint Details `[US4]` `[US5]`

**Goal**: Implement the Dashboard and Endpoint Details organisms, accessible `EndpointDrawer` (with URL-secret warning and URL-change reset dialog), Recharts visualizations, and full loading/empty/error states (`FR-008`–`FR-013`, `FR-030`–`FR-033`).

**Independent Test**: Dashboard renders summary metrics, Recharts response-time chart, recent failures, interactive table (search/filter/sort), empty state (0 endpoints), `No Data` state, and error state; `EndpointDrawer` handles create/edit + URL reset confirmation; `EndpointDetailsPage` renders 20/page paginated history.

- [ ] T065 [P] [US4] Implement `SummaryMetricsBar` (Total, Operational/Down/Pending counts, check-weighted Uptime %, Avg Response Time with `No Data` distinction) and `RecentFailuresList` organisms in `client/src/components/organisms/SummaryMetricsBar.tsx` and `client/src/components/organisms/RecentFailuresList.tsx` (`FR-028`, `FR-031`)
- [ ] T066 [P] [US4] Implement `ResponseTimeChart` organism (Recharts `ResponsiveContainer` + `AreaChart` with hairline grid, custom monospace tooltip, empty/`No Data` state, zero fake values) in `client/src/components/organisms/ResponseTimeChart.tsx` (`FR-031`, `FR-032`)
- [ ] T067 [P] [US4] Implement `EndpointTable` organism (search input, status filter, sortable columns, `StatusBadge`, `isStale` indicator, `UptimeSparkStrip`, `CooldownButton` manual trigger, edit/delete actions, link to details) in `client/src/components/organisms/EndpointTable.tsx` (`FR-011`, `FR-025`, `FR-031`)
- [ ] T068 [P] [US2] Implement accessible `EndpointDrawer` organism (side drawer for create/edit, `1`/`5`/`15`m interval selector, explicit warning not to put secrets/API keys in monitored URLs, client validation, intercepts target URL modification with `ConfirmDialog` explaining history reset) in `client/src/components/organisms/EndpointDrawer.tsx` (`FR-008`–`FR-010`, `FR-012`, `FR-033`)
- [ ] T069 [P] [US5] Implement `CheckHistoryTable` organism (`20` records/page newest-first pagination, outcome filter `all`/`success`/`failure`, monospace HTTP status & latency, safe failure reasons, empty-history state) in `client/src/components/organisms/CheckHistoryTable.tsx` (`FR-032`, `FR-033`)
- [ ] T070 [US4] Implement `DashboardPage` (empty-fleet onboarding state, skeleton loading, error retry state, `PeriodToggle`, `EndpointDrawer`, `ConfirmDialog` delete flow) in `client/src/pages/DashboardPage.tsx` (`FR-030`, `FR-031`, `FR-033`)
- [ ] T071 [US5] Implement `EndpointDetailsPage` (breadcrumb back link, endpoint metadata, `StatusBadge` + `isStale`, `CooldownButton`, edit drawer, delete confirmation, per-endpoint `ResponseTimeChart`, `CheckHistoryTable`, safe not-found/unauthorized state) in `client/src/pages/EndpointDetailsPage.tsx` (`FR-030`, `FR-032`, `FR-033`)
- [ ] T072 [US4] **Phase 10 Verification & Commit**: Run `npm run typecheck --prefix client`, `npm run lint --prefix client`, and `npm run build --prefix client`; commit (`feat(dashboard): implement monitoring dashboard, drawer, charts, and details page`)

**Checkpoint**: All 5 UI screens and Atomic Design organisms are implemented and build cleanly.

---

## Phase 11: Frontend–Backend Integration `[US1]`–`[US6]`

**Goal**: Wire frontend API services and single-flight/abortable polling hooks to live backend endpoints, verifying all user workflows in real browsers (`FR-001`–`FR-033`).

**Independent Test**: Full user journey (register -> add endpoint -> initial check -> 30s active refresh -> manual check + cooldown -> edit metadata vs. URL reset -> inspect details/pagination -> delete -> logout) passes end-to-end against MongoDB Atlas.

- [ ] T073 [P] [US2] Implement `endpointApi.ts` and `analyticsApi.ts` service modules matching `contracts/api-contracts.md` in `client/src/services/endpointApi.ts` and `client/src/services/analyticsApi.ts`
- [ ] T074 [US4] Implement `useAbortableFetch`, `useDashboardData` (`~30s` active visibility-aware polling, `AbortController` cancellation, single-flight guard against overlapping refreshes, immediate refresh on mutation/manual check), and `useEndpointDetails` in `client/src/hooks/useAbortableFetch.ts`, `client/src/hooks/useDashboardData.ts`, and `client/src/hooks/useEndpointDetails.ts` (`FR-031`, `FR-032`)
- [ ] T075 [US4] Connect `DashboardPage`, `EndpointDrawer`, `EndpointDetailsPage`, and `ToastContext` to live API services and hooks, verifying loading, empty, error, `401` expiry, `409` overlap/limit, `429` cooldown, and `503 SERVICE_BUSY` queue-saturation feedback in `client/src/pages/DashboardPage.tsx` and `client/src/pages/EndpointDetailsPage.tsx`
- [ ] T076 [US1] **Phase 11 Verification**: Run Postman/API smoke test across all 12 endpoints + verify live full-stack core user journey in browser (desktop `1280px`, tablet `768px`, mobile `375px`, dark & light themes) against MongoDB Atlas
- [ ] T077 [US1] **Git Checkpoint**: Commit Phase 11 integration (`feat(integration): connect dashboard and endpoint details to live apis`)

**Checkpoint**: Full-stack PulseAPI application runs end-to-end locally with MongoDB Atlas persistence.

---

## Phase 12: Automated Testing, Security Verification & Debugging `[US1]`–`[US6]`

**Goal**: Implement and execute comprehensive Vitest + Supertest unit/integration tests (with `MongoMemoryReplSet`), verify real SSRF/DNS-pinning and synchronization races, run Code0 Activity #5, and fix any discovered bugs (`FR-001`–`FR-034`).

**Independent Test**: All unit, integration, security/DNS-pinning, race-synchronization, and targeted client tests pass with `0` skipped/relaxed assertions; Postman & manual bugs are documented and fixed.

- [ ] T078 [P] [US3] Configure server Vitest test harness with isolated `MongoMemoryReplSet` setup/teardown via `mongodb-memory-server` (supporting replica-set `TEST_MONGODB_URI` override) in `server/vitest.config.ts` and `server/tests/setup.ts`
- [ ] T079 [P] [US3] Write unit tests for `urlValidator`, `ssrfGuard` (IPv4/IPv6/IPv4-mapped IPv6/metadata/ports/credentials), `analyticsService` math (`No Data`, rounding, `null` latency exclusion, `isStale`), and `authValidators` (`72`-byte password boundary, email normalization) in `server/tests/unit/ssrfValidator.test.ts`, `server/tests/unit/analyticsMath.test.ts`, and `server/tests/unit/authValidators.test.ts`
- [ ] T080 [P] [US1] Write Supertest integration tests for registration, normalized duplicate email (`409`), `>72`-byte password rejection, login (`401` invalid), `httpOnly` + `SameSite=Strict` cookies, CSRF/Origin rejection (`403`), `/auth/me`, and logout `RevokedToken` enforcement (`401`) in `server/tests/integration/auth.test.ts`
- [ ] T081 [P] [US2] Write Supertest integration tests for endpoint CRUD, cross-user isolation (`404`), `10`-endpoint limit (`409`), search/filter/sort, metadata edit preserving history, URL replacement requiring `confirmHistoryReset: true` + resetting history, and cascade delete in `server/tests/integration/endpoints.test.ts`
- [ ] T082 [US3] Write real SSRF & DNS-pinning security integration tests confirming prohibited targets (direct private/loopback/metadata IPs and mocked DNS resolving to `127.0.0.1`) never invoke `http.request`/`https.request`, and confirming valid targets invoke `dnsLookup` once, pin socket `lookup` to the vetted IP, preserve `Host` + TLS `servername` SNI, reject `3xx` redirects, enforce `10s` timeout & `64 KiB` cap, prevent duplicate queued/active checks (`409`), return `503 SERVICE_BUSY` when the `25`-slot queue is full, enforce `45s` ownership-aware lease release (expired worker does not clear newer worker's lease), recover `Pending` initial checks after restart/saturation, enforce `30s` cooldown (`429`), and prevent concurrent transactional URL-change/deletion persistence races in `server/tests/integration/monitorSecurity.test.ts`
- [ ] T083 [P] [US4] Write integration tests for `GET /api/analytics/dashboard` and `GET /api/endpoints/:id/history` (`24h`/`7d`, check-weighted uptime, `null` -> `No Data`, excluded `null` latency, `20`/page pagination, `isStale`) in `server/tests/integration/analytics.test.ts`
- [ ] T084 [P] [US6] Write targeted frontend Vitest tests for `formatters.ts` (`No Data`, rounding) and `StatusBadge` / `EndpointDrawer` validation in `client/vitest.config.ts` and `client/src/tests/uiFormatters.test.ts`
- [ ] T085 **[Code0 Activity #5 — Automated Test Development & Verification]** Use Code0 to review test coverage gaps, add/refine edge-case assertions (especially concurrency race & SSRF tests), run full test suites, fix any bugs uncovered, and record actual commands/results honestly in `docs/code0-experience.md`
- [ ] T086 **Phase 12 Verification**: Run `npm test --prefix server` and `npm test --prefix client` and verify all tests pass deterministically; log test outputs and any bugs/fixes in `docs/testing-report.md`
- [ ] T087 **Git Checkpoint**: Commit test suites and any bug fixes (`test: add unit, integration, ssrf security, and ui tests`)

**Checkpoint**: All automated tests, security proofs, and bug fixes pass locally.

---

## Phase 13: GitHub Actions, Documentation, Screenshots & Submission Preparation

**Purpose**: Configure CI quality gates, produce all supporting docs and real browser screenshots, complete all 9 mandatory `README.md` sections, and validate full reproducibility before **Dec 19, 2026, 7:40 PM IST** (`FR-034`).

- [ ] T088 [P] Create GitHub Actions CI workflow (`.github/workflows/ci.yml`) running `npm ci`, `lint`, `format:check`, `typecheck`, `test` (with cached `mongodb-memory-server` binaries for `MongoMemoryReplSet`), and `build` for `server` and `client` in `.github/workflows/ci.yml`
- [ ] T089 [P] Write concise, non-redundant architecture, API reference, and testing report docs (including honest single-process limitations and real observed local test results) in `docs/architecture.md`, `docs/api-reference.md`, and `docs/testing-report.md`
- [ ] T090 [P] Perform final real-browser visual QA across dark/light themes and desktop/tablet/mobile viewports (verifying zero overflow, real data, accessibility focus states) and capture clean screenshots (with no secrets/emails) in `docs/screenshots/`
- [ ] T091 Verify all 3–5 completed Code0 activities are accurately and completely documented in `docs/code0-experience.md`
- [ ] T092 Write comprehensive `README.md` containing PulseAPI branding, architecture diagram, and all 9 mandatory Frigga Cloud sections (name/description, features, tech stack, architecture, setup/install, run instructions, actual screenshots, Code0 AI experience overview, and 3–5 specific Code0 activities) in `README.md`
- [ ] T093 **Local Verification & Quickstart Execution**: Execute all checks from `specs/001-api-health-monitoring/quickstart.md` (`format:check`, `lint`, `typecheck`, `test`, `build`, clean `.env.example`/reproducibility validation, and zero committed secrets) before committing
- [ ] T094 **Git Commit & Push**: Review `git status`, commit the completed application, tests, documentation, and `.github/workflows/ci.yml` (`docs: finalize readme, architecture docs, screenshots, and ci workflow`), and push to the public `pulse-api` GitHub repository
- [ ] T095 **GitHub Actions Verification & Honest Reporting**: Verify the triggered GitHub Actions CI workflow on `pulse-api` after push and record the actual observed CI outcome honestly in `docs/testing-report.md` (committing the updated CI observation record cleanly if updated)

**Checkpoint**: PulseAPI is complete, verified, reproducible, and ready for Frigga Cloud submission.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Scaffolding)** → blocks all subsequent phases
- **Phase 2 (Models & Indexes)** → depends on Phase 1; blocks Phases 3–7
- **Phase 3 (Auth & Middleware)** → depends on Phase 2; blocks Phases 4–7 & 11
- **Phase 4 (Endpoint CRUD)** → depends on Phase 3; blocks Phases 5–7 & 11
- **Phase 5 (SSRF & Monitor Client)** → depends on Phase 4 (`urlValidator`); blocks Phase 6
- **Phase 6 (Scheduler & Engine)** → depends on Phase 4 (`endpointMutex`) & Phase 5 (`monitorClient`); blocks Phase 7 & 11
- **Phase 7 (History & Analytics APIs)** → depends on Phase 2 (`MonitoringCheckResult`) & Phase 6; blocks Phase 11
- **Phase 8 (Design System & Atoms/Molecules)** → depends on Phase 1 only (**can run in parallel with Phases 2–7!**)
- **Phase 9 (Auth UI & Layouts)** → depends on Phase 8
- **Phase 10 (Dashboard & Details UI)** → depends on Phase 8 & Phase 9
- **Phase 11 (Frontend–Backend Integration)** → depends on Phase 7 & Phase 10
- **Phase 12 (Automated Testing & Debugging)** → unit tests (`T079`) can start after Phases 5/7; full integration suite depends on Phase 6/7/11
- **Phase 13 (CI, Docs, Screenshots & Submission)** → depends on Phase 11 & Phase 12

### Critical Path (Shortest Path to Functional Demo & Submission)

`Phase 1 (T001–T008)` → `Phase 2 (T009–T015)` → `Phase 3 (T016–T024)` → `Phase 4 (T025–T032)` → `Phase 5 (T033–T037)` → `Phase 6 (T038–T043)` → `Phase 7 (T044–T049)` → `Phase 11 (T073–T077)` → `Phase 12 (T078–T087)` → `Phase 13 (T088–T095)`
*(Frontend Phases 8–10 execute concurrently or immediately adjacent to Phases 3–7 without blocking backend milestones.)*

### Parallel Execution Examples

- **Backend + Frontend Track Split**: After Phase 1 (`T008`), frontend design system (`T050`–`T056`) can proceed in parallel with backend models and auth (`T011`–`T022`).
- **Within Phase 2**: `T011` (`User`), `T012` (`MonitoredEndpoint`), `T013` (`MonitoringCheckResult`), and `T014` (`RevokedToken`) have zero inter-dependencies and run in parallel.
- **Within Phase 10**: `T065` (`SummaryMetricsBar` + `RecentFailuresList`), `T066` (`ResponseTimeChart`), `T067` (`EndpointTable`), `T068` (`EndpointDrawer`), and `T069` (`CheckHistoryTable`) touch separate organism files and run in parallel.
- **Within Phase 12**: `T079` (unit), `T080` (auth integration), `T081` (endpoints integration), `T083` (analytics integration), and `T084` (client unit) run in parallel once `T078` (`setup.ts`) is ready.

### Code0 Activity Checkpoints (5 Genuine Activities)

1. **Activity #1 (`T006`)**: Architecture & security review (already received; document accepted/rejected recommendations & `plan.md` influence).
2. **Activity #3 (`T015`)**: MongoDB schema & database integration review (Phase 2).
3. **Activity #2 (`T030`)**: Backend API development & contract review (Phase 4).
4. **Activity #4 (`T036`)**: Security review, debugging & refactoring of SSRF/DNS-pinning client (Phase 5).
5. **Activity #5 (`T085`)**: Automated test development, security/race verification & bug fixes (Phase 12).

*(Note: Activities #2 and #3 appear in execution order — MongoDB models in Phase 2 followed by Endpoint CRUD APIs in Phase 4 — matching the natural dependency flow while keeping all 5 planned activities distinct.)*
