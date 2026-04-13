# Skywalk - ServiceM8 Roof Measurement Addon

## Overview
Skywalk is a web-based addon for ServiceM8 that automates roof measurements using the Google Solar API. It integrates with ServiceM8 as a Partner Platform addon, offering email/password authentication, per-tier measurement limits, and features an embeddable job view. Its core purpose is to provide quick, accurate roofing breakdowns and cost estimates, streamlining the quoting process for ServiceM8 users. The project aims to become a key tool for roofing contractors, enhancing efficiency and accuracy in their operations.

## User Preferences
I prefer clear and concise communication.
I value modular and maintainable code.
I prefer an iterative development approach with regular feedback.
Please ask for confirmation before implementing significant architectural changes or adding new external dependencies.
Ensure all database migrations are handled carefully.

## System Architecture

### UI/UX Decisions
The application features a modern, responsive design with a dark mode option, persisted via local storage. Key UI components include a searchable and sortable measurement list, a configurable settings page, and a dedicated embed view for ServiceM8. Accessibility is prioritized with semantic HTML, `aria-labels`, and responsive styling for various devices.

### Technical Implementations
The backend is built with Express.js and TypeScript, utilizing PostgreSQL with Drizzle ORM for data persistence. Authentication is managed via email/password login with SHA256 hashing and session cookies. The frontend is a React, TypeScript, and Vite application, leveraging React Query for state management.

### Feature Specifications
- **Authentication & Authorization:** Email/password login, SHA256 hashing, 7-day session cookies. Admin roles for user and pricing management.
- **Measurement Management:** Creation, retrieval, and update of roof measurements. Includes automatic computation of roofing breakdowns and cost estimates.
- **Material Presets:** Four predefined material presets (Colorbond Steel, Concrete Tile, Terracotta Tile, Asphalt Shingle) with configurable unit, coverage, and overlap factors.
- **ServiceM8 Integration:** Manifest-driven addon with event callbacks, embeddable job view, and ability to post PDF reports to ServiceM8 job diaries.
- **Measurement Limits:** Per-tier limits on measurements (`measurementsUsed`, `measurementsLimit`) enforced at both user and team levels.
- **Team Accounts:** Functionality for users to create and manage teams, including inviting members and sharing measurement quotas and data.
- **Custom PDF Branding:** Admin users can upload logos and set brand colors for customized PDF reports.
- **Public Measurement:** A pay-per-pull feature for public users to obtain roof measurements via Stripe integration.
- **Shareable Reports:** Auto-generated unique tokens for public, read-only access to measurement reports.
- **Address Autocomplete:** Integration with Google Places Autocomplete for accurate address input.

### System Design Choices
- **Modular Backend:** Clear separation of routes, database access, and external API integrations (`server/routes.ts`, `server/storage.ts`, `server/solar.ts`, `server/roofingCalc.ts`).
- **Client-Side PDF Generation:** Utilizes `jspdf` for generating detailed PDF reports directly in the browser.
- **Robust Error Handling:** Database connection pool error handler to prevent process crashes.
- **Environment Variable Configuration:** Key API keys and secrets are managed via environment variables for security and flexibility.

## External Dependencies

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
2. Upload the manifestation from your production URL: `https://<your-app>.replit.app/manifest.json`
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
- **Bulk pricing:** 3 package options — Single ($50), 3-Pack ($120, save $30), 5-Pack ($200, save $50)
- **Credit system:** Multi-pack purchases create report credits tied to the buyer's email
  - `report_credits` table tracks email, totalCredits, usedCredits, packageType, stripeSessionId
  - First report in a pack is generated immediately; remaining credits stored for future use
  - Returning users get credits auto-detected on email blur; can redeem credits without payment
  - Credit redemption is failure-safe: if measurement generation fails, the credit is restored
  - API: `GET /api/public/credits?email=...` checks balance, `POST /api/public/redeem-credit` uses a credit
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

## Email Follow-up & Resend
- **Resend report email:** POST `/api/public/resend-report-email` — resends the report email to the original purchaser using the purchase access token
- **Email shared report:** POST `/api/public/email-shared-report` — sends the report to any email address using the share token
- **Rate limiting:** In-memory per-token and per-IP rate limiting (3/hour per token, 5/hour per IP)
- **Email template:** Includes material preset type badge, satellite imagery thumbnail, and responsive layout with MSO compatibility
- **UI:** "Resend Report Email" button on `/roof/success`, "Email This Report" card with email input on `/report/:shareToken`

## Future Enhancements
- Integrate with real ServiceM8 marketplace for subscription verification
- Add admin dashboard for user management and tier configuration
- Email notifications when measurement limit is reached
- Integration with ServiceM8 job system for automatic address lookup

- **Google Solar API:** Used for automatic roof measurements, geocoding addresses, and retrieving detailed roof geometry data.
- **PostgreSQL:** Primary database for storing all application data, managed via Drizzle ORM.
- **Stripe:** Payment gateway for the public pay-per-pull roof measurement feature.
- **Resend:** Email service for sending PDF report summaries to public purchasers.
- **ServiceM8 API:** Core integration platform for addon functionality, job data access, and diary entries.
- **Google Places API:** Used for address autocomplete functionality on both public and dashboard measurement forms.
- **Vite:** Frontend build tool.
- **React Query:** For data fetching and state management in the frontend.
- **jspdf:** Client-side PDF generation library.
