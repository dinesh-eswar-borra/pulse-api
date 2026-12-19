# PulseAPI

**API Health and Performance Monitoring System**

PulseAPI is a full-stack MERN application that helps developers continuously monitor the availability and response times of public HTTP APIs through a centralized observability dashboard.

Developed by **Dinesh Eswar Borra** for the Frigga Cloud Software Developer Intern assessment.

## Problem Statement

Developers frequently depend on external APIs and web services. Manually checking these endpoints makes it difficult to detect failures, measure performance, and maintain a reliable history of their availability.

PulseAPI addresses this problem by automating HTTP health checks, recording monitoring results in MongoDB, and presenting actionable performance metrics through an interactive dashboard.

## Features

- Secure user registration, login, logout, and persistent sessions.
- User-specific monitoring workspaces with ownership isolation.
- Create, view, update, search, filter, sort, and delete monitored endpoints.
- Automatic monitoring at configurable 1, 5, or 15-minute intervals.
- On-demand health checks with cooldown and concurrency protection.
- HTTP status, latency, availability, and failure tracking.
- Observed uptime and average response time calculations.
- Dashboard analytics for the last 24 hours and 7 days.
- Individual endpoint details and paginated monitoring history.
- Responsive dark and light theme interfaces.
- SSRF-aware outbound HTTP requests and input validation.
- Automated tests using isolated MongoDB replica sets.

## Screenshots

### Monitoring dashboard

![Monitoring dashboard](docs/screenshots/dashboard.png)

### Endpoint management

![Endpoints](docs/screenshots/endpoints.png)

### Individual endpoint monitoring

![Endpoint details](docs/screenshots/endpoints-details.png)

### Light theme

![Light theme](docs/screenshots/light-theme.png)

### Authentication

![Login](docs/screenshots/login.png)

These screenshots were captured from the running application using real monitoring data.

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React, TypeScript, Vite |
| Styling | Tailwind CSS, CSS design tokens, Geist fonts |
| Visualization | Recharts |
| Interface icons | Lucide React |
| HTTP client | Axios |
| Routing | React Router |
| Backend | Node.js, Express.js, TypeScript |
| Database | MongoDB Atlas, Mongoose |
| Validation | Zod |
| Authentication | JWT, bcrypt, HTTP-only cookies |
| Security | Helmet, CSRF protection, rate limiting, IP validation |
| Scheduling | Node-cron |
| Testing | Vitest, Supertest, MongoDB Memory Server |
| Development | VS Code, Code0, GitHub Spec Kit, Git |
| CI | GitHub Actions |

## Application Architecture

PulseAPI follows a modular client-server architecture.

~~~mermaid
flowchart TD
    U[User] --> R[React Frontend]
    R --> A[Express REST API]
    A --> M[Authentication and Validation]
    M --> C[Controllers]
    C --> S[Application Services]
    S --> DB[(MongoDB Atlas)]
    J[Monitoring Scheduler] --> E[Monitoring Engine]
    S --> E
    E --> N[Network Safety Policy]
    N --> H[Public HTTP API]
    E --> DB
    DB --> S
    S --> A
    A --> R
~~~

The frontend communicates with the Express REST API. The backend handles validation, authentication, business logic, monitoring, and database persistence.

The monitoring scheduler operates within the backend process and dispatches health checks independently of active browser sessions.

## Project Structure

~~~text
pulse-api/
├── client/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── styles/
│   │   └── types/
│   ├── package.json
│   └── vite.config.ts
├── server/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── jobs/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── utils/
│   │   └── validators/
│   ├── tests/
│   ├── .env.example
│   └── package.json
├── docs/
├── specs/
├── .specify/
├── .github/workflows/
└── README.md
~~~

## Setup and Installation

### Prerequisites

- Node.js 24 and npm
- Git
- MongoDB Atlas account or a MongoDB replica set
- Internet connectivity for monitoring public endpoints

Docker is not required.

### 1. Clone the repository

Use the repository's GitHub **Code** button to copy its HTTPS clone URL.

~~~bash
git clone <repository-url>
cd pulse-api
~~~

### 2. Install dependencies

~~~bash
cd server
npm ci
cd ../client
npm ci
cd ..
~~~

### 3. Configure MongoDB Atlas

1. Create or select a MongoDB cluster.
2. Create a database user with the required database permissions.
3. Authorize your trusted outgoing IP address in Atlas Network Access.
4. Obtain the MongoDB connection string.
5. Use the `pulseapi` database.

MongoDB transactions require a replica set. MongoDB Atlas supports this requirement.

### 4. Configure environment variables

Copy `server/.env.example` to `server/.env`.

PowerShell:

~~~powershell
Copy-Item server/.env.example server/.env
~~~

Linux/macOS:

~~~bash
cp server/.env.example server/.env
~~~

Replace the connection string and JWT secret placeholders with your own values.

Generate a random JWT secret:

~~~bash
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
~~~

| Variable | Purpose |
|---|---|
| NODE_ENV | Application environment |
| PORT | Backend port, default 5000 |
| MONGODB_URI | MongoDB replica-set connection string |
| JWT_SECRET | Secret used to sign authentication tokens |
| JWT_EXPIRES_IN | 24-hour authentication lifetime |
| CLIENT_ORIGIN | Trusted frontend origin |
| MONITOR_CRON_SCHEDULE | Scheduler tick expression |

Never commit the actual `.env` file or database credentials.

## Running the Application

Open two terminals from the repository root.

Terminal 1:

~~~bash
cd server
npm run dev
~~~

Terminal 2:

~~~bash
cd client
npm run dev
~~~

Open **http://localhost:5173**.

The backend listens on **http://localhost:5000**. Vite proxies frontend API requests to the backend during development.

A successful backend startup initializes the database, indexes, and monitoring scheduler.

To check the backend independently, open:

http://localhost:5000/api/health

## Demonstration Workflow

1. Register a new account and sign in.
2. Add a public endpoint such as:
   - Name: JSONPlaceholder API
   - URL: https://jsonplaceholder.typicode.com/posts/1
   - Interval: 1 minute
3. Observe its initial and scheduled monitoring results.
4. Open the endpoint details page.
5. Trigger a manual check and inspect its history.
6. Add a disposable failing endpoint using:
   https://jsonplaceholder.typicode.com/posts/999999
7. Observe the failure status and HTTP response.
8. Delete the disposable endpoint when finished.

The screenshots above document the local demonstration. A hosted public application is not currently provided.

## Monitoring Rules

| Rule | Configuration |
|---|---|
| HTTP method | GET |
| Success condition | HTTP 200-299 |
| Supported intervals | 1, 5, 15 minutes |
| Endpoint limit | 10 per user |
| Request deadline | 10 seconds |
| Response body limit | 64 KiB |
| Concurrent checks | 5 |
| Waiting queue | 25 |
| Manual check cooldown | 30 seconds |
| Monitoring history retention | 30 days |
| History pagination | 20 records per page |
| Dashboard refresh | Approximately 30 seconds |

Observed uptime is calculated as:

Observed uptime = successful completed checks / total completed checks x 100

Average response time excludes checks without a measured timing. Missing monitoring observations are not treated as successful checks or fabricated retrospectively.

## Security

- Password hashing with bcrypt.
- Expiring JWT authentication using HTTP-only cookies.
- Logout token revocation.
- CSRF and trusted-origin checks on protected mutations.
- Ownership checks for endpoint and analytics access.
- Zod request validation and centralized error handling.
- Public destination validation, private address blocking, and DNS pinning.
- HTTPS certificate validation.
- No automatic redirect following.
- Request deadlines, bounded concurrency, and API rate limiting.

## Testing

The project includes three automated test suites.

| Suite | Tests passed |
|---|---:|
| API integration | 13 |
| Monitoring client and network security | 40 |
| Monitoring engine integration | 7 |
| Total | 60 |

All 60 automated tests passed during local verification on December 18, 2026.

Run the tests:

~~~bash
cd server
npm test
~~~

Integration tests use isolated MongoDB Memory Server replica sets. They do not require access to the development Atlas database.

Backend validation:

~~~bash
cd server
npm run typecheck
npm run build
~~~

Frontend validation:

~~~bash
cd client
npm run lint
npm run build
~~~

GitHub Actions is configured to repeat installation, testing, linting, and build checks. The local test results above are separate from CI results.

## AI-Assisted Development Experience

I used the Frigga Cloud Code0 VS Code extension
during three stages of development. Its recommendations
were independently evaluated before implementation.

| Activity | How Code0 helped | Independent verification | Final outcome |
|---|---|---|---|
| Architecture and planning | Reviewed the MERN architecture, authentication, monitoring and database design. | Compared recommendations against assessment requirements and validated functionality through API requests and integration tests. | Established a modular architecture and structured implementation plan. |
| Backend security and reliability | Identified network validation and monitoring reliability improvements. | Verified IP validation, DNS pinning, redirect handling, request deadlines and concurrency behavior. | Improved network security and increased automated test coverage from 13 to 60 passing tests. |
| Frontend reliability | Reviewed request cancellation, chart accuracy, loading states and accessibility. | Verified actual monitoring gaps, existing request handling and frontend behavior. | Improved chart accuracy, request cancellation, refresh feedback and chart accessibility. Frontend build and lint passed. |

Detailed findings, accepted and rejected recommendations,
and verification evidence are available in
[Code0 Development Experience](docs/code0-experience.md).

## Known Limitations

- Monitoring runs in a single backend process and is not designed as a distributed monitoring platform.
- Monitoring pauses when the backend is offline.
- Only public HTTP/HTTPS GET endpoints on standard ports are supported.
- Monitoring intervals are approximate and depend on scheduler ticks and worker capacity.
- No email alerts, webhook alerts, or multi-region probes are implemented.
- Analytics reflect observed checks rather than guaranteed continuous availability.
- The frontend production build has a JavaScript bundle-size warning; route-based code splitting is a potential improvement.
- Historical changes to monitoring intervals may affect frontend gap detection.
- The automated suite does not replace exhaustive browser accessibility, load, or penetration testing.

## Additional Documentation

- [Application Architecture](docs/architecture.md)
- [REST API Reference](docs/api-reference.md)
- [Testing Report](docs/testing-report.md)
- [Code0 Development Experience](docs/code0-experience.md)
- [Feature Specifications](specs/001-api-health-monitoring/)

## Author

**Dinesh Eswar Borra**

Software Developer Intern Assessment — Frigga Cloud
