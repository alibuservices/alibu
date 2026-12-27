# ALIBU Business Hub

ALIBU Architectural Services' internal web workspace for projects, client relationships, tasks and site follow-up, finance, procurement, staff, documents, and operational reports.

- Brand: ALIBU ARCHITECTURAL SERVICES
- Currency: UGX
- Frontend: responsive static HTML/CSS/JavaScript
- API: Vercel Node.js serverless function
- Database: Neon PostgreSQL

## Features
- Shared records stored in PostgreSQL (not browser-local storage)
- Director bootstrap and staff sign-in
- Signed HTTP-only session cookie
- Role-restricted finance and HR data
- Staff account administration and password resets
- Login attempt throttling and audit log
- UGX currency formatting and JSON export

## Deploy to Vercel
1. Connect the GitHub repository alibuservices/alibu to the ALIBU-owned Vercel team.
2. Create a Vercel project with the repository root as the root directory. No build command or output directory is required.
3. Set DATABASE_URL (Neon pooled connection string), SESSION_SECRET (random secret of at least 32 characters), and ALIBU_BOOTSTRAP_SECRET (separate one-time secret). Set them only in Vercel environment settings.
4. Deploy the main branch.
5. Open https://YOUR-VERCEL-DOMAIN/api/health; expect JSON with ok: true.
6. Create the first Director account using the one-time bootstrap secret. Remove or rotate that bootstrap secret in Vercel after account creation.
7. Test sign-in, sign-out, record creation/editing, role restrictions, and account recovery before inviting staff.

Do not commit .env files, database URLs, passwords, or API tokens.

## Database setup
SQL schema is in db/schema.sql. Apply it to the Neon production branch before first use, using a direct (non-pooled) connection for schema migrations. Use the pooled Neon connection string as Vercel DATABASE_URL for runtime requests.

## Current scope and production caveats
- The Documents module is a document register with URL metadata; it is not yet a private file-upload/storage system.
- Password resets are performed by an authorised Director/Administrator; no self-service reset email workflow is included.
- Multi-factor authentication is not implemented in this baseline.
- Backups, restore testing, legal/privacy review, and independent security testing are required before storing sensitive HR, client, or financial records.
- Audit logs are written for user and record changes; a dedicated audit-log viewer is not yet part of the interface.
- This is a business-operations baseline, not accounting, payroll, tax, or statutory compliance software.

## Local development
Install dependencies with npm install, configure environment variables, and use Vercel CLI to run the project locally with vercel dev.