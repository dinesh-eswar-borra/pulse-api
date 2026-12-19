# Feature Specification: PulseAPI — API Health and Performance Monitoring System

**Feature Branch**: `001-api-health-monitoring`

**Created**: 2026-12-17

**Status**: Clarified

**Input**: User description: "PulseAPI — API Health and Performance Monitoring System (Frigga Cloud Software Developer Intern Assessment)"

## Clarifications

### Session 2026-12-17

- Q: What are the exact monitoring configuration limits, outbound check bounds, and redirect/concurrency rules? → A: Supported intervals are `1`, `5` (default), and `15` minutes; maximum `10` endpoints per user; HTTP `GET` only; success is HTTP `200–299`; total outbound check deadline is `10 seconds` (including DNS resolution and connection setup); max response body read is `64 KiB` (not persisted); automatic redirects are disabled so `3xx` responses record as failed checks; max `5` concurrent outbound checks globally; `30-second` manual check cooldown per endpoint; no overlapping checks per endpoint; global workload and request-rate limits prevent cross-account abuse; backend restarts resume scheduled monitoring without fabricating missed checks.
- Q: What are the monitoring history retention, pagination, analytics window, and rounding/aggregation rules? → A: Retain monitoring results for `30 days`; support `Last 24 hours` and `Last 7 days` windows; paginate endpoint history at `20` records per page (newest first); aggregate dashboard uptime is check-weighted (`total successful completed checks / total completed checks * 100` across the user's endpoints in the selected period), formatted consistently (e.g., rounded to 2 decimal places); average response time uses only completed checks with valid measured response times (rounded to whole milliseconds), excluding missing timings rather than treating them as zero; display `No Data` when no eligible measurements exist; preserve `Operational (Up)`, `Down`, `Pending`, and `No Data` definitions.
- Q: How do endpoint edits, URL changes, and deletions affect availability status, in-flight checks, and history? → A: Changes to name, description, or interval preserve monitoring history. Changing the target URL requires explicit confirmation that prior history will be cleared, resets status to `Pending`, clears old history, and triggers a new initial check; in-flight checks for the old URL MUST NOT contaminate updated history. Deleting an endpoint removes all associated history and prevents further or orphaned check records.
- Q: What are the session lifetime, logout, email normalization, and password validation rules? → A: Maximum session lifetime is `24 hours`, persisting across normal browser reloads until expiration or logout; logout clears the browser's authenticated session (technical plan must explicitly define token storage, expiration, and logout security semantics); normalize email addresses (trim and lowercase) before uniqueness checks and sign-in; minimum password length is `8` characters, enforcing a `72-byte` upper bound compatible with the constitution's password-hashing policy without silent truncation; validate all protected operations and enforce ownership.
- Q: What are the dashboard refresh cadence, endpoint form surface, destructive confirmation, and theme rules? → A: Dashboard refreshes approximately every `30 seconds` while active (avoiding overlapping requests) and refreshes immediately after endpoint mutations or manual checks; use an accessible side drawer for endpoint creation/editing and confirmation dialogs for destructive actions; default to refined dark theme with cohesive persisted light theme, centralized design system, Atomic Design, and anti-generic AI UI standards.
- Q: What port restrictions, URL secret warnings, and SSRF protections apply? → A: Allow only authorized public HTTP/HTTPS destinations on standard ports (`80` and `443`) for MVP; reject embedded URL credentials and unsafe network destinations; validate DNS destinations before outbound connections to prevent DNS rebinding and disable automatic redirects; disallow custom auth headers or target credentials; warn users not to place secrets or API keys in monitored URLs; omit sensitive network/config details from failure messages and logs (HTTP client mechanics deferred to technical planning).
- Q: How should initial check timing, security test scope, and mandatory Frigga Cloud deliverables be framed? → A: The 15-second initial check target applies under normal, non-saturated conditions against reachable authorized targets (displaying accurate `Pending`/queued feedback under load); unauthorized-access and security success criteria apply to defined and executed test cases rather than unverified universal guarantees; all Frigga Cloud assessment deliverables (functional MERN app, maintainable architecture, validation/error handling, workflow tests, API/DB verification, known limitations, public repo, 9 README requirements, real screenshots/demo, 3–5 Code0 activities performed throughout development, independent verification) are mandatory delivery requirements, not optional enhancements, and none are claimed complete yet.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Account Registration, Sign-In, and Data Isolation (Priority: P1)

A developer opens PulseAPI to set up private API monitoring. They can register a new account with their name, email address, and password, sign in with their credentials, stay authenticated across normal navigation and browser reloads for up to 24 hours, access only their own endpoints and monitoring history, and sign out cleanly.

**Why this priority**: Without private accounts and strict ownership isolation, no user can safely manage their own monitored endpoints or protect their monitoring records from unauthorized access.

**Independent Test**: Can be fully tested by registering a new account, verifying email normalization and password bounds, reloading the browser to confirm session persistence, signing out, signing back in, attempting invalid logins, attempting unauthenticated access, and verifying cross-user isolation between User A and User B.

**Acceptance Scenarios**:

1. **Given** an unauthenticated visitor on the registration screen, **When** they submit a valid name, unique email address, and password meeting length requirements (8 characters minimum, within the 72-byte maximum), **Then** the email is normalized, an account is created, the user is authenticated, and they are directed to the monitoring dashboard.
2. **Given** an existing account registered with `dev@example.com`, **When** a visitor submits registration with `DEV@example.com` (or surrounding whitespace), **Then** email normalization detects the conflict, registration is rejected with a clear message, and no duplicate account is created.
3. **Given** an invalid email format, a password shorter than 8 characters, or a password exceeding the 72-byte maximum, **When** a visitor submits the registration form, **Then** registration is rejected with field-specific validation feedback without silently truncating the password.
4. **Given** a registered user on the login screen, **When** they submit valid credentials, **Then** they are authenticated for a session lasting up to 24 hours across browser reloads; **When** they submit an incorrect email or password, **Then** login fails with a safe, non-revealing error message.
5. **Given** an unauthenticated visitor or a user whose 24-hour session has expired or been invalidated, **When** they request a protected view or endpoint operation, **Then** access is denied and they are prompted to sign in.
6. **Given** two separate authenticated users (User A and User B), **When** User B attempts to view, check, update, or delete an endpoint or history record owned by User A, **Then** the request is denied and User A's data remains undisclosed and unmodified.
7. **Given** an authenticated user, **When** they choose to sign out, **Then** the browser's authenticated session is cleared and protected views are no longer accessible until they sign in again.

---

### User Story 2 - Endpoint Configuration and Lifecycle Management (Priority: P1)

An authenticated developer can add up to 10 public HTTP or HTTPS API endpoints via an accessible side drawer, search, filter, and sort their endpoint list, update endpoint settings (with explicit confirmation when changing the target URL clears history), and delete endpoints via a confirmation dialog.

**Why this priority**: Managing the target endpoints is the core setup workflow required before automated monitoring, dashboard visibility, or historical analytics can operate.

**Independent Test**: Can be fully tested by creating endpoints up to the 10-endpoint cap, verifying rejection of unsafe URLs/non-standard ports/11th endpoint, searching/filtering/sorting, editing metadata/interval while keeping history, replacing a URL with confirmation and verifying history reset, and deleting an endpoint via confirmation.

**Acceptance Scenarios**:

1. **Given** an authenticated user with fewer than 10 monitored endpoints, **When** they submit the side drawer form with a display name, public HTTP or HTTPS URL on standard port `80` or `443`, optional description, and a supported interval (`1`, `5` default, or `15` minutes), **Then** the endpoint is saved with `Pending` availability status and an initial health check is initiated.
2. **Given** an authenticated user who already has 10 monitored endpoints, **When** they attempt to create an 11th endpoint, **Then** creation is rejected with a clear limit message and no new endpoint is saved.
3. **Given** an authenticated user submitting the endpoint side drawer, **When** they enter a malformed URL, non-HTTP/HTTPS scheme, non-standard port, embedded credentials (`user:pass@host`), unsupported interval, or a private/loopback/link-local/multicast/reserved/cloud-metadata destination, **Then** creation or update is rejected with a clear validation message and no unsafe endpoint is saved.
4. **Given** an authenticated user with multiple monitored endpoints, **When** they search by display name or URL, filter by monitoring status (`Operational (Up)`, `Down`, `Pending`), or sort by supported attributes (name, status, response time, or last check time), **Then** the displayed list updates accurately to match the active criteria.
5. **Given** an authenticated user editing an endpoint's name, description, or monitoring interval without changing its URL, **When** they save valid changes, **Then** the updated configuration persists, existing monitoring history is preserved, and subsequent scheduled checks use the new interval.
6. **Given** an authenticated user changing an endpoint's target URL, **When** they submit the new valid URL, **Then** a confirmation dialog warns that existing monitoring history will be cleared; upon confirmation, prior monitoring history is removed, endpoint status resets to `Pending`, a new initial check starts, and any in-flight check from the old URL is prevented from contaminating the new history; upon cancellation, the URL remains unchanged.
7. **Given** an authenticated user choosing to delete an endpoint, **When** they confirm the deletion dialog, **Then** the endpoint and its associated monitoring history are removed, scheduled checks stop, any in-flight check cannot recreate or orphan records, and it no longer appears on the dashboard; **When** they cancel confirmation, **Then** nothing is deleted.

---

### User Story 3 - Automated Health Monitoring and Manual Checks (Priority: P1)

While the monitoring service is running, PulseAPI automatically checks each registered endpoint on its configured schedule (`1`, `5`, or `15` minutes) using HTTP GET requests within bounded concurrency and timeout limits. Users can also trigger a manual check on demand subject to a 30-second per-endpoint cooldown, see live progress feedback, and rely on accurate, non-overlapping result recording.

**Why this priority**: Automated periodic checks and immediate manual verification are the core engine delivering PulseAPI's value over manual endpoint checking.

**Independent Test**: Can be fully tested by creating endpoints pointing to healthy targets, non-2xx targets, `3xx` redirect targets, slow/timing-out targets, and unreachable hosts; verifying initial, scheduled, and manual checks; testing the 30-second manual cooldown; and confirming overlap prevention.

**Acceptance Scenarios**:

1. **Given** a newly created endpoint, **When** the initial health check completes against an authorized public target returning an HTTP `200–299` status code within the 10-second total deadline and 64 KiB read cap, **Then** a check record is persisted with success outcome, HTTP status code, measured response time, and timestamp, and the endpoint status transitions from `Pending` to `Operational (Up)`.
2. **Given** a monitored endpoint returning an HTTP `3xx` redirect (with automatic redirects disabled), `4xx`/`5xx` status, exceeding the 10-second deadline, failing DNS resolution, failing connection, or resolving to an unsafe destination, **When** a scheduled or manual check runs, **Then** a failed check record is persisted with a safe, clear failure reason (and HTTP status code and measured response time when available), and the endpoint status becomes `Down`.
3. **Given** a check that fails before an HTTP response is received (such as timeout, DNS failure, or connection error), **When** the failed check is recorded without a measurable response time, **Then** it counts as a failed check for uptime calculations while its missing response time is excluded from average response-time calculations rather than stored or averaged as `0 ms`.
4. **Given** an endpoint whose monitoring interval has elapsed while the backend is running, **When** the scheduler runs within the global cap of 5 concurrent outbound checks, **Then** a scheduled check executes automatically without user intervention and persists the real observed result.
5. **Given** an authenticated user viewing an endpoint whose manual cooldown has elapsed, **When** they trigger a manual health check, **Then** the interface indicates that a check is in progress, disables duplicate triggers until completion, updates status/timestamp/analytics upon completion, and enforces a 30-second per-endpoint cooldown with clear feedback if triggered again too soon.
6. **Given** a check already executing for an endpoint (scheduled or manual), **When** another check for the same endpoint is triggered concurrently, **Then** the overlapping check is prevented so duplicate concurrent probes do not run.
7. **Given** a backend service restart, **When** the service resumes operation, **Then** scheduled monitoring automatically resumes for persisted endpoints without generating fabricated retrospective check records for downtime intervals.

---

### User Story 4 - Centralized Monitoring Dashboard and Analytics (Priority: P1)

An authenticated user lands on a high-clarity monitoring dashboard that summarizes overall health and performance across all their endpoints, refreshes every ~30 seconds while active (and immediately after mutations/manual checks) without overlapping requests, visualizes response-time trends and recent availability, surfaces recent failures, and handles empty or unavailable states cleanly.

**Why this priority**: The dashboard is the central operational workspace where developers immediately assess system health and identify incidents.

**Independent Test**: Can be fully tested by viewing the dashboard as a new user with zero endpoints, after adding endpoints before checks finish (`Pending` / `No Data`), with mixed `Operational (Up)` and `Down` endpoints across `Last 24 hours` and `Last 7 days` windows, and during simulated retrieval failures.

**Acceptance Scenarios**:

1. **Given** an authenticated user with monitored endpoints and completed checks in the selected period (`Last 24 hours` or `Last 7 days`), **When** they view the dashboard, **Then** they see total endpoints, Operational (Up) count, Down count, Pending count (where applicable), check-weighted overall observed uptime, average response time (from eligible measured checks), response-time trend visualization, compact historical availability indicators, recent failed checks, last-checked timestamps, and the interactive endpoint table.
2. **Given** a newly registered user with zero monitored endpoints, **When** they open the dashboard, **Then** an informative empty state explains how to add their first endpoint via the side drawer without displaying fabricated charts or fake metrics.
3. **Given** a user whose endpoints have no completed checks within the selected analytics window (or no checks with valid response times), **When** they view uptime or average response-time summaries, **Then** analytics display `No Data` (distinct from numeric `0` or `100%`) while preserving each endpoint's current availability status (`Operational (Up)`, `Down`, or `Pending`).
4. **Given** a user switching the analytics window between `Last 24 hours` and `Last 7 days`, **When** the selection changes, **Then** check-weighted overall uptime, average response time, and trend visualizations recalculate solely from completed checks persisted within the chosen window.
5. **Given** an active dashboard view, **When** ~30 seconds elapse or the user completes an endpoint mutation or manual check, **Then** relevant dashboard data refreshes cleanly without issuing overlapping refresh requests.
6. **Given** a failure to retrieve monitoring data, **When** the dashboard loads or refreshes, **Then** a clear, actionable error state with retry guidance is shown without exposing internal errors or stack traces.

---

### User Story 5 - Endpoint Details and Monitoring History (Priority: P2)

An authenticated user can drill into any of their monitored endpoints on a dedicated details screen to inspect its full configuration, current availability, observed uptime, historical response-time trend, availability history, and a paginated chronological log (20 records per page, newest first) of recent checks including failure reasons.

**Why this priority**: While the dashboard provides fleet-wide visibility, diagnosing intermittent latency spikes or specific HTTP/network failures requires per-endpoint history and failure details.

**Independent Test**: Can be fully tested by opening an endpoint's details page, switching analytics windows, triggering a manual check (and observing cooldown), paging through 20-per-page history with failure reasons, editing configuration via the side drawer, deleting via confirmation dialog, and returning to the dashboard.

**Acceptance Scenarios**:

1. **Given** an authenticated user selecting an endpoint from the dashboard, **When** the details page loads, **Then** it displays the endpoint name, URL, optional description, current monitoring status, monitoring interval, most recent check timestamp, most recent response time, observed uptime for the selected period, response-time trend, historical availability, and paginated check records (`20` per page, newest first) with HTTP status codes and failure reasons where applicable.
2. **Given** an endpoint with more than 20 monitoring records within the 30-day retention window, **When** the user navigates history pages, **Then** records remain ordered newest-first in bounded 20-record pages so the screen stays readable and responsive.
3. **Given** an endpoint with no completed checks yet (or after a confirmed URL change), **When** the user opens its details page, **Then** current status displays `Pending`, analytics display `No Data`, and the history area shows a clear empty-history explanation alongside the option to trigger a manual check.
4. **Given** an authenticated user on the details page, **When** they trigger a manual check, edit configuration in the side drawer, delete the endpoint via confirmation dialog, or return to the dashboard, **Then** each action completes accurately and updates or navigates appropriately.

---

### User Story 6 - Theme Switching, Responsive Layout, and Accessible Interaction (Priority: P2)

Users can operate PulseAPI comfortably across desktop, tablet, and mobile viewports in either the default refined dark theme or an optional light theme, using keyboard navigation, clear non-color status cues, responsive feedback states, and distraction-free interface design.

**Why this priority**: Professional usability, accessibility, and visual polish are essential for developer adoption and assessment presentation quality without sacrificing core functionality.

**Independent Test**: Can be fully tested by toggling dark/light themes and reloading to confirm persistence, resizing across desktop, tablet, and mobile breakpoints to verify zero horizontal overflow, navigating forms/drawers/tables/dialogs via keyboard, and verifying loading, validation, confirmation, and toast states.

**Acceptance Scenarios**:

1. **Given** any application screen, **When** the user opens PulseAPI for the first time, **Then** the refined dark theme is active by default, and toggling to the light theme updates the entire interface cohesively and persists across reloads.
2. **Given** desktop, tablet, and mobile screen sizes, **When** the user interacts with authentication screens, the dashboard, the endpoint side drawer, or endpoint details, **Then** navigation, metrics, tables, and charts adapt cleanly with no horizontal overflow or clipped actions.
3. **Given** a keyboard-only user or screen-reader user, **When** they navigate forms, tables, side drawers, status indicators, and confirmation dialogs, **Then** focus indicators are clearly visible, semantic controls operate via keyboard, and status indicators communicate state through text/icons in addition to color.

---

### Edge Cases

- **Unsafe target or DNS rebinding**: If a submitted hostname initially resolves (or later resolves) to a loopback, private, link-local, cloud metadata, multicast, or reserved IP address, or specifies a non-standard port, the system MUST block both registration/editing (when detectable) and outbound execution, recording a safe unsafe-destination failure without leaking internal network details.
- **Redirects disabled**: When a monitored URL returns any HTTP `3xx` redirect status, automatic redirects MUST remain disabled and the check MUST be classified and recorded as a failed check without following redirect hops.
- **Missing response times**: When a check fails before receiving an HTTP response (e.g., DNS failure, timeout, connection failure, or blocked destination), it MUST count as a failed completed check in uptime calculations, while its missing response time MUST be excluded from average response-time calculations and never treated as `0 ms`. If all checks in a window lack measured response times, average response time MUST display `No Data`.
- **URL change vs. metadata edit**: Editing name, description, or interval MUST preserve history; changing the target URL MUST require explicit confirmation, clear prior history, reset status to `Pending`, trigger a new initial check, and prevent any in-flight check from the previous URL from writing into the updated endpoint's history.
- **In-flight deletion**: Deleting an endpoint while a check is executing MUST clear associated history and ensure the finishing in-flight check neither recreates the endpoint nor persists orphaned check records.
- **High queue load**: When the global cap of 5 concurrent outbound checks is saturated, newly created or manually triggered endpoints MUST accurately reflect queued/`Pending` status rather than fabricating immediate results.
- **Zero completed checks vs. zero percent uptime**: Zero completed checks in the selected window MUST display `No Data` (never `100%` or `0%`); five completed failures and zero successes MUST display `0.00%` uptime.
- **Unauthorized or non-existent endpoint ID**: Navigating directly to a details URL for a deleted endpoint, malformed identifier, or another user's endpoint MUST display an understandable not-found or access-denied state with navigation back to the dashboard, without exposing internal details.

## Requirements *(mandatory)*

### Functional Requirements

#### Authentication & Access Control

- **FR-001**: System MUST allow new users to register using a display name, normalized email address (trimmed and lowercased), and a password of at least `8` characters and within the `72-byte` upper bound compatible with the constitution's password-hashing policy, without silently truncating passwords.
- **FR-002**: System MUST reject duplicate normalized email registrations, invalid email formats, and passwords outside the allowed length bounds with clear validation feedback.
- **FR-003**: System MUST normalize email inputs on sign-in, allow registered users to authenticate with valid credentials, and reject invalid credentials without disclosing whether the email exists.
- **FR-004**: System MUST maintain authenticated sessions across normal browser reloads for a maximum lifetime of `24 hours`, and allow users to sign out cleanly, clearing the browser's authenticated session.
- **FR-005**: System MUST restrict access to all monitoring screens and endpoint/history operations to authenticated users with valid, unexpired sessions.
- **FR-006**: System MUST enforce strict resource ownership on all protected operations so users can view, check, edit, or delete only their own monitored endpoints and monitoring history.
- **FR-007**: System MUST exclude social login, multi-factor authentication, email verification, password reset flows, team workspaces, and multi-user roles from the MVP and document these scope boundaries honestly.

#### Endpoint Management

- **FR-008**: Authenticated users MUST be able to create and edit monitored endpoints via an accessible side drawer specifying display name, public HTTP or HTTPS URL (ports `80` and `443` only), optional description, and a monitoring interval chosen from `1`, `5` (default), or `15` minutes.
- **FR-009**: System MUST restrict MVP monitoring to HTTP GET requests without custom HTTP methods, custom request headers, request bodies, or stored target API credentials, and MUST display a clear UI warning advising users not to include secrets or API keys in monitored URLs.
- **FR-010**: System MUST validate endpoint inputs on submission and reject malformed URLs, non-HTTP/HTTPS schemes, non-standard ports, embedded URL credentials (`user:pass@host`), unsupported intervals, and private or non-public network targets.
- **FR-011**: Authenticated users MUST be able to view their endpoints, search by display name or URL, filter by current availability status, and sort by supported attributes (name, status, response time, and last-checked timestamp).
- **FR-012**: Updating an endpoint's name, description, or monitoring interval MUST preserve its monitoring history; changing its target URL MUST require explicit confirmation via dialog that previous history will be cleared, clear prior history, reset availability to `Pending`, trigger a new initial check, and prevent in-flight checks from the old URL from contaminating the updated history.
- **FR-013**: System MUST require explicit confirmation via dialog before deleting an endpoint, remove both the endpoint and its associated monitoring history upon confirmation, and prevent further or orphaned checks.
- **FR-014**: System MUST enforce a maximum limit of `10` monitored endpoints per user and apply reasonable global workload and request-rate limits to prevent abuse across accounts.

#### Automated & Manual Monitoring Engine

- **FR-015**: System MUST initiate an initial health check when a new endpoint is created (or its URL is changed) and execute periodic scheduled checks automatically while the backend service is running.
- **FR-016**: Authenticated users MUST be able to trigger a manual health check on any endpoint they own, subject to a `30-second` per-endpoint cooldown; manual checks MUST display in-progress state, disable duplicate triggers while running or cooling down, update persisted results, and share identical validation, security, and recording rules with scheduled checks.
- **FR-017**: System MUST prevent overlapping health checks for the same endpoint whether triggered manually or by the scheduler.
- **FR-018**: System MUST classify a check as successful ONLY when an outbound GET request to a validated public destination receives an HTTP status code from `200` through `299` within the `10-second` total deadline (covering DNS resolution and connection setup) and `64 KiB` maximum response body read (without persisting response bodies).
- **FR-019**: System MUST disable automatic redirects and record any HTTP `3xx` response as a failed check.
- **FR-020**: System MUST record every completed check with associated endpoint, timestamp, success/failure outcome, HTTP status code (when received), measured response time in milliseconds (when measurable), and a safe, meaningful failure reason (when failed), without ever fabricating check records.
- **FR-021**: System MUST handle HTTP errors, `3xx` redirects, network/connection errors, DNS failures, request timeouts, and blocked unsafe destinations gracefully, cap global concurrent outbound checks at `5`, and retain monitoring history for `30 days`.
- **FR-022**: System MUST resume scheduled monitoring automatically after backend restart without generating fabricated retrospective checks, and stop executing or persisting checks for deleted endpoints.

#### Destination & Application Security

- **FR-023**: System MUST block outbound monitoring requests to non-standard ports and to loopback, private network, link-local, cloud metadata, multicast, and reserved IPv4/IPv6 addresses, validating DNS destinations prior to outbound connections to prevent DNS rebinding.
- **FR-024**: System MUST NEVER expose internal system errors, stack traces, network topology details, credentials, or cross-user data in user-facing views, failure messages, or logs.

#### Monitoring Status & Analytics Accuracy

- **FR-025**: System MUST use the exact constitutional status taxonomy: `Operational (Up)` (most recent completed check succeeded), `Down` (most recent completed check failed), `Pending` (initial monitoring check has not completed), and `No Data` (analytics availability state when no completed checks exist within the selected period), without introducing a `degraded` state in the MVP.
- **FR-026**: System MUST communicate monitoring statuses using text labels and icons in addition to semantic colors.
- **FR-027**: System MUST calculate uptime strictly as `(successful completed checks / total completed checks) * 100` within the selected analytics window (`Last 24 hours` or `Last 7 days`), excluding `Pending` or incomplete checks, and format uptime consistently (e.g., rounded to 2 decimal places). Fleet-wide dashboard uptime MUST use check-weighted aggregation across all user endpoints in the selected window, not equal-per-endpoint averaging.
- **FR-028**: System MUST NEVER display `100%` uptime when zero completed checks exist in the selected analytics window; it MUST display `No Data` distinctly from numeric `0`.
- **FR-029**: System MUST clearly indicate whether displayed metrics apply to a single endpoint or check-weighted aggregation across all monitored endpoints, calculate average response times exclusively from completed checks with valid measured response times (rounded consistently to whole milliseconds), and exclude missing response times rather than treating them as zero.

#### Dashboard, Endpoint Details & User Experience

- **FR-030**: System MUST provide the five core application experiences: Login screen, Registration screen, Monitoring Dashboard, Endpoint Create/Edit side drawer, and Endpoint Details & Monitoring History screen, without unnecessary marketing, landing, or settings pages.
- **FR-031**: The Monitoring Dashboard MUST display total monitored endpoints, Operational (Up) count, Down count, Pending count (where applicable), check-weighted overall observed uptime, average response time, response-time trend visualization, compact availability indicators, recent failed checks, last-checked timestamps, search/filter/sort controls, analytics period selector, and an add-endpoint action; it MUST refresh approximately every `30 seconds` while active (avoiding overlapping requests) and immediately after successful mutations or manual checks.
- **FR-032**: The Endpoint Details screen MUST display endpoint name, URL, optional description, current monitoring status, monitoring interval, most recent check timestamp, most recent response time, observed uptime, historical response-time trend, historical availability, paginated check records (`20` records per page, newest first, with status codes and failure reasons), manual check action (with cooldown feedback), edit/delete actions, and a return-to-dashboard action.
- **FR-033**: Every major screen MUST implement loading/skeleton, empty, success, error, validation, and confirmation dialog states, support refined dark mode (default) and persisted light mode, adapt cleanly across desktop, tablet, and mobile viewports without horizontal overflow, and preserve original PulseAPI visual craftsmanship free of generic decorative clutter or fabricated statistics.

#### Assessment Delivery Traceability

- **FR-034**: In accordance with the project constitution and Frigga Cloud assessment mandates, final delivery MUST include a functional MERN application with maintainable architecture, validation and error handling, major workflow testing, API and database verification, honest documentation of known limitations, a public GitHub repository (`pulse-api`) with all nine mandatory README sections, actual screenshots or demonstration evidence, three to five genuine Code0 development activities performed throughout development, and verified independent developer understanding. None of these deliverables are claimed complete prior to implementation and verification.

### Key Entities *(include if feature involves data)*

- **User**: Represents an individual registered developer account. Key attributes include display name, normalized unique email address, securely protected credential material, and account timestamps. Owns up to 10 Monitored Endpoints.
- **Monitored Endpoint**: Represents a configured public HTTP/HTTPS API target belonging to a single User. Key attributes include display name, target URL (ports `80`/`443`), optional description, monitoring interval (`1`, `5`, or `15` minutes), current availability status (`Pending`, `Operational (Up)`, or `Down`), latest check timestamp and latency summary, last manual check timestamp (for 30-second cooldown), URL version/generation marker (to prevent stale in-flight contamination), and lifecycle timestamps.
- **Monitoring Check Result**: Represents an immutable historical health-check observation linked to a single Monitored Endpoint, retained for 30 days. Key attributes include check timestamp, check outcome (success or failure), trigger source (initial, scheduled, or manual), HTTP status code (optional when no HTTP response was received), measured response time in milliseconds (optional when unmeasurable), and safe failure reason (optional when successful).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A new developer can register an account, sign in, and create their first valid monitored endpoint in under 2 minutes.
- **SC-002**: Under normal, non-saturated operating conditions against a reachable authorized target, the user observes the initial check outcome (`Operational (Up)` or `Down`) with a recorded timestamp and status within 15 seconds; under queue saturation, the interface accurately displays queued/`Pending` feedback without fabricating completion.
- **SC-003**: 100% of defined and executed authentication and ownership test cases reject unauthenticated or cross-user access attempts without disclosing protected data.
- **SC-004**: 100% of defined and executed URL validation and SSRF security test cases reject malformed URLs, non-HTTP/HTTPS schemes, non-standard ports, embedded URL credentials, automatic redirects (`3xx`), and private/loopback/link-local/multicast/metadata targets.
- **SC-005**: Displayed uptime percentages (rounded to 2 decimal places) and average response times (rounded to whole milliseconds, excluding missing latencies) match underlying persisted check records for the selected window (`Last 24 hours` or `Last 7 days`) with 100% mathematical accuracy, and zero-measurement windows never render as `100%` or `0 ms`.
- **SC-006**: Users can trigger a manual health check, update an endpoint via the side drawer, and delete an endpoint with confirmation in 3 or fewer interactions from the dashboard or details view.
- **SC-007**: All five core UI experiences render cleanly with zero horizontal overflow across desktop (`1280px+`), tablet (`768px`), and mobile (`375px`) viewports in both dark and light themes.
- **SC-008**: All primary user workflows (authentication, endpoint CRUD, manual check, search/filter/sort, details inspection, theme toggle) are completable using keyboard navigation alone with visible focus states and clear feedback.

## Assumptions

- **Technical Plan Security Handoff**: Detailed token storage, expiration verification, logout clearing semantics, and secure outbound HTTP client mechanics (DNS-pinned connection handling and rate-limiting implementation) will be specified explicitly in `plan.md` while maintaining constitutional security controls.
- **Measurement Rounding Convention**: Unless overridden during planning, uptime percentages are formatted to two decimal places (e.g., `99.50%`) and measured/averaged response times are rounded to the nearest whole millisecond (`ms`).
- **Single-Process Monitoring Limitations**: Automated monitoring executes only while the backend service process is running; downtime periods do not generate retroactive checks, and sampled checks represent observed point-in-time availability rather than continuous SLA guarantees.
