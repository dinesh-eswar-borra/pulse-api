# Quickstart & Validation Guide: PulseAPI

**Feature**: `001-api-health-monitoring` | **Date**: 2026-12-17

This guide defines the local setup, test execution, production build, and end-to-end validation steps to verify PulseAPI once implemented.

## 1. Prerequisites

- **Node.js**: v22+ or v24 LTS (`node -v` — verified locally `v24.19.0`)
- **npm**: v10+ (`npm -v` — verified locally `11.17.0`)
- **MongoDB Atlas**: Free M0 cluster connection string for local application runtime (provides replica-set transactions out of the box; automated tests use `MongoMemoryReplSet` via `mongodb-memory-server` without requiring Docker or Atlas)

## 2. Environment Configuration

Copy placeholders (never commit real `.env` files):

- `server/.env` (from `server/.env.example`):
  - `NODE_ENV=development`
  - `PORT=5000`
  - `MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/pulseapi?retryWrites=true&w=majority`
  - `JWT_SECRET=<at-least-32-char-random-secret>`
  - `JWT_EXPIRES_IN=24h`
  - `CLIENT_ORIGIN=http://localhost:5173`
  - `MONITOR_CRON_SCHEDULE=*/30 * * * * *` (or `*/15 * * * * *` scheduler tick)
- `client/.env` (optional in local dev since Vite proxies `/api` to `http://localhost:5000`):
  - `VITE_API_BASE_URL=/api`

## 3. Planned Development & Verification Commands

*(Commands will be wired in `server/package.json` and `client/package.json` during implementation.)*

- **Install from lockfiles**:
  - `npm ci --prefix server`
  - `npm ci --prefix client`
- **Run development servers** (two terminals):
  - Backend: `npm run dev --prefix server` (`http://localhost:5000`)
  - Frontend: `npm run dev --prefix client` (`http://localhost:5173`, proxying `/api`)
- **Automated Quality & Test Gates**:
  - Lint & Format check: `npm run lint --prefix server`, `npm run lint --prefix client`, `npm run format:check --prefix server`, `npm run format:check --prefix client`
  - Typecheck: `npm run typecheck --prefix server`, `npm run typecheck --prefix client`
  - Automated Tests: `npm test --prefix server` (Vitest + Supertest + `MongoMemoryReplSet`), `npm test --prefix client`
  - Production Builds: `npm run build --prefix server`, `npm run build --prefix client`

## 4. End-to-End Validation Scenarios

1. **Auth & Session Security**: Register user -> verify normalized lowercase email uniqueness -> reload browser (session persists via `httpOnly` cookie) -> logout -> confirm `/api/auth/me` returns `401` and revoked token is rejected.
2. **SSRF & Validation Rejection**: Attempt creating endpoints targeting `http://127.0.0.1:8080`, `http://169.254.169.254/latest/meta-data`, `http://10.0.0.1`, `https://user:pass@example.com`, `ftp://example.com`, and `https://example.com:8443` -> verify all are rejected with `400` and zero outbound sockets are opened.
3. **Monitoring & Redirect Failure**: Add a healthy public endpoint (e.g., `https://httpstat.us/200` or `https://api.github.com/zen`) and a `302` redirect endpoint -> verify healthy transitions `Pending -> Operational (Up)` with `ms` latency, while `3xx` records as `Down` without following redirects.
4. **Manual Cooldown & Race Fencing**: Trigger manual check -> confirm `30s` cooldown blocks immediate re-trigger (`429`); edit URL with confirmation -> confirm history clears, status resets to `Pending`, and stale checks do not leak; delete endpoint -> confirm history cleanup.
5. **Analytics & Visual QA**: Switch `Last 24 hours` ↔ `Last 7 days` -> confirm check-weighted uptime and whole-ms latency exclude `null` timings and show `No Data` when empty; inspect dark/light themes across `1280px`, `768px`, and `375px` viewports with zero horizontal overflow.

For schema fields and API payloads, see [data-model.md](./data-model.md) and [api-contracts.md](./contracts/api-contracts.md).
