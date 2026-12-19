# PulseAPI Architecture

## Overview

PulseAPI is a TypeScript-based MERN web application organized as a monorepo containing independent React client and Express server packages.

## Architectural Responsibilities

| Layer | Responsibility |
|---|---|
| React pages | User interfaces and workflows |
| Components | Reusable UI elements and charts |
| Context providers | Authentication and theme state |
| Frontend services | Typed API communication |
| Express routes | HTTP request routing |
| Middleware | Authentication, CSRF, origin checks, validation-related error handling |
| Controllers | HTTP request and response coordination |
| Services | Business logic, persistence, monitoring, analytics |
| Models | MongoDB schemas and persistence |
| Jobs | Scheduled monitoring dispatch |
| Utilities | JWT, cookies, network policy, endpoint locking |

## Database Model

~~~mermaid
erDiagram
    USER ||--o{ MONITORED_ENDPOINT : owns
    MONITORED_ENDPOINT ||--o{ MONITORING_CHECK_RESULT : produces

    USER {
        ObjectId id
        string name
        string email
        string passwordHash
    }

    MONITORED_ENDPOINT {
        ObjectId id
        ObjectId userId
        string name
        string url
        string status
        number intervalMinutes
        date nextRunAt
        number urlGeneration
    }

    MONITORING_CHECK_RESULT {
        ObjectId id
        ObjectId endpointId
        ObjectId userId
        boolean success
        number statusCode
        number responseTime
        date checkedAt
        date expiresAt
    }

    REVOKED_TOKEN {
        string jti
        date expiry
    }
~~~

This diagram is conceptual and omits internal lock fields and other secondary attributes.

MongoDB stores accounts, endpoints, monitoring observations, and revoked authentication tokens.

Indexes support efficient lookup and retention. Monitoring observations expire after 30 days using TTL-based cleanup.

## Authentication Workflow

~~~mermaid
sequenceDiagram
    participant U as User
    participant C as React Client
    participant A as Express API
    participant D as MongoDB

    U->>C: Submit credentials
    C->>A: Authentication request
    A->>D: Find user
    A->>A: Verify bcrypt password
    A-->>C: Set JWT and CSRF cookies
    C->>A: Authenticated API request
    A->>A: Verify token and access rights
    A-->>C: Return authorized data
~~~

JWTs are stored in HTTP-only cookies. Mutating authenticated requests require CSRF verification. Logout records the token identifier in the revoked-token collection.

## Monitoring Workflow

~~~mermaid
sequenceDiagram
    participant S as Scheduler or manual request
    participant M as Monitoring Engine
    participant D as MongoDB
    participant N as Network Safety Policy
    participant T as Target API

    S->>M: Dispatch check
    M->>D: Acquire endpoint lease
    M->>N: Validate target and resolve DNS
    N->>T: GET using approved destination
    T-->>M: HTTP result
    M->>D: Verify generation and lock token
    M->>D: Persist endpoint status and check in transaction
    M->>D: Release owned lease
~~~

The monitoring engine maintains a maximum of five active workers and 25 queued checks. A pending-endpoint set prevents duplicate checks.

Endpoint locks are held for short database operations, not for the full outbound network request. URL generation and lock tokens prevent stale results from being committed after endpoint replacement or deletion.

## Analytics

Dashboard analytics aggregate actual monitoring observations from the selected period.

- Uptime is weighted by completed checks.
- Response-time averages exclude missing timings.
- Endpoint status reflects the latest completed observation.
- Monitoring history is sorted newest first and paginated.
- Missing observation periods are represented as chart gaps where detectable.

## Design Tradeoffs

A modular monolith was selected instead of microservices to reduce operational complexity and support reproducible local development within the assessment scope.

The architecture assumes one running monitoring process. Distributed workers, durable external queues, multi-region monitoring, and notification delivery are possible future enhancements rather than current features.
