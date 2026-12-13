# Skywalk independently hosted rebuild

Deploy this directory as its own Vercel project using the existing Contractor Connect subdomain. No production database, customer data, checkout, account system or legacy integration is required or wired. Existing RoofM8 records, purchase links and billing are unchanged. Field inputs are processed in the browser and are not retained by this app.

- `npm test` covers manual slope/shape calculations, coverage rounding, and the satellite endpoint failing closed.
- `node --check public/app.mjs` checks the UI module syntax.
- Vercel serves `public/` and `api/measure.ts` separately. Root-app files elsewhere in RoofM8 must not be deployed to this project.

The satellite endpoint is off by default. Enabling it requires an authorized Google Geocoding/Solar key, a private high-entropy access code of at least 32 characters, a quota/budget cap, and an explicit enable switch. Use a private pilot with known St. Louis roof measurements and verify wrong-building and coverage failures before public rollout. Google provides area and pitch; the app only uses explicitly entered edge quantities and effective product coverage. Do not use planning quantities as a purchase order.

No runtime URL, account, payment, or external service was migrated from the old Replit project.
