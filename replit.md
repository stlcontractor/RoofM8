# RoofM8 - ServiceM8 Roof Measurement Addon

## Project Overview
RoofM8 is a web-based roof measurement addon that uses the Google Solar API to automatically measure properties. It features username/password authentication with per-tier measurement limits (default 10 measurements per subscription tier).

## Architecture

### Backend (Express.js + TypeScript)
- **Authentication:** Username/password login with SHA256 hashing, 7-day session cookies
- **Database:** PostgreSQL with Drizzle ORM
- **API Routes:**
  - `POST /api/auth/login` - Username/password login
  - `GET /api/auth/me` - Get current user
  - `POST /api/auth/logout` - Logout
  - `GET /api/measurements` - List all measurements
  - `GET /api/measurements/:id` - Get specific measurement
  - `POST /api/measurements` - Create new measurement (checks limit)

### Frontend (React + TypeScript + Vite)
- **Pages:**
  - `/login` - Login page (public)
  - `/` - Dashboard with measurement list and form
  - `/settings` - Settings page
- **Authentication:** `useAuth()` hook manages user state via React Query
- **Measurement Tracking:** UI shows `X/10 measurements used` in sidebar

### Database Schema
- **users table:** id, username (unique), password (SHA256), measurementsUsed, measurementsLimit
- **measurements table:** id, address, jobId (optional), totalSqFt, pitchData, diagramUrl, createdAt

## Google Solar API Integration
- **File:** `server/solar.ts`
- **API Key:** Set via `GOOGLE_API_KEY` environment variable (no user input required)
- **Behavior:**
  1. Geocodes address to coordinates
  2. Calls Google Solar API for real roof data
  3. Falls back to simulated data if API unavailable
  4. Returns totalSqFt and pitchData (roof pitch per side)

## Measurement Limits & Billing
- Each subscription tier allows a fixed number of measurement pulls (default 10)
- Backend tracks `measurementsUsed` and `measurementsLimit` per user
- When limit reached:
  - Frontend shows "Measurement Limit Reached" alert
  - Form becomes disabled
  - POST to `/api/measurements` returns 403 with limit message
- Admin can upgrade users by updating `measurementsLimit` in database

## Default Test Credentials
- **Username:** demo
- **Password:** demo123
- **Measurements available:** 10/10

## Deployment
- **Production URL:** https://roof-m-8--lgregorybuildin.replit.app
- **OAuth Redirect URI:** https://roof-m-8--lgregorybuildin.replit.app/api/auth/servicem8/callback
- **Environment Variables:**
  - `GOOGLE_API_KEY` - Google Maps/Solar API key (provided by RoofM8)
  - `SESSION_SECRET` - Session encryption (managed by Replit)
  - `DATABASE_URL` - PostgreSQL connection (managed by Replit)

## Key Files
- `server/routes.ts` - All API endpoints with auth & measurement limit checks
- `server/storage.ts` - Database access layer with measurement tracking
- `server/solar.ts` - Google Solar API client with geocoding
- `shared/schema.ts` - Drizzle ORM schema (users + measurements)
- `client/src/hooks/use-auth.ts` - Authentication state management
- `client/src/pages/login.tsx` - Login page
- `client/src/components/measurement-form.tsx` - Roof measurement form

## Known Platform Notes
- The "Start application" workflow runs without `waitForPort` — Replit's port detection mechanism does not reliably detect port 5000 in this environment, but the app runs correctly and responds on port 5000. Do NOT add `waitForPort: 5000` to the workflow configuration.
- `server/db.ts` has a PostgreSQL pool error handler to prevent uncaught connection errors from crashing the process.

## Dependency Notes (last updated March 2026)
- minimatch: 9.0.9 (security fix applied)
- rollup: 4.59.0 (security fix applied)
- tsx: 4.20.5
- TypeScript type fix in `client/src/hooks/use-auth.ts`: uses `import type { User }` from `@shared/schema`

## Future Enhancements
- Integrate with real ServiceM8 marketplace for subscription verification
- Add admin dashboard for user management and tier configuration
- Email notifications when measurement limit is reached
- Integration with ServiceM8 job system for automatic address lookup
