# Skywalk - ServiceM8 Roof Measurement Addon

## Project Overview
Skywalk is a web-based roof measurement addon for ServiceM8 that uses the Google Solar API to automatically measure properties. It features email/password authentication with per-tier measurement limits (default 10 measurements per subscription tier). It is designed as a ServiceM8 Partner Platform addon with a manifest, event callback, and embeddable job view.

## Architecture

### Backend (Express.js + TypeScript)
- **Authentication:** Email/password login with SHA256 hashing, 7-day session cookies
- **Database:** PostgreSQL with Drizzle ORM
- **API Routes:**
  - `POST /api/auth/login` - Email/password login (field: `email`)
  - `GET /api/auth/me` - Get current user
  - `POST /api/auth/logout` - Logout
  - `GET /api/measurements` - List all measurements
  - `GET /api/measurements/:id` - Get specific measurement
  - `POST /api/measurements` - Create new measurement (checks limit, computes roofing breakdown)
  - `PATCH /api/measurements/:id/pipe-boots` - Override pipe boot sizes/quantities
  - `POST /api/measurements/:id/post-diary` - Post PDF report to ServiceM8 job diary
  - `GET /manifest.json` - ServiceM8 addon manifest (URLs auto-generated from request host)
  - `POST /api/sm8/event` - ServiceM8 event callback; verifies HMAC-SHA256 JWT, creates addon session, returns embed URL
  - `GET /api/sm8/session/:token` - Returns addon session data (jobId, address, measurementId)
  - `POST /api/sm8/measure` - Runs Google Solar measurement for a session's address; checks for existing jobId measurement first; returns complexity detection + cost estimates
  - `POST /api/sm8/recalculate` - Recalculates with new waste factor and tier selection, updates DB
  - `POST /api/sm8/diary` - Posts PDF to ServiceM8 job diary using session's SM8 access token
  - `GET /api/prices` - Returns all material prices grouped by tier (good/better/best) + last updated date
  - `PUT /api/prices` - Admin: bulk update material prices
  - `POST /api/admin/prices/refresh` - Admin: apply quarterly 3% inflation adjustment to all prices
  - `GET /api/admin/users` - Admin: list all users
  - `POST /api/admin/users` - Admin: create user (email, password, limit, isAdmin)
  - `PATCH /api/admin/users/:id` - Admin: update user limit/password/isAdmin
  - `DELETE /api/admin/users/:id` - Admin: delete user (cannot delete own account)

### Frontend (React + TypeScript + Vite)
- **Pages:**
  - `/login` - Login page (public) — email + password
  - `/` - Dashboard with measurement list (searchable, sortable by date, filterable by date range) and form
  - `/settings` - Settings page with 3 tabs: Integration, Material Prices, Users (admin only)
  - `/embed?token=<token>` - ServiceM8 job embed (no login required); auto-measures, waste factor selector with auto-detection, Good/Better/Best tier selector with line-item costs, download PDF, post to diary
- **Authentication:** `useAuth()` hook manages user state via React Query
- **Measurement Tracking:** UI shows `X/10 measurements used` in sidebar

### Material Presets
- **4 presets:** Colorbond Steel, Concrete Tile, Terracotta Tile, Asphalt Shingle
- Each preset defines: unit name, coverage per unit (sq ft), overlap factor, ridge/hip cap types
- Preset selector available on measurement detail page and public roof report page
- PDF report reflects selected material type and adjusted quantities
- Per-face waste calculation considers: hip/ridge ratio, valley count, segment count, pitch, face area

### Database Schema
- **users table:** id, email (unique), password (SHA256), isAdmin (0/1), measurementsUsed, measurementsLimit, teamId (nullable FK), teamRole (owner/member), createdAt, updatedAt
- **teams table:** id, name, ownerId, measurementsUsed, measurementsLimit, createdAt
- **team_invitations table:** id, teamId, email, token (unique), status (pending/accepted), createdAt
- **measurements table:** id, userId (nullable), address, jobId (optional), totalSqFt, pitchData, diagramUrl, roofGeometry (JSONB with valleyCount), roofingBreakdown (JSONB with materialPreset, coverageUnits, perFaceWaste), wasteFactor, imageryDate (text, nullable — YYYY-MM-DD from Google Solar API), shareToken (unique, auto-generated on creation), pricingTier, costEstimates (JSONB array), createdAt
- **material_prices table:** id, tier (good/better/best), material (shingles/underlayment/etc.), pricePerUnit, updatedAt

## Google Solar API Integration
- **File:** `server/solar.ts`
- **API Key:** Set via `GOOGLE_API_KEY` environment variable (no user input required)
- **Behavior:**
  1. Geocodes address to coordinates
  2. Calls Google Solar API for real roof data
  3. Falls back to simulated data if API unavailable
  4. Returns totalSqFt and pitchData (roof pitch per side)

## Measurement Limits & Billing
- Each subscription tier allows a fixed number of measurement pulls (default 10 for individuals, 50 for teams)
- For team members, limits apply at the team (company) level, not per-user
- Backend tracks `measurementsUsed` and `measurementsLimit` on both users and teams tables
- When limit reached:
  - Frontend shows "Measurement Limit Reached" alert
  - Form becomes disabled
  - POST to `/api/measurements` returns 403 with limit message
- Admin can upgrade users by updating `measurementsLimit` in database

## Team / Company Accounts
- Users can create a team (company account) and become its owner
- Owners can invite team members by email via token-based invitations
- Team members accept invitations using a token in Settings > Team tab
- All team members' measurements appear in a shared company feed via GET `/api/teams/measurements`
- Measurement limits apply at the team level (shared quota across all members)
- Each team member can see their own measurements plus the shared team feed
- API routes: POST `/api/teams`, GET `/api/teams/mine`, GET `/api/teams/members`, POST `/api/teams/invite`, GET `/api/teams/invitations`, POST `/api/teams/accept-invite`, GET `/api/teams/measurements`

## Default Test Credentials
- **Email:** demo@roofm8.com
- **Password:** demo123
- **Measurements used:** 0/10

## ServiceM8 Addon Setup
To register RoofM8 as a ServiceM8 addon:
1. Go to developer.servicem8.com and create a new Store Item
2. Upload the manifest from your production URL: `https://<your-app>.replit.app/manifest.json`
3. Set the **callbackURL** in manifest to `https://<your-app>.replit.app/api/sm8/event`
4. Add the App ID as `SERVICEM8_APP_ID` and App Secret as `SERVICEM8_APP_SECRET` in Replit secrets
5. When users click "Measure Roof" on a Job Card, ServiceM8 POSTs to `/api/sm8/event` and the embed page opens in a modal
- **Scopes requested:** `read_jobs read_job_notes create_job_notes read_attachments create_attachments`
- **Embed page:** `/embed?jobId=JOB-XXX&address=...` — shows existing measurement or triggers a new one

## Deployment
- **Production URL:** https://roof-m-8--lgregorybuildin.replit.app
- **Environment Variables:**
  - `GOOGLE_API_KEY` - Google Maps/Solar API key for server-side use (provided by RoofM8)
  - `GOOGLE_PLACES_BROWSER_KEY` - Browser-restricted Google API key for Places Autocomplete (should be restricted to Places API + HTTP referrers in Google Cloud Console)
  - `SESSION_SECRET` - Session encryption (managed by Replit)
  - `DATABASE_URL` - PostgreSQL connection (managed by Replit)

## Roofing Materials Breakdown
- **Calculator:** `server/roofingCalc.ts` - Pure functions that compute materials from roof geometry
  - Shingle squares with configurable waste factor (10% standard, 15% hip/complex)
  - Ridge & hip cap linear feet
  - Drip edge linear feet (eave perimeter)
  - Starter shingle bundles (105 lin ft per bundle)
  - Auto-estimated pipe boots based on roof area
  - Step flashing linear feet
- **UI Component:** `client/src/components/materials-breakdown.tsx` - Collapsible card with materials table, waste factor toggle, editable pipe boots
- **PDF Generation:** `client/src/lib/pdf-generator.ts` - Client-side PDF using jspdf with full materials list, address, job ID
- **ServiceM8 Diary:** POST `/api/measurements/:id/post-diary` - Posts PDF report to ServiceM8 job diary when Job ID present

## Key Files
- `server/routes.ts` - All API endpoints with auth & measurement limit checks
- `server/storage.ts` - Database access layer with measurement tracking
- `server/solar.ts` - Google Solar API client with geocoding & roof geometry extraction
- `server/roofingCalc.ts` - Roofing materials calculator
- `shared/schema.ts` - Drizzle ORM schema (users + measurements + roofing types)
- `client/src/hooks/use-auth.ts` - Authentication state management
- `client/src/hooks/use-measurements.ts` - Measurement queries & mutations (includes pipe boot update)
- `client/src/pages/login.tsx` - Login page
- `client/src/components/measurement-form.tsx` - Roof measurement form
- `client/src/components/materials-breakdown.tsx` - Materials breakdown card
- `client/src/lib/pdf-generator.ts` - PDF report generator

## Known Platform Notes
- The "Start application" workflow runs without `waitForPort` — Replit's port detection mechanism does not reliably detect port 5000 in this environment, but the app runs correctly and responds on port 5000. Do NOT add `waitForPort: 5000` to the workflow configuration.
- `server/db.ts` has a PostgreSQL pool error handler to prevent uncaught connection errors from crashing the process.

## Dependency Notes (last updated March 2026)
- minimatch: 9.0.9 (security fix applied)
- rollup: 4.59.0 (security fix applied)
- tsx: 4.20.5
- TypeScript type fix in `client/src/hooks/use-auth.ts`: uses `import type { User }` from `@shared/schema`

## UI Features
- **Dark mode:** Global ThemeInit component at app root, toggle button in sidebar, persisted to localStorage
- **Stats bar:** Dashboard shows Total Measured, Area Covered, and Remaining counts
- **Measurement progress:** Sidebar shows progress bar with color states (normal/warning/limit reached)
- **Privacy policy:** Public page at /privacy, no login required
- **Responsive:** Stats bar collapses to single column on mobile, sidebar collapses with hamburger menu
- **Accessibility:** Semantic buttons for interactive elements, aria-labels on icon buttons, label-input linkage on forms

## Public Roof Measurement (Pay-Per-Pull)
- **Landing page:** `/roof` — mobile-first public page, no login needed
- **Flow:** Enter email + address → pay $50 via Stripe checkout → get instant results at `/roof/success`
- **Stripe integration:** Replit connector-based, webhook handler for payment sync, `stripe-replit-sync` for data management
- **Database:** `roof_purchases` table tracks email, address, stripe session, payment status, and access token
- **Access:** Each purchase gets a unique token; results page polls until measurement is ready
- **Auto-email:** After purchase completes, PDF report summary is emailed to purchaser via Resend (requires `RESEND_API_KEY` env var; optional `RESEND_FROM_EMAIL` for custom from address)
- **Files:** `server/stripeClient.ts`, `server/webhookHandlers.ts`, `server/email.ts`, `scripts/seed-products.ts`, `client/src/pages/roof-public.tsx`, `client/src/pages/roof-success.tsx`

## Shareable Report Links
- **URL pattern:** `/report/:shareToken` — public read-only report page, no login required
- **Share token:** Auto-generated 32-char hex token on measurement creation, stored in `measurements.share_token`
- **Share button:** Available on measurement detail page (contractor dashboard) and roof-success page (public purchase)
- **API:** `GET /api/public/report/:token` — returns full measurement data by share token
- **Files:** `client/src/pages/shared-report.tsx`, `server/routes.ts`

## Official Website (Landing Page)
- **Route:** `/` for unauthenticated visitors; logged-in users see the dashboard instead
- **Sections:** Hero, Features (6 cards), Demo Video, Screenshots (4 images), Pricing (single $50 / pro $99/mo), Testimonials, CTA, Footer
- **Assets:** AI-generated demo video (`attached_assets/generated_videos/skywalk_demo.mp4`) and 4 screenshot images in `attached_assets/generated_images/`
- **Navigation:** Links to `/roof` (Get a Report), `/login` (Sign In), `/privacy`
- **File:** `client/src/pages/website.tsx`

## Address Autocomplete
- **Component:** `client/src/components/address-autocomplete.tsx` — reusable Google Places Autocomplete wrapper
- **How it works:** Fetches browser-restricted Google API key from `GET /api/public/google-places-key`, dynamically loads Google Maps JS SDK, initializes Places Autocomplete restricted to street addresses
- **API Key:** Uses `GOOGLE_PLACES_BROWSER_KEY` env var (separate from `GOOGLE_API_KEY` used server-side for Solar/Geocoding). The browser key should be restricted to Places API and HTTP referrers in Google Cloud Console.
- **Coordinates callback:** `onCoordinates` optional prop returns `{lat, lng}` from Places geometry when an autocomplete result is selected, or `null` when the user manually edits the text
- **Integrated in:** `/roof` page (roof-public.tsx) and dashboard measurement form (measurement-form.tsx)
- **Graceful degradation:** If API key is missing or Google Maps fails to load, the input works as a plain text field
- **Mobile:** CSS styles for `.pac-container` ensure proper z-index, touch targets (min-height 44px), and responsive width on mobile

## Map Preview on /roof
- **Component:** `client/src/components/map-preview.tsx` — shows a Google Static Maps image centered on property coordinates
- **Geocode endpoint:** `GET /api/public/geocode?address=...` — server-side geocoding proxy reusing `solarClient.geocodeAddress()`, returns `{lat, lng}`
- **Flow:** When user selects an address from autocomplete, coordinates come from Places geometry. When user types/pastes without selecting, a debounced fallback geocodes via `/api/public/geocode` on blur.
- **Preview clears** when user manually edits the address field (coordinates reset to null)
- **Requires:** `GOOGLE_PLACES_BROWSER_KEY` for Static Maps image URL, `GOOGLE_API_KEY` for server-side geocoding fallback

## Future Enhancements
- Integrate with real ServiceM8 marketplace for subscription verification
- Add admin dashboard for user management and tier configuration
- Email notifications when measurement limit is reached
- Integration with ServiceM8 job system for automatic address lookup
