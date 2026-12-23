# Launch Plan — IronLedger

Date: 2026-12-23

## Current Launch Readiness
- **Offline-first Athlete PWA (Slices 1–5 + Phase 4 QA/SEO)**: Complete and live in repository (`main`).
- **Cloud Sync (Supabase Auth + PostgreSQL RLS)**: Deferred to the final milestone per project roadmap.

## Pre-Launch Checklist (Before Public Users)
1. **Legal & Brand Clearance**: Run trademark searches (`USPTO`, `EUIPO`, `WIPO`, `IMPI`) and confirm domain availability before spending on marketing.
2. **Production Domain & Env**: Set `NEXT_PUBLIC_APP_URL` to the real HTTPS production domain so `sitemap.xml`, `robots.txt`, and `og:image` emit absolute canonical URLs.
3. **Final Cloud Phase (Supabase)**: Approve `@supabase/supabase-js`, `@supabase/ssr`, and `postgres`, apply `drizzle/0000_initial_schema_rls.sql`, wire `drainOutboxWithTransport`, and run 2-account RLS isolation tests.
4. **Monitoring & Email Auth DNS**: Configure error monitoring (e.g., Sentry) and SPF/DKIM/DMARC before opening cloud sign-ups.
5. **Organic Distribution**:
   - Index `/calculators` (1RM table, barbell plate loader, weekly volume audit) as free entry tools.
   - Share transparently in strength/hypertrophy communities leading with the offline-first gym UX and unpaywalled progression charts (no spam, no competitor bashing).
   - Hand-onboard first 10 lifters who currently train in low-signal basements or export CSVs from Strong/Hevy.
