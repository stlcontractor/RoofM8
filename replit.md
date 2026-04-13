# Skywalk - ServiceM8 Roof Measurement Addon

## Overview
Skywalk is a web-based addon for ServiceM8 that automates roof measurements using the Google Solar API. Its core purpose is to provide quick, accurate roofing breakdowns and cost estimates, streamlining the quoting process for ServiceM8 users. It integrates with ServiceM8 as a Partner Platform addon, offering email/password authentication, per-tier measurement limits, and features an embeddable job view. The project aims to become a key tool for roofing contractors, enhancing efficiency and accuracy in their operations.

## User Preferences
I prefer clear and concise communication.
I value modular and maintainable code.
I prefer an iterative development approach with regular feedback.
Please ask for confirmation before implementing significant architectural changes or adding new external dependencies.
Ensure all database migrations are handled carefully.

## System Architecture

### UI/UX Decisions
The application features a modern, responsive design with a dark mode option. It includes a searchable and sortable measurement list, a configurable settings page, and a dedicated embed view for ServiceM8. Accessibility is prioritized with semantic HTML, `aria-labels`, and responsive styling.

### Technical Implementations
The backend is built with Express.js and TypeScript, using PostgreSQL with Drizzle ORM. Authentication is managed via email/password login with SHA256 hashing and session cookies. The frontend is a React, TypeScript, and Vite application, leveraging React Query for state management.

### Feature Specifications
- **Authentication & Authorization:** Email/password login, SHA256 hashing, 7-day session cookies, and admin roles for user/pricing management.
- **Measurement Management:** Creation, retrieval, and update of roof measurements with automatic computation of roofing breakdowns and cost estimates.
- **Material Presets:** Four predefined material presets with configurable unit, coverage, and overlap factors.
- **CertainTeed Shingle Selector:** Full CertainTeed product line catalog (Landmark, Landmark Pro, Presidential Shake, Grand Manor, Landmark TL) with color swatches. Users pick a product line and color, then see a satellite roof overlay visualization showing the selected color on their actual roof.
- **Subscription Plans:** Tiered subscription model (Starter $79/mo 10 reports, Professional $149/mo 30 reports, Business $299/mo 75 reports, Enterprise $499/mo 200 reports). Larger plans have lower per-report costs. Managed via Stripe recurring billing with subscription lifecycle (create, cancel, period tracking). `subscriptions` table tracks plan, usage, and Stripe IDs.
- **ServiceM8 Integration:** Manifest-driven addon with event callbacks, embeddable job view, and ability to post PDF reports to ServiceM8 job diaries.
- **Measurement Limits:** Per-tier limits on measurements enforced at both user and team levels.
- **Team Accounts:** Functionality for users to create and manage teams, including inviting members and sharing measurement quotas and data.
- **Custom PDF Branding:** Admin users can upload logos and set brand colors for customized PDF reports.
- **Public Measurement:** A pay-per-pull feature for public users to obtain roof measurements via Stripe integration, including credit management for multi-pack purchases.
- **Shareable Reports:** Auto-generated unique tokens for public, read-only access to measurement reports.
- **Address Autocomplete:** Integration with Google Places Autocomplete for accurate address input, including map previews.
- **Email Functionality:** Automated email reports after public purchases and options to resend or email shared reports.
- **Landing Page:** A public website for unauthenticated visitors, detailing features, pricing, and providing navigation to key functionalities.
- **Referral Codes & Discounts:** After a successful purchase, users receive a unique referral code (e.g., "GREG-1234"). Sharing the code gives new customers $10 off ($40 instead of $50). The referrer earns a $10 credit per use. Tracked via `referral_codes` table with uses_count and credit_balance.

### System Design Choices
- **Modular Backend:** Clear separation of routes, database access, and external API integrations.
- **Client-Side PDF Generation:** Utilizes `jspdf` for generating detailed PDF reports in the browser.
- **Robust Error Handling:** Database connection pool error handler to prevent process crashes.
- **Environment Variable Configuration:** Key API keys and secrets are managed via environment variables.

## External Dependencies
- **Google Solar API:** Used for automatic roof measurements, geocoding addresses, and retrieving detailed roof geometry data.
- **PostgreSQL:** Primary database for storing all application data, managed via Drizzle ORM.
- **Stripe:** Payment gateway for the public pay-per-pull roof measurement feature.
- **Resend:** Email service for sending PDF report summaries to public purchasers.
- **ServiceM8 API:** Core integration platform for addon functionality, job data access, and diary entries.
- **Google Places API:** Used for address autocomplete functionality.
- **Vite:** Frontend build tool.
- **React Query:** For data fetching and state management in the frontend.
- **jspdf:** Client-side PDF generation library.