# REST API Contracts: PulseAPI

**Feature**: `001-api-health-monitoring` | **Base Path**: `/api` | **Format**: `application/json`

## 1. Common Conventions

### 1.1 Authentication & CSRF Security
- **Session Cookie**: `pulseapi_token` (`httpOnly: true`, `sameSite: 'strict'`, `secure` in `production`, `maxAge: 24h`, signed JWT with `sub`, `jti`, `iat`, `exp`).
- **CSRF Protection**: `POST /api/auth/register` and `POST /api/auth/login` also set a readable `pulseapi_csrf` cookie (`sameSite: 'strict'`, `httpOnly: false`). All authenticated state-changing requests (`POST`, `PATCH`, `PUT`, `DELETE`) MUST satisfy:
  1. Valid `pulseapi_token` cookie (not expired, not in `RevokedToken`).
  2. `Origin` (or `Referer` origin) matches configured `CLIENT_ORIGIN` when present.
  3. `X-CSRF-Token` request header matches `pulseapi_csrf` cookie.
- **Rate Limits**:
  - Auth endpoints (`register`, `login`): stricter limit (e.g., `10` requests / `15 min` per IP).
  - General authenticated API: standard limit (e.g., `120` requests / `1 min` per IP/user).
  - Manual checks: `30-second` per-endpoint cooldown enforced server-side.

### 1.2 Standard Response Envelopes

**Success**:
```json
{
  "success": true,
  "data": {}
}
```

**Error**:
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Human-readable safe error message",
    "details": [{ "field": "url", "message": "URL must use http or https" }]
  }
}
```

Common HTTP Status Codes: `200 OK`, `201 Created`, `400 Bad Request`, `401 Unauthorized`, `403 Forbidden`, `404 Not Found`, `409 Conflict`, `429 Too Many Requests`, `500 Internal Server Error` (generic safe message, no stack trace), `503 Service Unavailable`.

---

## 2. Authentication Endpoints

### 2.1 Register — `POST /api/auth/register`
- **Auth**: Public | **CSRF**: Exempt (issues new session + CSRF cookie)
- **Request Body (Zod)**:
  ```json
  {
    "name": "Ada Lovelace",
    "email": "ada@example.com",
    "password": "StrongPassword123"
  }
  ```
  - `name`: trimmed string, `2..80` chars.
  - `email`: trimmed, lowercased, valid email, max `254` chars.
  - `password`: string, min `8` chars, max `72` UTF-8 bytes (no silent truncation).
- **Success (`201 Created`)**: Sets `pulseapi_token` and `pulseapi_csrf` cookies; returns `{ user: { id, name, email, createdAt } }`.
- **Failures**: `400` validation error; `409` email already registered; `429` rate limit exceeded.

### 2.2 Login — `POST /api/auth/login`
- **Auth**: Public | **CSRF**: Exempt (issues new session + CSRF cookie)
- **Request Body (Zod)**:
  ```json
  {
    "email": "ada@example.com",
    "password": "StrongPassword123"
  }
  ```
- **Success (`200 OK`)**: Sets `pulseapi_token` and `pulseapi_csrf` cookies; returns `{ user: { id, name, email, createdAt } }`.
- **Failures**: `400` validation error; `401` invalid credentials (`"Invalid email or password"` — never discloses whether email exists); `429` rate limit exceeded.

### 2.3 Logout — `POST /api/auth/logout`
- **Auth**: Required | **CSRF**: Required
- **Request Body**: None
- **Behavior**: Records `jti` + `exp` in `RevokedToken` (TTL-indexed) and clears `pulseapi_token` and `pulseapi_csrf` cookies.
- **Success (`200 OK`)**: `{ "message": "Signed out successfully" }`.
- **Failures**: `401` missing/invalid/revoked token; `403` CSRF/origin failure.

### 2.4 Current Authenticated User — `GET /api/auth/me`
- **Auth**: Required | **CSRF**: N/A
- **Success (`200 OK`)**: `{ "user": { "id": "...", "name": "...", "email": "...", "createdAt": "..." } }`.
- **Failures**: `401` unauthenticated, expired, or revoked token.

---

## 3. Endpoint Management & Monitoring Endpoints

All `/api/endpoints*` routes require valid authentication (`401` if missing/invalid/revoked) and enforce strict ownership (`endpoint.userId === req.user.id`, returning `404` or `403` without disclosing existence/data of another user's resource — consistently returning `404 ENDPOINT_NOT_FOUND` on cross-user or missing IDs prevents resource enumeration).

### 3.1 Create Endpoint — `POST /api/endpoints`
- **Auth**: Required | **CSRF**: Required
- **Request Body (Zod)**:
  ```json
  {
    "name": "GitHub Zen API",
    "url": "https://api.github.com/zen",
    "description": "Public health probe",
    "intervalMinutes": 5
  }
  ```
  - `name`: trimmed string, `1..100` chars.
  - `url`: public `http:` or `https:` URL, ports `80`/`443` only, no embedded credentials, passes static + pre-save DNS SSRF validation, max `2048` chars.
  - `description`: optional string, max `300` chars.
  - `intervalMinutes`: `1 | 5 | 15` (defaults to `5` if omitted).
- **Behavior**: Enforces max `10` endpoints per user; persists endpoint with `status: 'Pending'`, `urlGeneration: 1`, `nextRunAt: now + intervalMinutes * 60_000`; dispatches an immediate non-blocking initial check (`trigger: 'initial'`) through the unified monitoring dispatcher (remaining recoverable as `Pending` if queue-saturated or restarted).
- **Success (`201 Created`)**: Returns created endpoint DTO (`{ endpoint }`).
- **Failures**: `400` validation or SSRF/unsafe-destination error; `409` per-user limit of `10` endpoints reached (`ENDPOINT_LIMIT_REACHED`); `401`/`403`.

### 3.2 List Endpoints — `GET /api/endpoints`
- **Auth**: Required
- **Query Parameters (Zod)**:
  - `search`: optional string (case-insensitive substring match on `name` or `url`)
  - `status`: optional `'all' | 'Pending' | 'Operational' | 'Down'` (default `'all'`)
  - `sortBy`: optional `'name' | 'status' | 'lastResponseTimeMs' | 'lastCheckedAt' | 'createdAt'` (default `'createdAt'`)
  - `sortOrder`: optional `'asc' | 'desc'` (default `'desc'`)
- **Success (`200 OK`)**:
  ```json
  {
    "success": true,
    "data": {
      "endpoints": [
        {
          "id": "...",
          "name": "GitHub Zen API",
          "url": "https://api.github.com/zen",
          "description": "Public health probe",
          "intervalMinutes": 5,
          "status": "Operational",
          "isStale": false,
          "checkInProgress": false,
          "lastCheckedAt": "2026-12-17T11:30:00.000Z",
          "lastResponseTimeMs": 142,
          "lastStatusCode": 200,
          "lastErrorMessage": null,
          "lastManualCheckAt": null,
          "recentChecks": [
            { "checkedAt": "...", "isSuccess": true, "responseTimeMs": 142 }
          ],
          "createdAt": "...",
          "updatedAt": "..."
        }
      ],
      "totalCount": 1
    }
  }
  ```
  - `recentChecks`: up to latest `14` completed checks per endpoint for compact spark-bar indicators.

### 3.3 Get Endpoint Details & Per-Endpoint Analytics — `GET /api/endpoints/:id`
- **Auth**: Required
- **Query Parameters**: `window`: `'24h' | '7d'` (default `'24h'`)
- **Success (`200 OK`)**:
  Returns `{ endpoint, analytics }`:
  - `endpoint`: full endpoint DTO (`id`, `name`, `url`, `description`, `intervalMinutes`, `status`, `isStale`, `checkInProgress`, `lastCheckedAt`, `lastResponseTimeMs`, `lastStatusCode`, `lastErrorMessage`, `lastManualCheckAt`, `manualCooldownRemainingSeconds`, `createdAt`, `updatedAt`).
  - `analytics`:
    ```json
    {
      "window": "24h",
      "scope": "endpoint",
      "totalChecks": 24,
      "successfulChecks": 23,
      "failedChecks": 1,
      "uptimePercentage": 95.83,
      "avgResponseTimeMs": 148,
      "trend": [
        {
          "bucketStart": "2026-12-17T10:00:00.000Z",
          "avgResponseTimeMs": 145,
          "totalChecks": 4,
          "successfulChecks": 4
        }
      ]
    }
    ```
    - When `totalChecks === 0`: `uptimePercentage: null` (UI renders `No Data`).
    - When no check has non-null `responseTimeMs`: `avgResponseTimeMs: null` (UI renders `No Data`).
- **Failures**: `400` invalid endpoint ID format; `404` not found / not owned.

### 3.4 Update Endpoint — `PATCH /api/endpoints/:id`
- **Auth**: Required | **CSRF**: Required
- **Request Body (Zod)**: Partial of `{ name, url, description, intervalMinutes, confirmHistoryReset?: boolean }` (at least one field required).
- **Behavior**:
  - If `url` is unchanged (or omitted): updates metadata/interval, preserves existing `MonitoringCheckResult` history and `status`.
  - If `url` differs from stored URL:
    - Requires `confirmHistoryReset: true` (returns `400 CONFIRMATION_REQUIRED` otherwise).
    - Validates new URL + DNS SSRF check.
    - Inside `endpointMutex` and a MongoDB transaction, deletes prior `MonitoringCheckResult` records for this endpoint, increments `urlGeneration`, resets `status: 'Pending'`, clears last check summary fields, sets `nextRunAt: now + intervalMinutes * 60_000`, clears `checkLockUntil`/`checkLockToken`, and dispatches a new initial check through the unified monitoring dispatcher.
- **Success (`200 OK`)**: `{ endpoint, historyReset: boolean }`.
- **Failures**: `400` validation/SSRF/missing confirmation; `404` not found / not owned.

### 3.5 Delete Endpoint — `DELETE /api/endpoints/:id`
- **Auth**: Required | **CSRF**: Required
- **Behavior**: Inside `endpointMutex` and a MongoDB transaction, deletes `MonitoredEndpoint` (owned by user) and all associated `MonitoringCheckResult` documents; concurrent in-flight checks acquire `endpointMutex` and verify `{ _id, urlGeneration, checkLockToken }` inside a transaction before persistence so orphaned or stale results are discarded.
- **Success (`200 OK`)**: `{ "message": "Endpoint deleted successfully" }`.
- **Failures**: `400` invalid ID; `404` not found / not owned.

### 3.6 Manual Health Check — `POST /api/endpoints/:id/check`
- **Auth**: Required | **CSRF**: Required
- **Behavior**:
  - Verifies ownership (`404` otherwise).
  - Enforces `30-second` cooldown since `lastManualCheckAt` (`429 COOLDOWN_ACTIVE` with `retryAfterSeconds` if remaining).
  - Prevents duplicate queued or active checks for the same endpoint (`409 CHECK_IN_PROGRESS`).
  - Submits the job to the shared monitoring dispatcher (`5` concurrent workers, bounded queue of `25` waiting checks). If the queue is full (`25` waiting), immediately rejects with `503 SERVICE_BUSY` (no check persisted).
  - Once a worker slot is obtained, acquires an ownership-tagged `45-second` lease (`checkLockUntil`, `checkLockToken`), executes `monitorClient` (`10s` deadline, `64 KiB` cap, redirects disabled, DNS pinned), synchronizes result persistence inside `endpointMutex` + MongoDB transaction verifying `{ _id, urlGeneration, checkLockToken }`, and releases only its own lease in `finally`.
- **Success (`200 OK`)**: `{ endpoint, checkResult }` returned upon check completion.
- **Failures**: `404` not found / not owned; `409 CHECK_IN_PROGRESS`; `429 COOLDOWN_ACTIVE`; `503 SERVICE_BUSY` (bounded monitoring queue saturated).

### 3.7 Monitoring History — `GET /api/endpoints/:id/history`
- **Auth**: Required
- **Query Parameters (Zod)**:
  - `page`: integer `>= 1` (default `1`)
  - `limit`: integer fixed/capped `1..20` (default `20`)
  - `outcome`: optional `'all' | 'success' | 'failure'` (default `'all'`)
- **Success (`200 OK`)**:
  ```json
  {
    "success": true,
    "data": {
      "items": [
        {
          "id": "...",
          "trigger": "scheduled",
          "checkedAt": "2026-12-17T11:30:00.000Z",
          "isSuccess": false,
          "statusCode": null,
          "responseTimeMs": null,
          "failureReason": "Request timed out after 10s"
        }
      ],
      "pagination": {
        "page": 1,
        "limit": 20,
        "totalItems": 47,
        "totalPages": 3,
        "hasNextPage": true,
        "hasPrevPage": false
      }
    }
  }
  ```
- **Failures**: `400` invalid query/ID; `404` not found / not owned.

---

## 4. Dashboard Analytics Endpoint

### 4.1 Fleet Dashboard Analytics — `GET /api/analytics/dashboard`
- **Auth**: Required
- **Query Parameters (Zod)**: `window`: `'24h' | '7d'` (default `'24h'`)
- **Success (`200 OK`)**:
  ```json
  {
    "success": true,
    "data": {
      "window": "24h",
      "scope": "fleet",
      "uptimeWeighting": "check-weighted",
      "summary": {
        "totalEndpoints": 4,
        "operationalCount": 3,
        "downCount": 1,
        "pendingCount": 0,
        "staleCount": 0,
        "totalChecks": 120,
        "successfulChecks": 116,
        "uptimePercentage": 96.67,
        "avgResponseTimeMs": 164
      },
      "trend": [
        {
          "bucketStart": "2026-12-17T10:00:00.000Z",
          "avgResponseTimeMs": 158,
          "totalChecks": 12,
          "successfulChecks": 12
        }
      ],
      "recentFailures": [
        {
          "id": "...",
          "endpointId": "...",
          "endpointName": "Payments Sandbox",
          "endpointUrl": "https://api.example.com/health",
          "checkedAt": "2026-12-17T11:25:00.000Z",
          "statusCode": 503,
          "failureReason": "HTTP 503 Service Unavailable"
        }
      ]
    }
  }
  ```
  - `uptimePercentage` is `null` when `totalChecks === 0`.
  - `avgResponseTimeMs` is `null` when zero checks in the window have a non-null `responseTimeMs`.
  - `recentFailures`: up to `10` newest failed checks within the user's endpoints for the selected window.

---

## 5. System Health Endpoint

### 5.1 Service Health — `GET /api/health`
- **Auth**: Public
- **Success (`200 OK`)**: `{ "status": "ok", "database": "connected" | "disconnected", "timestamp": "..." }`.
