# REST API Reference

Local backend base URL: `http://localhost:5000/api`

## Response Format

Successful data responses:

~~~json
{
  "success": true,
  "data": {}
}
~~~

Error responses include an application error code and message:

~~~json
{
  "success": false,
  "code": "NOT_FOUND",
  "message": "Resource not found"
}
~~~

## Health

| Method | Route | Description |
|---|---|---|
| GET | /health | Server availability |

## Authentication

| Method | Route | Description |
|---|---|---|
| POST | /auth/register | Create an account |
| POST | /auth/login | Authenticate |
| GET | /auth/me | Retrieve authenticated user |
| POST | /auth/logout | Revoke session and clear cookies |

Registration body:

~~~json
{
  "name": "Example User",
  "email": "user@example.com",
  "password": "<your-strong-password>"
}
~~~

Login body:

~~~json
{
  "email": "user@example.com",
  "password": "<your-strong-password>"
}
~~~

## Endpoint Management

All endpoint operations require authentication.

| Method | Route | Description |
|---|---|---|
| GET | /endpoints | List owned endpoints |
| POST | /endpoints | Create endpoint |
| GET | /endpoints/:id | Retrieve endpoint details |
| PATCH | /endpoints/:id | Update endpoint |
| DELETE | /endpoints/:id | Delete endpoint and history |
| POST | /endpoints/:id/check | Execute manual monitoring check |

Example endpoint creation request:

~~~json
{
  "name": "Public API",
  "url": "https://jsonplaceholder.typicode.com/posts/1",
  "description": "Public REST API monitoring",
  "intervalMinutes": 5
}
~~~

Allowed monitoring intervals are 1, 5, and 15 minutes.

A URL change requires explicit confirmation using the `confirmUrlChange` field.

## Analytics

| Method | Route | Description |
|---|---|---|
| GET | /analytics/dashboard?period=24h | Aggregated dashboard |
| GET | /analytics/history/:id?period=24h&page=1 | Endpoint monitoring history |

Supported periods: `24h`, `7d`.

History returns up to 20 records per page, including pagination metadata.

## Authentication and CSRF

Use a cookie-aware HTTP client. Login and registration return session cookies.

For protected state-changing requests:

- Preserve the authentication cookie.
- Read the `pulseapi_csrf` cookie and provide it as `X-CSRF-Token`.
- Send the configured trusted Origin header.

## HTTP Status Codes

| Code | Meaning |
|---|---|
| 200 | Successful request |
| 201 | Resource created |
| 400 | Invalid input |
| 401 | Authentication required or invalid credentials |
| 403 | Rejected security validation |
| 404 | Resource not found or not owned |
| 409 | Conflict, duplicate account, or check in progress |
| 429 | Rate limit or manual-check cooldown |
| 503 | Monitoring service capacity exceeded |

The application-specific error code provides additional context.

## Security Constraints

Target URLs must use HTTP or HTTPS, standard ports, and no embedded credentials.

Unsafe IP literals and local hostname patterns are rejected at registration time. Every outbound check validates resolved addresses before connecting to an approved IP address.

Redirects are not followed, and outbound operations are bounded by a total request deadline.
