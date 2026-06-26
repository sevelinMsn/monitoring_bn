# API Endpoints Documentation

## Authentication Endpoints

### Register User
```http
POST /auth/register
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "SecurePass123",
  "firstName": "John",
  "lastName": "Doe",
  "role": "DEVELOPER",
  "organizationId": "optional-org-id"
}
```

### Login
```http
POST /auth/login
Content-Type: application/json

{
  "email": "admin@monitoring.com",
  "password": "Admin@123"
}
```

Response:
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "uuid",
    "email": "admin@monitoring.com",
    "firstName": "Admin",
    "lastName": "User",
    "role": "ADMIN",
    "organizationId": null
  }
}
```

### Get Profile
```http
GET /auth/profile
Authorization: Bearer <jwt_token>
```

---

## Project Management Endpoints

### Create Project (Generate API Key)
```http
POST /projects
Authorization: Bearer <jwt_token>
Content-Type: application/json

{
  "name": "MTN Mobile Money - Production",
  "organizationId": "optional-for-admin-manager"
}
```

**Role-based behavior:**
- **ADMIN/MANAGER**: Can specify `organizationId` in request body, or uses their own org if they have one
- **ORGANIZATION_OWNER/DEVELOPER**: Automatically uses their organization (ignores `organizationId` in body)

Response:
```json
{
  "id": "project-uuid",
  "name": "MTN Mobile Money - Production",
  "apiKey": "sk_a1b2c3d4e5f6...",
  "organizationId": "org-uuid",
  "createdAt": "2026-02-19T10:00:00.000Z",
  "updatedAt": "2026-02-19T10:00:00.000Z"
}
```

### Get All Projects
```http
GET /projects
Authorization: Bearer <jwt_token>
```

**Role-based behavior:**
- **ADMIN/MANAGER**: Returns all projects across all organizations
- **ORGANIZATION_OWNER/DEVELOPER**: Returns only projects from their organization

Response:
```json
[
  {
    "id": "project-uuid",
    "name": "MTN Mobile Money - Production",
    "apiKey": "sk_a1b2c3d4e5f6...",
    "organizationId": "org-uuid",
    "createdAt": "2026-02-19T10:00:00.000Z",
    "updatedAt": "2026-02-19T10:00:00.000Z"
  }
]
```

### Get Project by ID
```http
GET /projects/:id
Authorization: Bearer <jwt_token>
```

---

## Transaction Logging Endpoints

### Create Transaction Log
```http
POST /api/logs
x-api-key: sk_your_api_key_here
Content-Type: application/json

{
  "provider": "MTN",
  "amount": 50000,
  "request_sent_at": "2026-02-19T10:00:00Z",
  "response_received_at": "2026-02-19T10:00:04Z",
  "http_status": 200,
  "provider_status": "SUCCESS",
  "callback_received_at": "2026-02-19T10:00:05Z",
  "error_message": null
}
```

**Authentication:** Uses API key in header (`x-api-key`)

**Required Fields:**
- `provider` (string): Provider name (e.g., "MTN", "Airtel", "Bank API")

**Optional Fields:**
- `amount` (number): Transaction amount
- `http_status` (number): HTTP status code (200, 400, 500, etc.)
- `provider_status` (string): Provider-specific status ("SUCCESS", "FAILED", etc.)
- `request_sent_at` (ISO 8601 date string): When request was sent
- `response_received_at` (ISO 8601 date string): When response was received
- `callback_received_at` (ISO 8601 date string): When callback was received
- `error_message` (string): Error message if any

Response:
```json
{
  "id": "log-uuid",
  "projectId": "project-uuid",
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
```

### Get Transaction Logs
```http
GET /api/logs?limit=100&offset=0
x-api-key: sk_your_api_key_here
```

**Query Parameters:**
- `limit` (optional, default: 100): Number of logs to return
- `offset` (optional, default: 0): Number of logs to skip

Returns transaction logs for the project associated with the API key.

### Get Transaction Log by ID (API Key)
```http
GET /api/logs/:id
x-api-key: sk_your_api_key_here
```

### Get Transaction Logs (JWT - Dashboard Access)
```http
GET /api/logs/dashboard?projectId=uuid&organizationId=uuid&limit=100&offset=0
Authorization: Bearer <jwt_token>
```

**Query Parameters:**
- `projectId` (optional): Filter by project ID
- `organizationId` (optional): Filter by organization ID (Super Admin only)
- `limit` (optional, default: 100): Number of logs to return
- `offset` (optional, default: 0): Number of logs to skip

**Access:**
- **Super Admin/Admin**: Can view all logs across all organizations/projects
- **Others**: Must provide `projectId` and have access to that project

**Response includes project and organization info:**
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
    ...
  }
]
```

### Get Project Transaction Logs (JWT)
```http
GET /api/logs/projects/:projectId?limit=100&offset=0
Authorization: Bearer <jwt_token>
```

**Access:** Users with access to the project

### Get Transaction Log by ID (JWT)
```http
GET /api/logs/dashboard/:id?projectId=uuid
Authorization: Bearer <jwt_token>
```

**Query Parameters:**
- `projectId` (optional): Project ID (required for non-admin users)

**Access:** Super Admin can access any log. Others need project access.

---

## API Key Authentication

The transaction logging endpoints use API key authentication instead of JWT tokens.

### How to Use API Keys

1. **Get your API key** by creating a project via `/projects` endpoint
2. **Include API key in request header:**
   ```
   x-api-key: sk_your_api_key_here
   ```
   
   Or use Authorization header:
   ```
   Authorization: Bearer sk_your_api_key_here
   ```

3. **API key automatically associates logs with the correct project**

### Example cURL Requests

**Create Transaction Log:**
```bash
curl -X POST http://localhost:3000/api/logs \
  -H "x-api-key: sk_your_api_key_here" \
  -H "Content-Type: application/json" \
  -d '{
    "provider": "MTN",
    "amount": 50000,
    "http_status": 200,
    "provider_status": "SUCCESS"
  }'
```

**Get Transaction Logs:**
```bash
curl -X GET "http://localhost:3000/api/logs?limit=50" \
  -H "x-api-key: sk_your_api_key_here"
```

---

## Metrics Endpoints

All metrics endpoints require JWT authentication.

### Get Overview Metrics
```http
GET /metrics/overview?projectId=uuid&organizationId=uuid
Authorization: Bearer <jwt_token>
```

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

### Get Provider Comparison
```http
GET /metrics/providers/comparison?projectId=uuid&organizationId=uuid&startDate=2026-02-19T00:00:00Z&endDate=2026-02-19T23:59:59Z
Authorization: Bearer <jwt_token>
```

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
    "totalTransactions": 1000
  }
]
```

### Get System-wide Metrics (Super Admin Only)
```http
GET /metrics/system?projectId=uuid&organizationId=uuid&startDate=2026-02-19T00:00:00Z&endDate=2026-02-19T23:59:59Z
Authorization: Bearer <super_admin_jwt_token>
```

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

### Get Project Metrics
```http
GET /metrics/projects/:projectId?startDate=2026-02-19T00:00:00Z&endDate=2026-02-19T23:59:59Z
Authorization: Bearer <jwt_token>
```

**Path Parameters:**
- `projectId`: Project ID

**Query Parameters:**
- `startDate` (optional): Start date (ISO string)
- `endDate` (optional): End date (ISO string)

**Access:** Users with access to the project

### Get Organization Metrics
```http
GET /metrics/organizations/:organizationId?startDate=2026-02-19T00:00:00Z&endDate=2026-02-19T23:59:59Z
Authorization: Bearer <jwt_token>
```

**Path Parameters:**
- `organizationId`: Organization ID

**Query Parameters:**
- `startDate` (optional): Start date (ISO string)
- `endDate` (optional): End date (ISO string)

**Access:** Users with access to the organization

**Note:** See `METRICS.md` for detailed documentation on metrics endpoints.

---

## Error Responses

### Invalid API Key
```json
{
  "statusCode": 401,
  "message": "Invalid API key",
  "error": "Unauthorized"
}
```

### Missing API Key
```json
{
  "statusCode": 401,
  "message": "API key is required",
  "error": "Unauthorized"
}
```

### Validation Error
```json
{
  "statusCode": 400,
  "message": [
    "provider must be a string",
    "amount must be a number"
  ],
  "error": "Bad Request"
}
```

### Access Denied
```json
{
  "statusCode": 403,
  "message": "Access denied to this project",
  "error": "Forbidden"
}
```

---

## Complete Workflow Example

### 1. Login as Organization Owner
```bash
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "owner@mtn.com",
    "password": "Password123!"
  }'
```

### 2. Create Project (Get API Key)
```bash
curl -X POST http://localhost:3000/projects \
  -H "Authorization: Bearer <jwt_token>" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "MTN Production API"
  }'
```

### 3. Use API Key to Log Transactions
```bash
curl -X POST http://localhost:3000/api/logs \
  -H "x-api-key: sk_<api_key_from_step_2>" \
  -H "Content-Type: application/json" \
  -d '{
    "provider": "MTN",
    "amount": 50000,
    "http_status": 200,
    "provider_status": "SUCCESS",
    "request_sent_at": "2026-02-19T10:00:00Z",
    "response_received_at": "2026-02-19T10:00:04Z"
  }'
```

---

## Notes

- API keys are unique and cannot be regenerated (store securely!)
- Each API key is tied to a specific project
- Transaction logs are automatically associated with the project via API key
- API keys never expire (but can be revoked by deleting the project)
- Use HTTPS in production to protect API keys in transit
