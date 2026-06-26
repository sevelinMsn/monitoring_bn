# Transaction Metrics Module

This module provides comprehensive analytics and metrics for transaction logs, including success rates, failure rates, response times, callback delays, and stuck transaction detection.

## Features

- **Overview Metrics**: Overall statistics for today's transactions
- **Provider Comparison**: Compare performance across different providers
- **Project Metrics**: Detailed metrics per project, grouped by provider
- **Organization Metrics**: Aggregate metrics across all projects in an organization
- **System-wide Metrics**: Super Admin can view metrics across all organizations/projects

## Metrics Calculated

### Success/Failure Rates
- **Success Rate**: Percentage of transactions with `httpStatus === 200` and `providerStatus === 'SUCCESS'`
- **Failure Rate**: Percentage of failed transactions
- **HTTP Error Count**: Transactions with HTTP status codes 4xx or 5xx
- **Provider Error Count**: Transactions with HTTP 200 but provider status 'FAILED'
- **User Error Count**: Client-side errors (4xx)

### Performance Metrics
- **Average Response Time**: Time between `requestSentAt` and `responseReceivedAt` (in milliseconds)
- **Average Callback Delay**: Time between `requestSentAt` and `callbackReceivedAt` (in milliseconds)

### Stuck Transactions
- Transactions where:
  - `requestSentAt` exists
  - `callbackReceivedAt` is null
  - More than 5 minutes have elapsed since `requestSentAt`

## Endpoints

All endpoints require JWT authentication unless otherwise specified.

### Overview Metrics

**GET** `/metrics/overview`

Get overall metrics for today's transactions.

**Query Parameters:**
- `projectId` (optional): Filter by project ID
- `organizationId` (optional): Filter by organization ID (Super Admin only)

**Response:**
```json
{
  "totalTransactionsToday": 5000,
  "successfulTransactionsToday": 4250,
  "failedTransactionsToday": 750,
  "overallSuccessRate": 85.0,
  "overallFailureRate": 15.0,
  "avgResponseTimeMs": 2800,
  "avgCallbackDelayMs": 18000,
  "totalStuckTransactions": 25
}
```

**Access:**
- Super Admin: Can filter by any organization/project
- Others: Uses their organization context or specified project

### Provider Comparison

**GET** `/metrics/providers/comparison`

Compare metrics across all providers.

**Query Parameters:**
- `projectId` (optional): Filter by project ID
- `organizationId` (optional): Filter by organization ID (Super Admin only)
- `startDate` (optional): Start date (ISO string)
- `endDate` (optional): End date (ISO string)

**Response:**
```json
[
  {
    "provider": "MTN",
    "successRate": 85.5,
    "failureRate": 14.5,
    "avgResponseTimeMs": 320,
    "avgCallbackDelayMs": 12000,
    "stuckTransactions": 5,
    "totalTransactions": 1000,
    "projectId": "project-uuid",      // Only for Super Admin
    "organizationId": "org-uuid"       // Only for Super Admin
  }
]
```

**Access:**
- Super Admin: Can filter by any organization/project
- Others: Uses their organization context or specified project

### System-wide Metrics (Super Admin Only)

**GET** `/metrics/system`

View metrics for all transactions across all organizations/projects.

**Query Parameters:**
- `projectId` (optional): Filter by project ID
- `organizationId` (optional): Filter by organization ID
- `startDate` (optional): Start date (ISO string)
- `endDate` (optional): End date (ISO string)

**Response:**
```json
[
  {
    "provider": "MTN",
    "projectId": "project-uuid",
    "projectName": "Production API",
    "organizationId": "org-uuid",
    "organizationName": "MTN Mobile Money",
    "totalTransactions": 1000,
    "successfulTransactions": 850,
    "failedTransactions": 150,
    "successRate": 85.0,
    "failureRate": 15.0,
    "httpErrorCount": 50,
    "providerErrorCount": 80,
    "userErrorCount": 20,
    "avgResponseTimeMs": 2500,
    "avgCallbackDelayMs": 15000,
    "stuckTransactions": 10,
    "periodStart": "2026-02-19T00:00:00.000Z",
    "periodEnd": "2026-02-19T23:59:59.000Z"
  }
]
```

**Access:** Super Admin/Admin only

### Project Metrics

**GET** `/metrics/projects/:projectId`

Get transaction metrics for a specific project, grouped by provider.

**Path Parameters:**
- `projectId`: Project ID

**Query Parameters:**
- `startDate` (optional): Start date (ISO string)
- `endDate` (optional): End date (ISO string)

**Response:** Same structure as system-wide metrics, but scoped to the project

**Access:** Users with access to the project

### Organization Metrics

**GET** `/metrics/organizations/:organizationId`

Get transaction metrics for all projects in an organization, grouped by provider.

**Path Parameters:**
- `organizationId`: Organization ID

**Query Parameters:**
- `startDate` (optional): Start date (ISO string)
- `endDate` (optional): End date (ISO string)

**Response:** Same structure as system-wide metrics, but scoped to the organization

**Access:** Users with access to the organization

## Transaction Logs Endpoints (Enhanced)

### System-wide Transaction Logs (Super Admin)

**GET** `/api/logs/dashboard`

View all transaction logs across all organizations/projects.

**Query Parameters:**
- `projectId` (optional): Filter by project ID
- `organizationId` (optional): Filter by organization ID (Super Admin only)
- `limit` (optional): Number of logs to return (default: 100)
- `offset` (optional): Number of logs to skip (default: 0)

**Response:**
```json
[
  {
    "id": "log-uuid",
    "projectId": "project-uuid",
    "project": {
      "id": "project-uuid",
      "name": "Production API",
      "organization": {
        "id": "org-uuid",
        "name": "MTN Mobile Money"
      }
    },
    "provider": "MTN",
    "amount": 50000,
    "httpStatus": 200,
    "providerStatus": "SUCCESS",
    "requestSentAt": "2026-02-19T10:00:00.000Z",
    "responseReceivedAt": "2026-02-19T10:00:04.000Z",
    "callbackReceivedAt": "2026-02-19T10:00:05.000Z",
    "errorMessage": null,
    "createdAt": "2026-02-19T10:00:00.000Z"
  }
]
```

**Access:** Super Admin/Admin can view all logs. Others use project-specific endpoint.

### Project Transaction Logs

**GET** `/api/logs/projects/:projectId`

Get transaction logs for a specific project.

**Path Parameters:**
- `projectId`: Project ID

**Query Parameters:**
- `limit` (optional): Number of logs to return (default: 100)
- `offset` (optional): Number of logs to skip (default: 0)

**Access:** Users with access to the project

### Get Transaction Log by ID (JWT)

**GET** `/api/logs/dashboard/:id`

Get a specific transaction log by ID.

**Path Parameters:**
- `id`: Transaction log ID

**Query Parameters:**
- `projectId` (optional): Project ID (required for non-admin users)

**Access:** Super Admin can access any log. Others need project access.

## Access Control

### Super Admin/Admin
- Can view metrics and logs for **all organizations and projects**
- Can filter by `organizationId` or `projectId` in query parameters
- System-wide endpoints available

### Organization Owner
- Can view metrics and logs for **their organization and projects**
- Can access project and organization-level endpoints

### Manager/Developer/Viewer
- Can view metrics and logs for **projects in their organization**
- Can access project-level endpoints only

## Usage Examples

### Get Today's Overview (Organization Context)
```bash
curl -X GET "http://localhost:3000/metrics/overview" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

### Compare Providers (Last 7 Days)
```bash
curl -X GET "http://localhost:3000/metrics/providers/comparison?startDate=2026-02-12T00:00:00Z&endDate=2026-02-19T23:59:59Z" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

### Get System-wide Metrics (Super Admin)
```bash
curl -X GET "http://localhost:3000/metrics/system?organizationId=org-uuid" \
  -H "Authorization: Bearer SUPER_ADMIN_JWT_TOKEN"
```

### Get Project Metrics
```bash
curl -X GET "http://localhost:3000/metrics/projects/project-uuid?startDate=2026-02-19T00:00:00Z" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

### Get All Transaction Logs (Super Admin)
```bash
curl -X GET "http://localhost:3000/api/logs/dashboard?organizationId=org-uuid&limit=50" \
  -H "Authorization: Bearer SUPER_ADMIN_JWT_TOKEN"
```

## Integration with Dashboard

These metrics endpoints are designed to power dashboard views:

1. **Overview Dashboard**: Use `/metrics/overview` for high-level stats
2. **Provider Comparison Chart**: Use `/metrics/providers/comparison` for provider performance
3. **Project Details**: Use `/metrics/projects/:projectId` for project-specific analytics
4. **Transaction Logs Table**: Use `/api/logs/dashboard` or `/api/logs/projects/:projectId` for detailed logs

## Notes

- Default time period for metrics is **last 24 hours** if not specified
- Stuck transaction threshold is **5 minutes** (configurable in code)
- All timestamps are in UTC
- Metrics are calculated in real-time from transaction logs
- No caching is implemented - metrics are computed on-demand
