# ALIBU Business Hub — deployment checklist

## Repository
- [x] ALIBU web workspace added to alibuservices/alibu
- [x] Neon-backed API and PostgreSQL schema added
- [x] Vercel configuration and environment-variable template added
- [ ] Review commit history and approve deployment from the ALIBU organisation

## Neon
- [ ] Confirm production database branch and region
- [ ] Apply db/schema.sql to the production branch
- [ ] Use the pooled connection string for runtime
- [ ] Store credentials only in Vercel environment variables

## Vercel
- [ ] Link alibuservices/alibu to the ALIBU-owned Vercel team
- [ ] Set DATABASE_URL, SESSION_SECRET, and ALIBU_BOOTSTRAP_SECRET
- [ ] Deploy and verify /api/health
- [ ] Create the first Director account and rotate/remove the bootstrap secret

## Domain and release
- [ ] Confirm approved ALIBU domain/subdomain
- [ ] Add domain to the Vercel project
- [ ] Update DNS only after Vercel supplies exact required records
- [ ] Verify HTTPS and production login

## Security and operations
- [ ] Test all staff roles and finance/HR restrictions
- [ ] Test export, restore, and database backups
- [ ] Add private document storage before uploading confidential files
- [ ] Complete security and privacy review before production business use

Deployment is not complete until the Vercel project is created in the correct ALIBU-owned team, environment variables are configured, schema is applied to production, and a production URL is verified.