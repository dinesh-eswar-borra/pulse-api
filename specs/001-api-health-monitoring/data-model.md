# Phase 1 Data Model: PulseAPI

**Feature**: `001-api-health-monitoring` | **Date**: 2026-12-17 | **Database**: MongoDB (Mongoose ODM)

## 1. Entity Relationship Overview

```text
User (1) ────────< (0..10) MonitoredEndpoint (1) ────────< (0..N, 30d TTL) MonitoringCheckResult
  │
  └─ Owns resources strictly via userId; RevokedToken tracks logged-out JWT IDs until expiry
```

All timestamps are stored as UTC `Date` values (`timestamps: true` on `User` and `MonitoredEndpoint`, explicit `checkedAt` and `expiresAt` on `MonitoringCheckResult`).

---

## 2. Collection Schemas & Validation Rules

### 2.1 `User` (`users`)

Represents a registered developer account.

| Field | Type | Constraints / Validation | Notes |
|---|---|---|---|
| `_id` | `ObjectId` | Auto-generated primary key | |
| `name` | `String` | Required, trimmed, `2..80` chars | Display name |
| `email` | `String` | Required, trimmed, lowercased, valid email format, max `254` chars | Normalized before uniqueness check |
| `passwordHash` | `String` | Required, `select: false` | Bcrypt hash (cost factor `12`); raw password validated `>= 8` chars and `<= 72` UTF-8 bytes prior to hashing |
| `createdAt` | `Date` | Auto-managed | UTC |
| `updatedAt` | `Date` | Auto-managed | UTC |

**Indexes**:
- `{ email: 1 }` — `unique: true`

---

### 2.2 `MonitoredEndpoint` (`monitoredendpoints`)

Represents an authorized public HTTP/HTTPS target monitored for a single user.

| Field | Type | Constraints / Validation | Notes |
|---|---|---|---|
| `_id` | `ObjectId` | Auto-generated primary key | |
| `userId` | `ObjectId` | Required, `ref: 'User'`, immutable | Owner isolation key |
| `name` | `String` | Required, trimmed, `1..100` chars | Friendly label |
| `url` | `String` | Required, trimmed, max `2048` chars | Public `http:`/`https:`, ports `80`/`443` only, no embedded credentials |
| `description` | `String` | Optional, trimmed, max `300` chars, default `""` | |
| `intervalMinutes` | `Number` | Required, enum `[1, 5, 15]`, default `5` | Supported MVP frequencies |
| `urlGeneration` | `Number` | Required, integer `>= 1`, default `1` | Incremented on confirmed URL change to fence stale in-flight checks |
| `status` | `String` | Required, enum `['Pending', 'Operational', 'Down']`, default `'Pending'` | Mapped to `Operational (Up)` in UI |
| `lastCheckedAt` | `Date \| null` | Default `null` | Timestamp of most recent completed check |
| `lastResponseTimeMs` | `Number \| null` | Default `null`, integer `>= 0` when set | `null` if latest check failed without response time |
| `lastStatusCode` | `Number \| null` | Default `null`, integer `100..599` when set | `null` on DNS/network/timeout/SSRF failure |
| `lastErrorMessage` | `String \| null` | Default `null`, max `240` chars | Sanitized failure summary |
| `lastManualCheckAt` | `Date \| null` | Default `null` | Enforces `30-second` manual cooldown |
| `nextRunAt` | `Date` | Required | Initialized to `now + intervalMinutes * 60_000` on creation and confirmed URL reset so scheduler ticks do not race initial checks |
| `checkLockUntil` | `Date \| null` | Default `null` | Atomic `45-second` execution safety lease (`now + 45_000 ms`), acquired after obtaining a worker slot |
| `checkLockToken` | `String \| null` | Default `null` | Unique lease-owner UUID preventing expired workers from clearing another worker's lease in `finally` |
| `createdAt` | `Date` | Auto-managed | UTC |
| `updatedAt` | `Date` | Auto-managed | UTC |

**Indexes**:
- `{ userId: 1, createdAt: -1 }` — Fast user-scoped listing and enforcing the `10` endpoint per-user limit
- `{ userId: 1, status: 1 }` — Status-filtered dashboard queries
- `{ nextRunAt: 1, checkLockUntil: 1 }` — Scheduler polling for due unlocked endpoints

**Derived Read-Only Properties (Computed in Service/DTO)**:
- `isStale`: `status !== 'Pending' && lastCheckedAt !== null && (now - lastCheckedAt) > ((intervalMinutes * 2 + 1) * 60_000)`
- `checkInProgress`: `Boolean(checkLockUntil && checkLockUntil.getTime() > now)` (or currently queued/running in dispatcher)
- `manualCooldownRemainingSeconds`: `lastManualCheckAt ? Math.max(0, Math.ceil((lastManualCheckAt.getTime() + 30_000 - now) / 1000)) : 0`

---

### 2.3 `MonitoringCheckResult` (`monitoringcheckresults`)

Immutable historical record of a completed health check. Retained for `30 days`.

| Field | Type | Constraints / Validation | Notes |
|---|---|---|---|
| `_id` | `ObjectId` | Auto-generated primary key | |
| `endpointId` | `ObjectId` | Required, `ref: 'MonitoredEndpoint'` | Target endpoint |
| `userId` | `ObjectId` | Required, `ref: 'User'` | Denormalized owner key for fast fleet analytics |
| `urlGeneration` | `Number` | Required, integer `>= 1` | Generation snapshot at check dispatch |
| `trigger` | `String` | Required, enum `['initial', 'scheduled', 'manual']` | Execution source |
| `checkedAt` | `Date` | Required, default `Date.now` | UTC check completion timestamp |
| `isSuccess` | `Boolean` | Required | `true` iff HTTP `200..299` within `10s` & `64 KiB` |
| `statusCode` | `Number \| null` | Default `null` | HTTP status code if received (`3xx` recorded as `!isSuccess`) |
| `responseTimeMs` | `Number \| null` | Default `null` | Whole ms via monotonic timer; `null` if no HTTP response received |
| `failureReason` | `String \| null` | Default `null`, max `240` chars | Safe sanitized error message when `!isSuccess` |
| `expiresAt` | `Date` | Required | Set to `checkedAt + 30 days` |

**Indexes**:
- `{ endpointId: 1, checkedAt: -1 }` — Endpoint details history (`20`/page newest first) and per-endpoint analytics
- `{ userId: 1, checkedAt: -1 }` — Fleet-wide `24h` / `7d` analytics and recent failures list
- `{ expiresAt: 1 }` — `expireAfterSeconds: 0` (MongoDB TTL 30-day automatic purge)

---

### 2.4 `RevokedToken` (`revokedtokens`)

Lightweight server-side revocation table populated on logout and automatically purged on JWT expiration.

| Field | Type | Constraints / Validation | Notes |
|---|---|---|---|
| `_id` | `ObjectId` | Auto-generated | |
| `jti` | `String` | Required | Unique JWT ID from logged-out token |
| `expiresAt` | `Date` | Required | Matches token `exp` claim |

**Indexes**:
- `{ jti: 1 }` — `unique: true`
- `{ expiresAt: 1 }` — `expireAfterSeconds: 0` (MongoDB TTL auto-cleanup)

---

## 3. State Transitions & Lifecycle Rules

```text
  [Endpoint Created] ──(initial check queued)──▶ Pending
                                                    │
                    ┌───────────────────────────────┴───────────────────────────────┐
                    ▼ (HTTP 200–299)                                                ▼ (Non-2xx / 3xx / Timeout / DNS / SSRF)
             Operational (Up) ◀──────────(subsequent check succeeds)──────────▶   Down
                    │                                                               │
                    └───────────────────(Confirmed URL Change)──────────────────────┘
                                                    │
                                                    ▼
                              History Cleared, urlGeneration += 1, Status = Pending
```

- **Metadata/Interval Edit** (`name`, `description`, `intervalMinutes`): Preserves `MonitoringCheckResult` history and current `status`; recomputes `nextRunAt` if `intervalMinutes` changed.
- **Confirmed URL Change**: Requires `confirmHistoryReset: true` in API payload; executes inside `endpointMutex` and a MongoDB transaction to delete all `MonitoringCheckResult` documents for `endpointId`, increment `urlGeneration`, reset `status` to `'Pending'`, clear `lastCheckedAt`/`lastResponseTimeMs`/`lastStatusCode`/`lastErrorMessage`, set `nextRunAt = now + intervalMinutes * 60_000`, clear `checkLockUntil`/`checkLockToken` to `null`, and dispatch a new initial check through the unified monitoring dispatcher.
- **Endpoint Deletion**: Executes inside `endpointMutex` and a MongoDB transaction to delete the `MonitoredEndpoint` document and all associated `MonitoringCheckResult` documents; any in-flight check acquires `endpointMutex` and verifies `{ _id, urlGeneration, checkLockToken }` inside a MongoDB transaction before inserting `MonitoringCheckResult`, discarding stale/deleted results cleanly.
- **Stale Observation**: Does **not** alter `status` in MongoDB; surfaces `isStale: true` in API responses while preserving last observed `Operational` or `Down` status.
