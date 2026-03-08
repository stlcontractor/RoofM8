# ServiceM8 Roof Measurement Simulator

A full-stack application that serves as a ServiceM8 add-on for automating roof measurements using simulated Google Solar API integration with ServiceM8 OAuth authentication.

## Features

### Authentication
- ServiceM8 OAuth 2.0 integration with App ID (470405) and App Secret
- Session-based authentication with 7-day timeout
- Secure cookie-based session storage
- Protected measurement endpoints

### Roof Measurement
- Dashboard for viewing historical measurements
- Form to input address and optional Job ID
- Simulated Google Solar API integration returning:
  - Total square footage calculation
  - Pitch data for each roof side (North, South, East, West)
  - Mock roof diagram images
- Persistent storage in PostgreSQL database

### Tech Stack
- **Frontend**: React + TypeScript + TailwindCSS + Shadcn UI
- **Backend**: Express.js + Node.js
- **Database**: PostgreSQL with Drizzle ORM
- **Authentication**: ServiceM8 OAuth 2.0
- **Session Management**: Express cookie-parser

## Database Schema

### `measurements` table
- `id`: Primary key (serial)
- `jobId`: Optional ServiceM8 job identifier
- `address`: Property address
- `totalSqFt`: Calculated roof area in square feet
- `pitchData`: JSON array of roof side pitches
- `diagramUrl`: Image URL of roof diagram
- `createdAt`: Timestamp

### `users` table
- `id`: Primary key (serial)
- `servicem8UserId`: ServiceM8 user identifier
- `servicem8AccessToken`: OAuth access token
- `servicem8RefreshToken`: OAuth refresh token
- `servicem8TokenExpiresAt`: Token expiration timestamp
- `email`: User email
- `name`: User name
- `createdAt`, `updatedAt`: Timestamps

## Environment Variables

Set in Replit secrets (shared environment):
- `SERVICEM8_APP_ID`: OAuth App ID
- `SERVICEM8_APP_SECRET`: OAuth App Secret
- `SERVICEM8_OAUTH_REDIRECT_URI`: Redirect URL (http://localhost:5000/api/auth/servicem8/callback)
- `DATABASE_URL`: PostgreSQL connection string

## API Routes

### Authentication
- `GET /api/auth/servicem8` - Initiate OAuth login
- `GET /api/auth/servicem8/callback` - OAuth callback endpoint
- `GET /api/auth/me` - Get current authenticated user
- `POST /api/auth/logout` - Logout current user

### Measurements
- `GET /api/measurements` - List all measurements (authenticated)
- `POST /api/measurements` - Create new measurement (authenticated)
- `GET /api/measurements/:id` - Get specific measurement (authenticated)

## Future Integration Steps

To connect to the real Google Solar API:
1. Obtain Google Maps API key with Solar API enabled
2. Update `server/servicem8.ts` with actual API calls
3. Replace simulated data generation with real API responses
4. Implement proper error handling for API failures

## Running the Application

```bash
npm run dev  # Start development server on port 5000
npm run db:push  # Push database schema changes
```

The application seeds sample data on first run with two test measurements.
