# Veda Dharma

A local-first Vedic knowledge and services platform. This branch brings the tested Veda Dharma application into `rabinkravikar/veda` for review. It is not deployed.

## What is present

The React application includes the home page, Scripture Library, Mantra and Shloka Kosha, Puja Paddhati, free location-aware Nepali Patro/Panchanga calculations, local Vedic Jyotisha charts, Vedic numerology calculator, approved-practitioner directories, puja request form, consultation availability notice, articles, Tantra and Agama, Yoga and Dhyana, Vedic knowledge, authentication, membership, and user/practitioner/admin dashboards. Shared navigation supports English, Nepali, Hindi, and Sanskrit labels. All AI and Veda Mitra features have been removed.

Master Admin can manually create and edit linked pandit, acharya, astrologer, and numerologist profiles, including qualifications, education, traditional learning, experience, sampradaya, languages, biography, specialization, service fees/categories, online and in-person modes, booking availability, photographs (as references only), and country/state-or-province/city/local-area/address details. The public pandit directory supports hierarchical location search and filters for availability, mode, ritual categories, language, specialization, practitioner type, and text. Booking requests must match an active listed service and its recorded fee, and stay in a requested/unpaid state until real payment and confirmation exist. Master Admin can configure all nine consultation categories, fees, duration, availability, and verified eligible astrologers/numerologists. Since no payment provider is configured, consultation intake is closed; assignment, scheduling, reports, and private notes require a successful verified payment and eligible verified practitioner. Admin approval is not independent credential verification; identity/credential evidence collection and external verification are not implemented.

The user dashboard reads the account's membership and expiry from the membership endpoint, shows saved references and owner-scoped reading history, supports marking personal notifications as read, and saves profile settings through the protected API. In-app notifications are persisted and private to each recipient; consultation assignment notices go to the assigned specialist and customer, status changes go to the customer, and account role/status changes go to the affected account. Customers and practitioners can review and mark their notices as read in their dashboards. Birth dates and times are validated; partial birth-detail updates preserve fields not changed. Admin booking/consultation queues, category-eligible verified-practitioner assignment, allowed status transitions, and payment safeguards are implemented. For eligible paid consultation records, assigned practitioners can exchange text chat, save a customer-facing text report, and keep private internal notes. Private notes are hidden from customers and ordinary admins; only the assigned practitioner and Master Admin can access them. Voice/video, customer document upload, practitioner attachments, secure file delivery, and external email/push/SMS delivery remain disabled without real providers.

Practitioner service fees accept runtime-supported ISO 4217 currency codes rather than only a few regional currencies. Weekly booking windows are checked in the practitioner's listed IANA time zone; when no weekly window is provided, requests remain subject to practitioner/admin confirmation.

## Editorial CMS

The article CMS is available to administrator roles only. It supports private draft creation, localized English/Nepali/Hindi/Sanskrit title, subtitle, summary and body fields, content hierarchy labels, cover-image references, tags, reading-time, SEO metadata, structured knowledge details, and backend-enforced access rules. Structured details include history, philosophical foundations, sources, deity/practice topic labels, upasana, sampradaya, guru–shishya context, Sanskrit terms, instructions, benefits/limitations/precautions, references, and media references. Yoga entries can hold course, guided-session, or lesson records with lesson references. Publication is a separate admin review action and requires a linked author account; editing a published article returns it to draft for another review. Public article lists and detail pages include only published, attributed, reviewed articles, and the detail endpoint enforces Free (`public`), Paid (`premium`), Sangha, and exact individual-entitlement access. The Tantra library distinguishes scholarly context from initiation-restricted entries and withholds their general article body and practice instructions. Video/audio playback and media uploads remain unavailable until storage/player providers are configured. Signed-in Yoga course progress is stored per account and revalidated against the currently published course and its lesson IDs; signed-out progress is stored in the local browser. Automated checkout remains disabled. With MongoDB unset, articles and course progress persist in the local SQLite state snapshot.

Master Admin now manages a real, localized content tree—Main Section → Subsection → Category → Subcategory → Topic—with sibling reordering and article-to-topic assignment. Taxonomy CRUD is restricted to the Master Admin on the server; parent-level relationships are validated, translations are stored for English, Nepali, Hindi, and Sanskrit, and a node cannot be deleted while it has descendants or linked articles. Existing article labels and all pre-existing records remain intact. Article and supported sacred-content access policies use backend-enforced OR conditions (for example, active Sangha membership OR an individual entitlement). A Master Admin may manually record an individual entitlement for one existing user and one exact published, reviewed article, scripture, shloka, mantra, or puja procedure only after supplying an external payment reference and a verification note. The server rejects self-grants, ordinary-admin grants, drafts/unreviewed or non-purchase items, duplicate active grants, and client-supplied audit/status fields. The grant and each revocation are retained with actor, timestamp, reference/note, and revocation reason; revocation does not erase history. This is a human attestation only: the app does not process or independently verify external payment, settlement, refunds, or chargebacks, and the workflow does not enable checkout, automated receipts, or a verified purchase ledger. Do not treat the external reference or admin note as proof generated by this platform.

Article publication also checks rights declarations for any cover image, embedded image/video/audio reference, and course-lesson media reference; the CMS records an editor’s assertion and does not independently determine copyright or license status. Search for initiation-restricted entries only indexes metadata and context exposed in public article responses, and its excerpts are limited to that public context.

The Master Admin dashboard also manages Mantras, Shlokas, and Puja Paddhatis. Each record starts as a private draft; publication is a separate review action with required-content checks, and editing published material sends it back to draft. The public Mantra, Shloka, and Puja endpoints serve only explicitly published entries, and the server enforces Free, Paid (`premium`), Sangha membership, and exact manual individual-entitlement access. No sample mantra, Shloka, or ritual is loaded at runtime: empty collections show an honest empty state rather than unreviewed sacred text. The Mantra page includes a browser-persisted 108-bead Japa counter and initiation notices. Audio is limited to administrator-provided HTTPS links, and PDF generation/storage and media uploads remain unavailable until providers are configured. With MongoDB unset, CMS records persist in local SQLite.

Publication rights gates cover Mantra auxiliary text/audio, Puja step mantras and linked PDFs, and Shloka Sanskrit, transliteration, padaccheda, word fields, translations/commentaries, and audio. Rights declarations remain human-entered and still require appropriate editorial/legal review.

The free public Patro/Panchanga module calculates daily, monthly, and yearly calendar data for a selected location, including tithi, vara, nakshatra, yoga, karana, sunrise/sunset, Rahu Kaal, and conventional muhurta windows. It shows Gregorian dates and Bikram Sambat dates within the converter's supported range; computed tithi/solar markers are explicitly separate from editorial festival announcements. Local Jyotisha charts and Vimshottari periods are also available with disclosed calculation assumptions. Neither system is independently certified against an official regional Panchanga or ephemeris, and observance rules can differ by tradition. Consultation scheduling remains unavailable until its privacy, booking, and payment prerequisites are configured.

## Stack and local persistence

- Frontend: React 19, Vite 6, Tailwind CSS 4, Redux Toolkit, React Router.
- Backend: Node.js (22.13 or later), Express, Mongoose/MongoDB when configured, JWT authentication, Zod validation, Socket.IO.
- With no `MONGODB_URI`, the backend persists its local application state in `backend/data/veda-dharma.sqlite` using Node's built-in `node:sqlite`. The directory and database are private and Git-ignored. Set `VEDA_LOCAL_DB_PATH` to choose another local file. MongoDB is optional; when configured and available, the MongoDB path is used. If a configured MongoDB connection fails, startup now fails closed instead of silently switching to a separate writable SQLite store.
- From `backend`, run `npm run backup:local` to create a non-overwriting SQLite snapshot in `~/.veda-dharma/backups`; pass a destination path as an argument to choose another location. The command verifies the SQLite integrity and application-state snapshot and sets restrictive file permissions. Store backups securely and maintain an independent backup policy; this is a local utility, not an off-site backup service.
- In local SQLite mode, write requests add bounded activity events to the existing admin analytics stream. Events contain only method, coarse route group, actor role, outcome, and timestamp—no account IDs, IP addresses, request bodies, query strings, or content. Events older than 90 days are pruned at startup and on the next recorded mutation, with an additional 1,000-event cap. This local activity log is not an external monitoring or MongoDB audit service.
- Automated paid checkout is disabled. The app does not create mock transactions or payments. Master Admins can record a manual, auditable individual-content entitlement only as an attestation of an externally checked reference; the app does not process or independently verify that payment, settlement, refund, or chargeback. Paid membership entitlements still require the existing payment-verified membership path or explicitly labeled membership-admin grant. Puja requests can be recorded as requests but are not payment-confirmed or appointment-confirmed until a real provider is configured. Paid consultation intake is closed until payment setup is complete; admin fee and availability settings are configuration only and cannot create payments.
- Local SQLite schema migrations preserve every existing record unchanged; they do not infer that data is disposable from a known ID, email, or slug. Older local databases may therefore still contain legacy/demo accounts or content, which requires deliberate human review before any separate cleanup.

## Run locally

From the repository root, install the already locked dependencies:

```bash
cd backend && npm ci
cd ../frontend && npm ci
```

In one terminal, start the API:

```bash
cd backend
cp .env.example .env
npm run dev
```

In another terminal, start Vite:

```bash
cd frontend
npm run dev
```

The frontend is served at `http://localhost:5173`; the API health endpoint is `http://localhost:5050/api/v1/health`. The backend requires a unique `JWT_SECRET` of at least 32 characters in every runtime except automated tests; it intentionally refuses to start with a built-in fallback. Review the CORS and database configuration before starting it.

## Local development accounts

No human accounts or practitioner profiles are preloaded. Public registration creates only an ordinary user account. To create the first local Master Admin, place a real name, email, and strong one-time password in `backend/.env` as `BOOTSTRAP_ADMIN_NAME`, `BOOTSTRAP_ADMIN_EMAIL`, and `BOOTSTRAP_ADMIN_PASSWORD`, run `npm run admin:bootstrap` from `backend`, then remove those three values from `.env`. The bootstrap command refuses to run if a Master Admin already exists. Master Admin can assign other roles through the governance dashboard.

## Integrations not activated

Provider research and the exact account, pricing, licensing, and operational constraints are recorded in [the verified provider research note](docs/verified-provider-research.md). No external account, paid service, or API credential was activated.

- Local chart calculation uses Astronomy Engine plus a clearly labelled linear Lahiri approximation; it is not independently ephemeris-certified. Swiss Ephemeris was not integrated because its AGPL/commercial licensing choice remains unresolved. Advanced methods including Ashtakavarga, Shadbala, complex yoga/dosha analysis, and predictions are not configured.
- Payment needs an eligible merchant account and gateway-specific credentials, webhooks, and settlement configuration. No gateway has been selected or onboarded.
- Local geocoding/timezone support needs a selected dataset/refresh policy; public Nominatim is rate-limited and must not be treated as an unrestricted production API.
- Live voice/video and external email, push, and SMS need provider/server setup, credentials, network configuration, and privacy/consent controls. The local in-app notification center does not send messages through those external providers.
- Login, registration, and password-change attempts have a per-IP throttle (10 attempts per 15-minute window); forwarded IP headers are not trusted by default (`TRUST_PROXY_HOPS=0`). Signed-in users can change their password only after submitting the current password. Password changes, explicit logout, and Master Admin role/status changes increment a persisted per-account auth version, immediately rejecting all older API tokens and Socket.IO sessions. Logout revokes all sessions for that account, including sessions on other devices. Email-based password recovery remains disabled until a verified delivery/reset-token provider exists. Access tokens are still browser-accessible for app API calls, so review the storage/session design and remaining web threat controls before any deployment.
- Media uploads need configured storage credentials; uploads are not advertised as available without them.
- Practitioner approval is currently a Master Admin status action only. Identity/credential document collection, secure evidence storage, and independent credential verification are not implemented, so approval must not be represented as an external credential check.

## Vedic Numerology

- Free local calculations are available through `POST /api/v1/calendar/numerology/calculate`: Gregorian-date Mulank and Bhagyank, optional Latin-transliterated Namank, and an optional arithmetic number-alignment comparison.
- The chosen digit-reduction rules, letter-value table, and Graha-Anka mapping are returned with the result and explained in the UI. These are an explicitly selected contemporary convention, not a claim of one universal or scripturally canonical Vedic system. Results are symbolic reflection prompts, not verified predictions or professional advice.
- Advanced analysis is served by authenticated `POST /api/v1/calendar/numerology/advanced` only when the existing access service confirms an active, payment-verified membership with the `premium` access tag. Expired, unpaid, or unentitled accounts are denied server-side.
- No payment provider is configured, so users cannot buy this access through the site. Authenticated users can save owner-scoped reports; in local mode, reports and Master Admin configuration persist in SQLite. The Master Admin can set display/visibility switches and a fully labeled alternative A–Z mapping, but these settings never grant paid access. Hidden basic or advanced features are also blocked by the API, not merely hidden in the interface.

Do not deploy this project until the security review, seed-data review, provider onboarding, licensing choices, and end-to-end tests are complete.

## Verification

- Backend syntax checks: `find src test -name '*.js' -print0 | xargs -0 -n1 node --check` (run from `backend`).
- Backend native test suite: `npm test` (covers the article and sacred-content CMS lifecycles, reviewed publication and restricted allowlists, Free/Paid/Sangha access filtering, temporary-SQLite exact individual-entitlement ownership and content-type checks, Master-Admin-only issuance, self-grant rejection, required human evidence, grant/revocation audit retention, OR-policy behavior, per-asset rights gates, restricted-search privacy, SQLite persistence, non-destructive data migration, contact privacy, fail-closed authentication, authenticated current-password checks, successful password changes, old-token invalidation, all-session logout revocation, temporary-SQLite restart persistence, account ownership/admin boundaries, login throttling and proxy trust configuration, Socket.IO token expiry and role/account/version checks, bounded and age-pruned local activity logs, verified non-overwriting backups, chat, admin queues, consultation payment/eligibility/privacy gates, practitioner profile creation/edit permissions, hierarchical filters, service duration/overlap and local-time availability validation, Numerology formulas, feature visibility and entitlement enforcement, Panchanga calculations and APIs, Jyotisha calculations and feature entitlements, profile validation, and JWT-secret safeguards).
- Full local system regression: `npm run test:system` (run from the repository root; chains backend, frontend, importer, and production-build checks with HTTP account/content/report/security journeys and a Chromium responsive smoke test. It checks public routes at 360px and 390px, protected-route redirects, and honest unconfigured payment, storage, and voice/video states. The browser check needs `/usr/bin/chromium`; its backend uses a fresh temporary SQLite database and does not contact external providers).
- Scripture importer tests: `python3 tools/scripture-import/bhagavad-gita-sanskrit/test_package.py` (run from the repository root).
- Frontend production build: `npm run build` (passed with Vite; run from `frontend`).
- Frontend unit tests: `npm test` (run from `frontend`).

The tests use isolated in-memory fixtures or a temporary SQLite database path. They do not require deployment and should not be pointed at the default local business-data database.
