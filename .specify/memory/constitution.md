<!--
SYNC IMPACT REPORT
- Version change: 0.0.0 (unpopulated template) -> 1.0.0 (initial ratification; awaiting developer approval)
- Modified principles: Replaced unpopulated template principle placeholders with Principles I through XIII tailored to PulseAPI and Frigga Cloud assessment mandates; refined assessment priorities (XIII), standardized monitoring status definitions (III, VII), clarified CI/quality gate blocking rules (XI, DoD), and clarified Docker vs. CI MongoDB container policy (II)
- Added sections:
  - Core Principles (I-XIII)
  - Frigga Cloud Assessment Alignment & Target Architecture
  - Development Workflow, Quality Gates & Definition of Done
  - Governance
- Removed sections: None (template structure preserved and populated)
- Dependent templates checked: .specify/templates/plan-template.md, spec-template.md, tasks-template.md, checklist-template.md (no template edits required; templates dynamically read constitution.md)
- Follow-up TODOs: None (all placeholders resolved; Code0 activities are explicitly marked PLANNED until executed)
-->

# PulseAPI Constitution

## Core Principles

### I. Specification-Driven Development (SDD)

PulseAPI MUST follow the GitHub Spec Kit lifecycle strictly in order: Constitution -> Specification -> Clarification -> Planning -> Task Generation -> Consistency Analysis -> Implementation -> Verification. Application code, dependencies, and architectural changes MUST NOT be introduced unless traced to approved specifications and plans.

- All core Spec Kit artifacts (`constitution.md`, `spec.md`, `plan.md`, `tasks.md`, `data-model.md`, API contracts, and `research.md` / `quickstart.md` where applicable) MUST be maintained and kept consistent.
- Functional requirements, user stories, and measurable acceptance criteria MUST be approved before writing application code.
- Development phases MUST be completed and verified incrementally without bypassing specification or planning gates.

### II. MERN Architecture and Technology Standards

PulseAPI MUST be built as a modular MERN monorepo with separate `client/` and `server/` directories using a minimal, mutually compatible stack.

- **Frontend**: React.js, TypeScript, Vite, Tailwind CSS, React Router, Axios, Recharts, Lucide React, following Atomic Design.
- **Backend**: Node.js, Express.js, TypeScript, Mongoose, Zod, JWT, bcrypt, Node-cron.
- **Database**: MongoDB and MongoDB Atlas.
- **Testing & Quality**: Vitest, Supertest, Postman (or equivalent manual API testing tool), ESLint, Prettier, TypeScript strict mode.
- **Tooling & VCS**: Antigravity IDE, Visual Studio Code, Code0 VS Code extension (`frigga.code0`), GitHub Spec Kit, Git, GitHub, and GitHub Actions.
- **Prohibited Technologies & Runtime Constraints**: Astro, Kubernetes, Redis, microservices, unnecessary cloud or deployment infrastructure, unnecessary UI component frameworks, unnecessary state management libraries, and speculative architectural abstractions MUST NOT be introduced. Docker MUST NOT be required for local application development or application deployment, and MUST NOT be introduced into the application runtime architecture; an isolated MongoDB service container used exclusively within GitHub Actions MAY be considered during technical planning if justified.
- Any additional dependency MUST have a clear technical justification, verified compatibility, and committed lockfile updates.

### III. Premium UI/UX, Visual Identity, and Atomic Design

PulseAPI MUST deliver a distinctive, developer-focused SaaS interface inspired by the visual rigor of products such as Linear, Vercel, Grafana, Raycast, Datadog, Better Stack, and Stripe Dashboard without copying their branding or assets.

- **Anti-Generic AI Design**: Interfaces MUST avoid excessive or purple-blue gradients, neon glow effects, unnecessary glassmorphism, overly rounded containers, repetitive identical card grids, purposeless oversized headings, decorative illustrations/icons, excessive pills/badges, UI emojis, non-functional controls, and fabricated charts or metrics.
- **PulseAPI Identity**: Default refined dark mode (deep charcoal/near-black neutral backgrounds, restrained electric cyan accent, thin subtle borders, minimal elevation, Geist and Geist Mono or locally available equivalent, Lucide React icons) paired with a cohesive light mode and an original pulse/heartbeat logo or wordmark. Semantic colors MUST differentiate `Operational (Up)`, `Down`, and `Pending` endpoint availability states—and clearly distinguish `No Data` for analytics availability—without introducing a `degraded` status in the mandatory MVP unless explicitly approved later with defined performance thresholds.
- **Centralized Design System**: Design tokens (brand, background, surface, text, semantic status, and chart colors; typography scale/weights; spacing/sizing; radii/borders/elevation; interactive states; motion; breakpoints) MUST be defined centrally via Tailwind CSS and CSS custom properties before building pages.
- **Atomic Design**: Reusable UI components MUST be organized under `atoms/`, `molecules/`, `organisms/`, `templates/`, and `pages/` with clean separation between presentation, state, business logic, API communication, data transformation, and navigation, avoiding unnecessary fragmentation.
- **Core Experiences**: The dashboard MUST serve as the centerpiece (overall status, endpoint counts, uptime, average response time, response-time trend charts, compact uptime history bars, monitoring table, recent failures, search/filter/sort, and add/manage actions). Each endpoint MUST have a details view (name, URL, status, last check, response-time and uptime history, recent checks with failure reasons, configuration, and manual check trigger). All displayed metrics MUST originate from persisted monitoring data; any demonstration data MUST be explicitly labeled.
- **Quality, Accessibility & Performance**: Every major view MUST implement loading (skeleton), empty, success, error, unauthorized, and missing-history states without exposing stack traces. Layouts MUST work across desktop, tablet, and mobile without horizontal overflow, follow WCAG 2.2 AA practices (keyboard navigation, semantic HTML, visible focus, contrast, non-color status cues, reduced-motion support—without claiming unverified formal compliance), avoid unnecessary re-renders or aggressive polling, and pass real-browser visual QA across both themes with captured screenshots.

### IV. Backend Architecture and API Standards

The Express backend MUST maintain modular separation across `config/`, `controllers/`, `models/`, `routes/`, `middleware/`, `services/`, `jobs/`, `validators/`, `types/`, `utils/`, and `tests/`.

- Endpoints MUST follow RESTful conventions, use appropriate HTTP methods and status codes, return consistent JSON structures, and be documented in API contracts prior to implementation.
- All incoming requests MUST be validated with Zod, errors MUST flow through centralized error-handling middleware, and sensitive internal details MUST NEVER be exposed to clients.
- Application initialization MUST be separated from server startup so HTTP integration tests can execute cleanly via Supertest. Business logic SHOULD stay decoupled from HTTP transport concerns.

### V. Database Design and Data Integrity

MongoDB persistence via Mongoose MUST enforce clear schemas, relationships, indexes, timestamps, and strict per-user data isolation for Users, Monitored Endpoints, and Monitoring Results/History.

- Database schemas MUST be documented before implementation and validated before persistence.
- Endpoint deletion MUST clean up or handle associated monitoring history consistently, and monitoring history MUST follow a bounded retention policy to prevent unbounded collection growth.
- Queries MUST use appropriate projections and handle connection or duplicate-record errors gracefully.
- Application hosting MUST target MongoDB Atlas; automated integration tests MUST run against isolated test database resources and NEVER execute destructive operations against production data.

### VI. Security and Privacy

Security controls are non-negotiable and MUST NOT be weakened for convenience or demonstration endpoints.

- **Authentication & Authorization**: Passwords MUST be hashed with bcrypt; protected routes MUST require valid expiring JWTs; every resource operation MUST verify ownership to prevent cross-user access; responses MUST NEVER leak password hashes or secrets.
- **Configuration & Transport Security**: Secrets MUST live in environment variables validated at startup with an `.env.example` placeholder file only. CORS, rate limiting, request-size limits, and HTTP security headers MUST be configured. Production logs MUST NOT expose stack traces, credentials, tokens, or unnecessary PII.
- **Mandatory SSRF Prevention**: Because PulseAPI issues outbound HTTP checks to user-supplied URLs, it MUST allow only HTTP/HTTPS, reject embedded URL credentials, block loopback, private, link-local, cloud metadata, multicast, and reserved IPv4/IPv6 ranges, resolve and validate DNS targets while pinning the actual socket connection to the vetted IP (mitigating DNS rebinding), disable automatic redirects or independently validate every redirect hop, enforce request timeouts, response-size limits, concurrency caps, and per-user endpoint limits, avoid storing response bodies unnecessarily, and never forward user credentials to monitored targets. Security-critical logic MUST undergo independent review and automated testing.

### VII. Monitoring Functionality, Reliability, and Accuracy

PulseAPI MUST deliver real, verifiable health and performance monitoring of authorized public endpoints.

- **Core Capabilities**: User registration/login/logout, endpoint CRUD, Node-cron scheduled checks, manual checks, availability status, response-time measurement, uptime calculation, historical check and failure logs, dashboard analytics, and search/filtering.
- **Monitoring Engine**: Checks MUST execute real outbound HTTP requests with explicit pass/fail criteria, handle HTTP errors, network errors, DNS failures, and timeouts, prevent overlapping checks per endpoint, limit frequency and concurrency, persist real outcomes and meaningful failure reasons with accurate timestamps, recover gracefully on restart, stop checking deleted endpoints, and enforce history retention.
- **Analytics Accuracy & Status Semantics**: Uptime MUST be calculated strictly as `(successful completed checks / total completed checks) * 100` over an explicit historical window. Endpoint availability status and analytics data availability MUST be tracked distinctly using standardized definitions: **Operational (Up)** (most recent completed check succeeded), **Down** (most recent completed check failed), **Pending** (initial monitoring check has not completed), and **No Data** (no completed monitoring records exist within the selected analytics period). A `degraded` status MUST NOT be included in the mandatory MVP unless explicitly approved later with defined performance thresholds. Endpoints with `No Data` in the selected period MUST NEVER display 100% uptime.
- **Documented Limitations**: Documentation MUST honestly state that the single-process Node-cron scheduler depends on backend process uptime, is not a distributed multi-region monitor, and reflects sampled observations rather than continuous availability guarantees.

### VIII. Code Quality and Maintainability

Source code MUST remain clean, readable, strictly typed, and understandable to another developer.

- Strict TypeScript settings MUST be enabled with unjustified `any` prohibited.
- Functions and modules MUST be focused (DRY, KISS, appropriate SOLID) without over-engineering, dead code, unused imports/dependencies, or silently swallowed exceptions.
- Comments MUST explain non-obvious *why* rather than restating *what*.
- ESLint, Prettier, and committed dependency lockfiles MUST be maintained consistently across the monorepo.

### IX. Testing, Debugging, and Independent Verification

Testing and verification are mandatory gates throughout development, not an afterthought.

- **Unit Tests (Vitest)**: Cover uptime and response-time calculations, Zod/URL validation, result classification, SSRF/security utilities, and key data transformations.
- **Integration Tests (Vitest + Supertest)**: Cover registration, login, invalid auth, protected routes, endpoint CRUD, invalid payloads, cross-user access prevention, DB persistence, error responses, SSRF rejection, and monitoring outcomes (success, HTTP failure, network/DNS errors, timeouts, overlap prevention) using deterministic mocks for external network calls and isolated test database resources.
- **Manual & Frontend Verification**: Verify major API endpoints with Postman (or equivalent) and major UI workflows (auth, dashboard, endpoint CRUD, details, manual checks, loading/error states, responsive layouts, dark/light themes). Use targeted automated frontend tests only where justified without heavy E2E frameworks.
- All discovered defects, fixes, actual test outputs, and untested scenarios MUST be recorded honestly; test passes MUST NEVER be fabricated.

### X. Mandatory Code0 AI-Assisted Development

Usage of the Frigga Cloud Code0 VS Code extension (`https://marketplace.visualstudio.com/items?itemName=frigga.code0`) is mandatory.

- Antigravity (for SDD orchestration) and Code0 in VS Code MUST operate on the same repository without concurrent conflicting edits from multiple agents.
- **Planned Code0 Activities (Not Yet Completed)**: Three to five genuine, meaningful activities MUST be performed with Code0 throughout development—rather than deferred until the end—planned as: (1) application understanding, architecture, and maintainability review; (2) backend API or reusable component development; (3) MongoDB schema and database integration review; (4) debugging, refactoring, validation, or security review; and (5) automated test development and verification.
- Every completed activity MUST be documented truthfully in `docs/code0-experience.md` (title, date, objective, problem, prompt, Code0 contribution, files inspected/modified, developer reasoning, accepted/rejected/corrected changes, manual verification, automated commands/tests, final outcome, and supporting screenshots/commits where available) and summarized in `README.md`.
- The developer MUST review, understand, and independently verify all AI-assisted output and be able to explain every layer of the implementation.

### XI. Git, Version Control, and Automated Quality Gates

Repository hygiene and continuous integration MUST ensure reproducibility and cleanliness.

- Maintain a stable `main` branch with meaningful, reviewed incremental commits, an accurate `.gitignore`, committed lockfiles, and preserved Spec Kit artifacts.
- Secrets, `.env` files, `node_modules/`, build outputs, temporary scratch files, and private assessment emails MUST NEVER be committed or exposed in screenshots/docs.
- GitHub Actions (`.github/workflows/ci.yml`) MUST validate lockfile installation, ESLint, Prettier checks, TypeScript type checking, unit tests, isolated integration tests, and production builds without depending on undisclosed local configuration or leaking secrets. Unsuccessful CI workflows MUST NEVER be described as passing. Critical functionality, security, automated test, or production build failures MUST block completion; infrastructure-related CI failures MAY be documented honestly ONLY after equivalent local validation succeeds and the developer explicitly approves the deviation.

### XII. Documentation and Public GitHub Submission

The deliverable MUST be a reproducible, well-documented public GitHub repository named `pulse-api`.

- `README.md` MUST explicitly include all nine mandatory Frigga Cloud sections: (1) project name and description, (2) features and functionality, (3) technologies used, (4) application architecture, (5) setup and installation instructions, (6) instructions to run the application, (7) screenshots or demonstration, (8) AI development experience explaining Code0 usage, and (9) three to five specific Code0 development activities.
- Supporting documentation in `docs/` (`architecture.md`, `api-reference.md`, `code0-experience.md`, `testing-report.md`, `screenshots/`) and `CONTRIBUTING.md` (if useful) MUST document problem statement, workflows, DB design, env config, commands, test results, security, known limitations, and future improvements without redundant duplication or unverified claims.
- Another developer MUST be able to clone, configure, test, run locally, and build PulseAPI directly from the repository documentation.

### XIII. Scope Control and Delivery

The assessment submission deadline is **December 19, 2026, at 7:40 PM IST**. Scope MUST be tightly disciplined to ship a complete, polished, secure product on time.

- **Priority 0 (Mandatory Assessment Core)**: Functional MERN architecture, user authentication and ownership isolation, endpoint CRUD, scheduled and manual monitoring, MongoDB Atlas persistence, accurate monitoring analytics, functional dashboard, input validation, error handling, core security (including SSRF prevention), meaningful testing and debugging, API and database verification, documentation of known limitations, three to five genuine Code0 activities performed throughout development, public GitHub repository (`pulse-api`), all nine mandatory README requirements, and actual screenshots or demonstration evidence.
- **Priority 1 (Engineering & Visual Polish)**: Distinctive Atomic Design UI/UX refinements, dark/light theme polish, responsive and accessibility polish, strict TypeScript/linting polish, GitHub Actions CI automation, and extended `docs/` guides (`architecture.md`, `api-reference.md`, `testing-report.md`).
- **Priority 2 (Optional)**: Considered ONLY after Priority 0 and Priority 1 are complete and verified, without risking the deadline.
- **Explicit Non-Goals**: Billing, subscriptions, payment gateways, enterprise accounts, team collaboration, distributed/multi-region monitoring, AI analytics, complex notification pipelines, Docker runtime/deployment setups, Kubernetes, microservices, Redis, and complex deployment infrastructure.

## Frigga Cloud Assessment Alignment & Target Architecture

### Assessment Evaluation Alignment

Architectural and implementation priorities MUST directly support the Frigga Cloud evaluation rubric:

- Technical skills and implementation (25%)
- Code quality and maintainability (20%)
- Problem-solving abilities (15%)
- AI tool usage — Code0 (15%)
- Application functionality and testing (10%)
- GitHub repository and documentation (10%)
- Independent understanding of the implementation (5%)

### Target Repository Structure

The intended monorepo layout (refined during technical planning, with no premature empty directories or source files created during specification/constitution stages) is:

```text
pulse-api/
├── .agents/
├── .github/workflows/ci.yml
├── .specify/
├── specs/
├── client/
│   └── src/
│       ├── assets/
│       ├── components/{atoms,molecules,organisms,templates}/
│       ├── pages/
│       ├── hooks/
│       ├── services/
│       ├── context/
│       ├── types/
│       ├── utils/
│       ├── styles/
│       └── tests/
├── server/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── middleware/
│   │   ├── services/
│   │   ├── jobs/
│   │   ├── validators/
│   │   ├── types/
│   │   └── utils/
│   └── tests/
├── docs/
│   ├── screenshots/
│   ├── architecture.md
│   ├── api-reference.md
│   ├── code0-experience.md
│   └── testing-report.md
├── .gitignore
└── README.md
```

## Development Workflow, Quality Gates & Definition of Done

### Phase Quality Gates

Before advancing between Spec Kit phases, the developer MUST verify that required phase artifacts are complete, requirements and security concerns are addressed, architecture matches this constitution, relevant tests are executed, defects are documented, and the developer understands all completed work. Critical application functionality, security, automated test, or production build failures MUST block progression and completion.

### Feature-Level Definition of Done

A feature is done only when it satisfies approved requirements, complies with this constitution, includes Zod/input validation, error handling, and security checks, passes relevant automated tests and manual workflows, adheres to the design system (including loading/empty/error states), updates relevant docs, is reviewed before commit, and is independently understood by the developer.

### Project-Level Definition of Done

PulseAPI is complete only when all mandatory Frigga Cloud requirements are met: functional MERN app, auth and ownership isolation, MongoDB Atlas persistence, accurate scheduled and manual monitoring, polished dashboard, security review/testing (including SSRF), passing automated tests and production builds, verified green CI (or an infrastructure-related CI failure documented honestly ONLY after equivalent local validation succeeds and the developer explicitly approves the deviation, without ever claiming CI passed), 3-5 genuinely completed and documented Code0 activities, honest known limitations, real screenshots, complete `README.md` with all 9 required sections, zero committed secrets, full local reproducibility, and full independent developer understanding.

## Governance

This constitution is the highest-authority governance document for PulseAPI; all specifications, plans, tasks, code, tests, and documentation MUST comply with it. Mandatory Frigga Cloud assessment requirements cannot be removed, and security controls cannot be weakened without documented review.

- **Amendment Procedure**: Any proposed amendment MUST document the reason, exact change, impact on requirements, architecture, security, testing, and the December 19, 2026 deadline, plus required updates to dependent Spec Kit artifacts.
- **Versioning Policy**: Constitution versions follow `MAJOR.MINOR.PATCH` semantic versioning (MAJOR for breaking governance removals/redefinitions, MINOR for added principles or materially expanded mandates, PATCH for clarifications or non-semantic refinements).
- **Compliance Review**: Every `/speckit-plan`, `/speckit-analyze`, and pre-commit/PR review MUST verify constitutional compliance and justify any deviations explicitly.

**Version**: 1.0.0 | **Ratified**: 2026-12-17 | **Last Amended**: 2026-12-17
