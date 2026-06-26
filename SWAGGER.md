# Swagger API Documentation

## Overview

The API documentation is automatically generated using Swagger/OpenAPI and is available at:

**http://localhost:3000/api**

## Accessing Swagger UI

1. Start the development server:
   ```bash
   npm run start:dev
   ```

2. Open your browser and navigate to:
   ```
   http://localhost:3000/api
   ```

## Features

- **Interactive API Testing**: Test endpoints directly from the browser
- **Authentication Support**: 
  - JWT Bearer tokens for protected endpoints
  - API Key authentication for transaction logging endpoints
- **Request/Response Examples**: See example payloads for all endpoints
- **Schema Documentation**: View detailed DTO schemas with validation rules

## Authentication in Swagger

### JWT Authentication

1. Click the **"Authorize"** button at the top of the Swagger UI
2. In the "JWT-auth" section, enter your JWT token:
   ```
   eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
   ```
3. Click **"Authorize"** and then **"Close"**
4. All protected endpoints will now include the Authorization header

### API Key Authentication

1. Click the **"Authorize"** button
2. In the "api-key" section, enter your API key:
   ```
   sk_a1b2c3d4e5f6...
   ```
3. Click **"Authorize"** and then **"Close"**
4. Transaction logging endpoints will use this API key

## Getting Started

### Step 1: Register/Login

1. Use `/auth/register` to create an organization owner account
2. Use `/auth/login` to get a JWT token
3. Copy the `access_token` from the response

### Step 2: Authorize in Swagger

1. Click **"Authorize"** button
2. Paste your JWT token in the "JWT-auth" field
3. Click **"Authorize"**

### Step 3: Create a Project

1. Use `POST /projects` to create a project
2. Copy the `apiKey` from the response

### Step 4: Use API Key for Logging

1. Click **"Authorize"** again
2. Paste your API key in the "api-key" field
3. Click **"Authorize"**
4. Now you can use `POST /api/logs` to log transactions

## API Tags

The API is organized into the following tags:

- **auth** - Authentication endpoints (register, login, profile)
- **projects** - Project management and API key generation
- **logs** - Transaction logging endpoints
- **team** - Team member management

## Tips

- **Persist Authorization**: Swagger UI will remember your tokens during the session
- **Try It Out**: Click "Try it out" on any endpoint to test it
- **View Schemas**: Click on any DTO name to see its full schema
- **Example Values**: All endpoints include example request/response payloads

## Exporting Documentation

You can export the OpenAPI specification:

```bash
# Get the JSON spec
curl http://localhost:3000/api-json > openapi.json

# Get the YAML spec
curl http://localhost:3000/api-yaml > openapi.yaml
```

## Customization

Swagger configuration is in `src/main.ts`. You can customize:

- API title and description
- Version
- Tags
- Authentication schemes
- Server URLs

## Production

For production, consider:

- Disabling Swagger in production (check `NODE_ENV`)
- Adding authentication to Swagger UI itself
- Customizing the Swagger UI theme
- Limiting Swagger access to internal networks

Example production check:

```typescript
if (process.env.NODE_ENV !== 'production') {
  SwaggerModule.setup('api', app, document);
}
```
