# PulseAPI Testing Report

## Verification Environment

- Windows development environment
- Node.js 24
- MongoDB Atlas for live application verification
- MongoDB Memory Server replica sets for automated integration testing
- Vitest and Supertest

## Automated Testing Results

Local execution date: December 18, 2026.

| Test file | Passed | Failed |
|---|---:|---:|
| api.integration.test.ts | 13 | 0 |
| monitorClient.unit.test.ts | 40 | 0 |
| monitorService.integration.test.ts | 7 | 0 |
| Total | 60 | 0 |

Final observed test-suite output:

~~~text
Test Files  3 passed (3)
Tests       60 passed (60)
Duration    2.77s
~~~

## Coverage Areas

### API Integration

- Health endpoint and unknown routes.
- Authentication and duplicate registration.
- Invalid credentials and request validation.
- Logout token revocation.
- CSRF and trusted-origin protection.
- Unauthorized endpoint access prevention.
- Endpoint creation, retrieval, updating, and deletion.
- Cross-user ownership isolation.
- Analytics and history calculations.
- Database cleanup following endpoint deletion.

Monitoring dispatch is mocked in this suite. Deterministic monitoring fixtures are inserted to verify analytics.

### Monitoring Client

- Non-public IPv4 and IPv6 destination rejection.
- Unsafe URL validation.
- Mixed public/private DNS result rejection.
- DNS failure and timeout handling.
- HTTP 200, 404, and 302 behavior.
- No automatic redirect following.
- Direct validated-IP connection and hostname preservation.

Network calls are mocked so tests do not access private networks or depend on third-party API availability.

### Monitoring Engine

- Successful and failed result persistence.
- Duplicate check prevention.
- Manual-check cooldown.
- Stale result fencing after URL-generation changes.
- Prevention of orphaned history after simulated deletion.
- Global worker and queue capacity enforcement.

The real monitoring engine and MongoDB transactions are exercised while the outbound probe is mocked.

## Live Functional Verification

| Workflow | Observed result |
|---|---|
| Registration and login | Successful |
| MongoDB connection | Successful |
| Public API monitoring | HTTP 200 and Operational |
| Failing API monitoring | HTTP 404 and Down |
| Monitoring history | Persisted records displayed |
| Endpoint details | Metrics, charts, and paginated history rendered |
| Backend restart | Existing database records preserved and monitoring resumed |
| Frontend development restart | Application rendered successfully |

## Build Checks

- Backend TypeScript type checking: passed.
- Backend production build: passed.
- Frontend production build: passed.
- Frontend ESLint: passed with zero errors and warnings.

Vite reports a non-blocking bundle-size warning.

## Debugging Activities

### MongoDB TLS connection failure

The backend could not establish a TLS connection because the outgoing database-connection IP differed from the browser's IP address.

The issue was isolated through TCP and TLS diagnostics, a temporary Atlas access-list diagnostic, and verification of the address reported by MongoDB.

A specific trusted address was then configured instead of relying on unrestricted network access.

### TypeScript and frontend lint issues

A nullable analytics field caused a TypeScript mismatch and was corrected.

React Fast Refresh lint errors were resolved by separating context hooks from provider components.

### Missing monitoring chart intervals

Chart data previously connected observations across offline periods. Gap detection and a numeric time axis were introduced without fabricating monitoring measurements.

## Limitations of Verification

The test count represents executed automated test cases, not percentage code coverage. A comprehensive coverage percentage was not measured.

Mocked monitoring tests do not represent full external-network or distributed-system integration tests. Exhaustive accessibility, browser compatibility, penetration, and load testing were outside the completed scope.

GitHub Actions results are to be verified after repository publication and are not included in the local pass count.
