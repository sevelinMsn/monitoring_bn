# API Health Monitoring Module

This module lets you monitor whether **provider APIs are up** by periodically pinging health endpoints (e.g. `https://mtnapi.com/health`). It works alongside transaction monitoring to answer: *"Is the provider down or is it our API?"*

## How It Works

1. **Add health endpoints** per project (provider name + URL + optional interval).
   - **Each project can monitor multiple APIs** (e.g., MTN, Airtel, Bank API, etc.)
   - **Organizations can monitor multiple APIs** across multiple projects
2. The system **pings each endpoint** on a schedule (e.g. every 5 minutes).
3. Each result is stored in **API health logs** (status code, response time, timestamp).
4. **Alerts** are created when:
   - HTTP status ≠ 200 → **API down**
   - Response time > threshold → **API slow**
   - Multiple consecutive failures → **Persistent downtime**
5. **Dashboard** and **metrics** endpoints expose uptime %, avg response time, and last status.
   - View at **project level** (all APIs for one project)
   - View at **organization level** (all APIs across all projects)

## Database Tables

- **api_health_endpoints** – Project, provider name, URL, interval (minutes), active flag.
- **api_health_logs** – Endpoint, HTTP status, response time (ms), success, error message, timestamp.

## Endpoints (all require JWT)

| Method | Path | Description | Access |
|--------|------|-------------|--------|
| POST | `/api-health/projects/:projectId/endpoints` | Add health endpoint (project can have multiple) | Org Owner, Super Admin |
| PUT | `/api-health/endpoints/:endpointId` | Update endpoint | Org Owner, Super Admin |
| DELETE | `/api-health/endpoints/:endpointId` | Delete endpoint | Org Owner, Super Admin |
| GET | `/api-health/endpoints` | **List all endpoints** (Super Admin: all orgs/projects, optional filters) | **Super Admin only** |
| GET | `/api-health/projects/:projectId/endpoints` | List endpoints for project | All org users, Super Admin |
| GET | `/api-health/organizations/:organizationId/endpoints` | List all endpoints across all projects in organization | Org users, Super Admin |
| GET | `/api-health/dashboard` | **System-wide dashboard** (all APIs across all organizations) | **Super Admin only** |
| GET | `/api-health/projects/:projectId/dashboard` | Dashboard panel (project-level: all APIs for this project) | All org users, Super Admin |
| GET | `/api-health/organizations/:organizationId/dashboard` | Dashboard panel (org-level: all APIs across all projects) | Org users, Super Admin |
| GET | `/api-health/metrics` | **System-wide metrics** (Super Admin: all endpoints, optional filters) | **Super Admin only** |
| GET | `/api-health/projects/:projectId/metrics` | Metrics (uptime %, avg response time, consecutive failures) | All org users, Super Admin |
| GET | `/api-health/logs` | **System-wide logs** (Super Admin: all logs, optional filters) | **Super Admin only** |
| GET | `/api-health/projects/:projectId/logs` | Health check logs (optional `endpointId`, `limit`, `offset`) | All org users, Super Admin |
| POST | `/api-health/endpoints/:endpointId/check` | Trigger health check now | Org Owner, Super Admin |

## Add Health Endpoint

**Request**

```http
POST /api-health/projects/:projectId/endpoints
Authorization: Bearer <jwt>
Content-Type: application/json

{
  "provider": "MTN",
  "endpointUrl": "https://mtnapi.com/health",
  "intervalMinutes": 5
}
```

- **provider**: Display name (e.g. MTN, Airtel, Bank API).
- **endpointUrl**: URL to GET (must be HTTPS in production).
- **intervalMinutes**: Optional; default 5, min 1, max 60.

**Note**: You can add **multiple health endpoints** to the same project. For example:
- Project "Production API" can monitor: MTN, Airtel, Bank API, Ecobank
- Each endpoint is pinged independently based on its interval
- Organizations can have multiple projects, each monitoring different APIs

## Scheduled Checks

- A **cron job runs every minute**.
- For each active endpoint, if the time since the last check is ≥ `intervalMinutes`, a GET request is sent.
- Response time and status code are stored; alerts are evaluated (down / slow / persistent downtime).

## Alert Rules

| Condition | Alert type | Description |
|-----------|------------|-------------|
| HTTP status ≠ 200 | `api_down` | API health check failed |
| Response time > threshold | `api_slow` | API slow (default threshold 5000 ms) |
| N consecutive failures | `api_persistent_downtime` | Persistent downtime (default N = 3) |

Duplicate alerts of the same type for the same project are throttled (e.g. once per 15 minutes).

## Configuration (optional)

In `.env`:

```env
# Response time in ms above which "API slow" alert is triggered (default: 5000)
API_HEALTH_SLOW_THRESHOLD_MS=5000

# Consecutive failures before "persistent downtime" alert (default: 3)
API_HEALTH_PERSISTENT_FAILURES=3
```

## Dashboard Panel Response

### Project-Level Dashboard

**GET** `/api-health/projects/:projectId/dashboard`

Returns all APIs monitored by a specific project:

```json
[
  {
    "provider": "MTN",
    "endpointUrl": "https://mtnapi.com/health",
    "status": "Up",
    "avgResponseMs": 400,
    "lastCheckedAt": "2026-02-19T10:00:04.000Z"
  },
  {
    "provider": "Airtel",
    "endpointUrl": "https://airtelapi.com/status",
    "status": "Down",
    "avgResponseMs": null,
    "lastCheckedAt": "2026-02-19T10:00:00.000Z"
  }
]
```

### Organization-Level Dashboard

**GET** `/api-health/organizations/:organizationId/dashboard`

Returns all APIs monitored across **all projects** in the organization:

```json
[
  {
    "provider": "MTN",
    "endpointUrl": "https://mtnapi.com/health",
    "projectName": "Production API",
    "status": "Up",
    "avgResponseMs": 400,
    "lastCheckedAt": "2026-02-19T10:00:04.000Z"
  },
  {
    "provider": "Airtel",
    "endpointUrl": "https://airtelapi.com/status",
    "projectName": "Staging API",
    "status": "Up",
    "avgResponseMs": 350,
    "lastCheckedAt": "2026-02-19T10:00:03.000Z"
  },
  {
    "provider": "Bank API",
    "endpointUrl": "https://bankapi.com/health",
    "projectName": "Production API",
    "status": "Down",
    "avgResponseMs": null,
    "lastCheckedAt": "2026-02-19T10:00:00.000Z"
  }
]
```

Use this to build a table: **Provider | Endpoint URL | Project | Status | Avg Response | Last Checked**.

**Key Point**: Organizations can monitor **multiple APIs** across **multiple projects**. Each project can have multiple health endpoints.

## Metrics Response

**GET** `/api-health/projects/:projectId/metrics?hours=24&endpointId=optional`

```json
[
  {
    "provider": "MTN",
    "endpointUrl": "https://mtnapi.com/health",
    "uptimePercent": 99.5,
    "avgResponseTimeMs": 320,
    "lastStatus": 200,
    "lastResponseTimeMs": 350,
    "lastCheckedAt": "2026-02-19T10:00:00.000Z",
    "isUp": true,
    "consecutiveFailures": 0
  }
]
```

- **uptimePercent**: % of successful checks in the time window.
- **consecutiveFailures**: Current run of failures (for persistent downtime).

## Super Admin / Admin Access

**Super Admin** and **Admin** users can access **all** health endpoints, logs, and metrics across **all organizations and projects**:

### System-Wide Endpoints (Super Admin Only)

- **GET** `/api-health/endpoints?organizationId=...&projectId=...` - View all endpoints (optional filters)
- **GET** `/api-health/logs?organizationId=...&projectId=...&endpointId=...` - View all logs (optional filters)
- **GET** `/api-health/metrics?organizationId=...&projectId=...&endpointId=...` - View all metrics (optional filters)
- **GET** `/api-health/dashboard` - System-wide dashboard (all APIs across all organizations)

**Example - Super Admin viewing all logs:**
```bash
# View all logs across all organizations
GET /api-health/logs

# View logs for specific organization
GET /api-health/logs?organizationId=org-uuid

# View logs for specific project
GET /api-health/logs?projectId=project-uuid

# View logs for specific endpoint
GET /api-health/logs?endpointId=endpoint-uuid
```

**Example - Super Admin viewing all endpoints:**
```bash
# View all endpoints
GET /api-health/endpoints

# View endpoints for specific organization
GET /api-health/endpoints?organizationId=org-uuid

# View endpoints for specific project
GET /api-health/endpoints?projectId=project-uuid
```

### Organization/Project Users

- Can only access endpoints/logs/metrics for their own organization
- Must use project-specific or organization-specific endpoints
- Cannot use system-wide endpoints

## Integration with Transaction Monitoring

- **Transaction failures spike + API health down** → likely **provider issue**.
- **Transaction failures spike + API health OK** → likely **your system / integration** issue.

Use the same **Alerts** and **Dashboard** as the rest of the app; alert types `api_down`, `api_slow`, and `api_persistent_downtime` are stored in the existing `alerts` table with `projectId`.

## Optional Future Enhancements

- Multiple URLs per provider.
- History charts (uptime % per day/week/month).
- SLA monitoring (expected vs actual uptime).
- Email/webhook for health alerts.
- Anomaly detection (e.g. predict issues before they spike).
