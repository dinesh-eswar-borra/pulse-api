# Code0 AI-Assisted Development Experience

## Development Approach

PulseAPI was developed using a specification-driven workflow with GitHub Spec Kit and AI-assisted development tools.

Code0, the Frigga Cloud VS Code extension, was used during three distinct development activities. Its recommendations were independently evaluated rather than applied without verification.

Implementation and verification decisions remained the responsibility of the developer.

## Activity 1 — Architecture and Planning Review

### Task

Review the proposed PulseAPI implementation plan, focusing on application architecture, authentication, database design, secure outbound monitoring, and testing.

### How Code0 Helped

Code0 assisted with reviewing the technical plan and identifying implementation considerations that required clarification before writing the application.

The planning and research artifacts recorded the decisions concerning authentication sessions, request security, endpoint lifecycle, monitoring reliability, and isolated testing.

### Independent Verification

The resulting design was checked against the MERN assessment requirements. Implemented authentication flows, endpoint ownership, database persistence, and analytics were subsequently verified through live API requests and automated integration tests.

### Outcome

A modular MERN architecture and implementation plan were established before application development.

## Activity 2 — Backend Security and Reliability Review

### Task

Review the monitoring client, monitoring engine, endpoint service, endpoint validation, and API integration tests.

### How Code0 Helped

Code0 identified missing write-time rejection of unsafe destinations and the absence of deterministic monitoring-specific tests.

It also raised concerns about private IP validation, automatic redirects, DNS rebinding, timeout handling, and concurrency.

### Independent Verification

The recommendations were compared with the existing source code and actual library behavior.

Several initial findings were found to be incorrect or incomplete:

- ipaddr.js already identifies private and other special address ranges separately from public unicast addresses.
- Native Node.js HTTP and HTTPS request APIs do not automatically follow redirects.
- The existing client already connects directly to a validated DNS result.
- The existing Promise.race deadline covers the entire probe operation, including DNS.
- The capacity calculation counts available worker and queue slots.

These protections were preserved rather than unnecessarily rewritten.

### Accepted Improvements

- Centralized the network safety policy.
- Rejected unsafe IP literals and local hostname patterns before endpoint creation and editing.
- Added deterministic monitoring-client tests.
- Added database-backed monitoring-engine tests for concurrency, cooldown, stale results, and persistence.

### Outcome

The automated suite expanded from 13 to 60 passing tests.

Backend type checking and production compilation also passed.

## Activity 3 — Frontend Reliability Review

### Task

Review dashboard and endpoint-detail pages, chart components, endpoint forms, and frontend API services.

### How Code0 Helped

Code0 identified opportunities to improve chart accuracy, distinguish missing latency measurements from missing monitoring history, cancel outdated API requests, indicate manual refresh activity, and improve chart accessibility.

### Independent Verification

The existing cancellation flag already prevented obsolete responses from overwriting state. Therefore, the review's claim of an existing stale-response overwrite was not accepted as stated.

The chart-gap issue was independently confirmed from actual monitoring history containing periods when the development laptop was offline.

### Accepted Improvements

- Inserted gaps between sufficiently separated monitoring observations.
- Used a numeric time axis and linear chart interpolation.
- Added metric-specific empty-state messages.
- Added chart accessibility labels.
- Connected AbortController signals to endpoint-detail requests.
- Added a visual refresh indication.

The existing visual design was retained.

Detailed field-specific accessibility feedback was deferred rather than introducing larger form changes near the submission deadline.

### Outcome

The frontend production build passed after the changes.

Additional Fast Refresh lint issues were resolved by separating React context hooks and providers. Frontend lint subsequently passed with zero reported errors or warnings.

## Reflection

Code0 was valuable for architecture review, identifying missing tests, and highlighting reliability improvements.

However, AI-generated findings were not always correct. Independent source inspection and reproducible tests were essential for determining which recommendations were valid.

This experience reinforced that AI development tools support engineering judgment but do not replace responsibility for understanding, validating, and explaining the implementation.
