# Phase 0 Technical Research: PulseAPI

**Feature**: `001-api-health-monitoring` | **Date**: 2026-12-17 | **Status**: Complete

This document resolves all technical design decisions, security mechanics, and dependency tradeoffs required to implement PulseAPI within the December 19, 2026 deadline while complying with the ratified constitution and Code0 review findings.

## 1. Authentication, Cookie Storage, CSRF, and Logout Revocation

- **Decision**: Issue signed JWTs (`HS256`, 24-hour max lifetime) stored exclusively in `httpOnly` cookies (`pulseapi_token`), paired with `SameSite=Strict`, `Secure` in production, a double-submit CSRF token (`pulseapi_csrf` cookie + `X-CSRF-Token` header), `Origin`/`Referer` validation on state-changing routes, and a MongoDB TTL-backed `RevokedToken` collection keyed by JWT `jti`.
- **Rationale**: Storing JWTs in `localStorage` exposes credentials to XSS. `httpOnly` + `SameSite=Strict` prevents script read access and cross-site cookie submission. Using Vite's dev proxy (`/api` → Express `localhost:5000`) makes local development same-origin on `http://localhost:5173`, allowing `SameSite=Strict` to function identically in local dev (`secure: false`) and HTTPS production (`secure: true`) without relaxing cookie policies. Adding a `RevokedToken` TTL record on `POST /api/auth/logout` provides immediate server-side session invalidation without introducing Redis or revoking unrelated valid sessions.
- **Alternatives Considered**:
  - `localStorage` bearer tokens: Rejected due to XSS token-theft exposure (flagged in Code0 review).
  - Redis session store: Rejected per Constitution Principle II (Redis prohibited).
  - User-level `tokenVersion` counter: Simpler single field, but logging out on one device would invalidate all other sessions; TTL `RevokedToken` by `jti` isolates logout to the active token and auto-purges after 24 hours.

## 2. Secure Outbound HTTP Monitoring Client & SSRF / DNS-Rebinding Prevention

- **Decision**: Implement a dedicated outbound monitor client (`server/src/services/monitorClient.ts`) using Node.js native `node:http`, `node:https`, and `node:dns/promises` combined with `ipaddr.js` for IPv4/IPv6 CIDR validation.
- **Rationale**: Generic HTTP wrappers such as `axios` trigger internal DNS resolution inside `follow-redirects` or Node's default `dns.lookup` at connect time, creating a TOCTOU DNS-rebinding window and inconsistent redirect/body-cap handling. Using `node:http`/`node:https` directly enables:
  1. Parsing the URL strictly: `http:` or `https:` only, no embedded username/password, standard ports `80` / `443` only.
  2. Resolving DNS once via `dns.lookup(hostname, { all: true, verbatim: true })` (if the hostname is already an IP literal, parsing it directly without DNS) and validating **every** returned IPv4/IPv6 address (including IPv4-mapped IPv6 `::ffff:x.x.x.x`) with `ipaddr.js` so only `unicast` public ranges are allowed (blocking loopback, private/RFC1918, link-local/`169.254.0.0/16` cloud metadata, CGNAT `100.64.0.0/10`, ULA `fc00::/7`, multicast, unspecified, and reserved blocks).
  3. Pinning the socket connection via a custom `lookup` callback passed to `http.request` / `https.request` so Node connects exclusively to the vetted IP without performing a second DNS lookup, while keeping `headers.Host` and TLS `servername` (SNI) set to the original hostname and keeping `rejectUnauthorized: true` (default TLS certificate verification intact).
  4. Disabling redirects naturally (`node:http`/`node:https` do not auto-follow `3xx`), classifying `300–399` as failed checks.
  5. Enforcing a single `10,000 ms` total deadline covering DNS lookup, TCP/TLS handshake, headers, and up to `65,536` bytes (`64 KiB`) of response body read before calling `res.destroy()` and discarding buffered chunks.
- **Alternatives Considered**:
  - `axios` with custom `httpAgent`: Harder to enforce a combined 10s deadline across DNS + TLS + body stream and unnecessary wrapper overhead when `node:http`/`node:https` does this natively in ~120 lines.
  - Custom `net.Socket` raw HTTP: Unnecessary re-implementation of HTTP/1.1 framing and TLS verification.

## 3. Single-Process Dispatcher, Restart Recovery & Synchronized Persistence

- **Decision**: Coordinate initial, manual, and scheduled checks through one unified monitoring dispatcher (`monitorService` + `concurrencySemaphore`: max `5` concurrent workers, bounded queue of `25` waiting checks) driven by a single `node-cron` ticker (`*/15 * * * * *`), combined with an in-process per-endpoint mutex (`endpointMutex`) and MongoDB ACID transactions.
- **Rationale**:
  - **Duplicate & Queue Control**: An in-memory active/queued endpoint set prevents duplicate queued or concurrent checks for the same `endpointId`, while `monitorScheduler` queries/dispatches at most `availableQueueSlots` so the `25`-slot queue is never overflowed.
  - **Lease Acquisition & Safety**: Once a worker slot is obtained from the `5`-slot semaphore (and never before queuing), the worker acquires a `45-second` execution safety lease (`checkLockUntil = now + 45_000`, `checkLockToken = randomUUID()`). In `finally`, it releases only its own lease (`{ _id, checkLockToken }`) so an expired worker cannot clear a newer worker's lease.
  - **Initial Check & Recovery**: Endpoint creation and confirmed URL replacement initialize `nextRunAt = now + intervalMinutes * 60_000` so scheduler ticks do not race the dispatched initial check, while `monitorScheduler` recovers unlocked, unqueued `Pending` (`lastCheckedAt: null`) endpoints after restart or queue saturation without fabricating missed downtime checks.
  - **Synchronized Transactional Persistence**: `endpointMutex` is held **only** during short MongoDB transactions (`persistCheckResult`, `updateEndpointUrlAndReset`, `deleteEndpointCascade`), never during the `10s` outbound HTTP probe. Inside the persistence transaction, verifying `{ _id, urlGeneration, checkLockToken }` before inserting `MonitoringCheckResult` prevents TOCTOU orphans/stale contamination without any non-transactional fallback.
- **Alternatives Considered**:
  - Dynamic per-endpoint `cron.schedule()` instances: Prone to memory leaks, duplicate timers, and missed restart scheduling.
  - Acquiring `checkLockUntil` before semaphore queuing: Rejected because queue waiting could exhaust the execution lease mid-probe.
  - BullMQ / Redis queues: Prohibited by Constitution Principle II.

## 4. Stale Monitoring Indicator vs. Endpoint Availability Status

- **Decision**: Compute `isStale` dynamically on read (`status !== 'Pending' && lastCheckedAt !== null && (Date.now() - lastCheckedAt.getTime()) > (intervalMinutes * 2 + 1) * 60_000`) while preserving the last persisted `Operational` or `Down` status.
- **Rationale**: Redefining stale endpoints as `Pending` would erase the last observed operational/down state after a backend restart or outage. Computing `isStale` as a distinct display flag preserves accurate historical status while surfacing `lastCheckedAt` and warning users when monitoring observations are older than two expected intervals.

## 5. Analytics Aggregation & 30-Day Retention

- **Decision**: Use MongoDB TTL index (`expiresAt`, `expireAfterSeconds: 0`) for 30-day retention on `MonitoringCheckResult` and Mongoose aggregation pipelines for check-weighted uptime (`successful / total * 100`, rounded to 2 decimal places), average latency (`$avg` excluding `null` `responseTimeMs`, rounded to whole `ms`), and time-bucketed trends (`1h` buckets for `24h`, `6h` or `1d` buckets for `7d`).
- **Rationale**: TTL indexes offload retention cleanup to MongoDB natively without extra cron purge jobs. Denormalizing `userId` onto `MonitoringCheckResult` enables fast `$match: { userId, checkedAt: { $gte: windowStart } }` queries backed by `{ userId: 1, checkedAt: -1 }` without `$lookup` joins.

## 6. Isolated Test Database & CI Strategy

- **Decision**: Use `MongoMemoryReplSet` (single-node replica set via `mongodb-memory-server`) in Vitest integration suites as the default zero-Docker isolated database, supporting an optional `TEST_MONGODB_URI` replica-set override.
- **Rationale**: MongoDB multi-document ACID transactions (`session.withTransaction()`) require a replica set (provided natively by MongoDB Atlas in runtime and by `MongoMemoryReplSet` in automated tests without needing Docker locally). Supporting `MongoMemoryReplSet` locally on Windows avoids unsafe non-transactional fallbacks while keeping CI fast and secret-free.

## 7. Frontend Design System, Typography, and Data Fetching

- **Decision**: Use **Tailwind CSS v4** with `@tailwindcss/vite` and a CSS-first design system (`@import "tailwindcss";` + `@theme` mapped to centralized CSS custom properties in `client/src/styles/tokens.css` for dark-default and light themes), self-hosted `@fontsource-variable/geist` and `@fontsource-variable/geist-mono` fonts, Recharts with `ResponsiveContainer`, and custom hooks (`useAbortableFetch`, `useDashboardData`) using `AbortController` and single-flight guards for `~30s` active polling.
- **Rationale**: Tailwind v4 with `@tailwindcss/vite` eliminates legacy `tailwind.config.ts` and PostCSS boilerplate while integrating directly with CSS custom property tokens. Self-hosting Geist font packages ensures consistent typography in local and CI builds without relying on external CDNs. `AbortController` + single-flight tracking prevents overlapping 30-second dashboard polls and stale state updates after endpoint mutations or rapid window switches (`24h` ↔ `7d`).
