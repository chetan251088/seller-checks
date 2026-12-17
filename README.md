# Seller checks

Free calculators for small EU and Nordic online stores. The app is a Next.js server on Node.js 22. Postgres stores events, waitlist rows, and admin sessions. On Vercel, point it at Neon with `DATABASE_URL` or `POSTGRES_URL`.

## Tools

| Path | What it does |
| --- | --- |
| `/eu-landed-cost` | Landed cost after the €3 duty, the €2 handling fee, and VAT, compared with stock kept inside the EU |
| `/nordic-marketplace-profit` | Fees and listing readiness for Tradera, CDON, Fyndiq, Amazon.se, and Etsy, in English and Swedish |
| `/nordic-returns-desk` | EU withdrawal check and returns cost for a small Nordic store, in English and Swedish |
| `/` | Links the three tools |
| `/admin` | Live counts for the owner. Set `ADMIN_STATS_TOKEN` to open it. With that variable unset, `/admin` and `/api/admin/*` stay closed |

## Local development

Requires Node.js 22 or newer.

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

With `DATABASE_URL` and `POSTGRES_URL` unset, `next dev` and `next build` store data in PGlite under `.pglite/` (gitignored). `next build` still finishes, and `npm run migrate` prints `migrate: nothing to do`.

To use a real Postgres database locally, copy the example env file and fill in your own values:

```bash
cp .env.example .env.local
npm run migrate
npm run dev
```

`.env.local` is gitignored. Commit `.env.example` only. Real connection strings and tokens stay in `.env.local` or in the Vercel project settings.

Optional checks:

```bash
npm test
npm run build
```

## Environment

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | On Vercel | Neon Postgres connection string. The app reads `process.env.DATABASE_URL`, then `process.env.POSTGRES_URL` |
| `POSTGRES_URL` | Alias | Same role as `DATABASE_URL`. The Vercel Neon integration sets one or both |
| `DATABASE_URL_UNPOOLED` or `POSTGRES_URL_NON_POOLING` | No | Direct Neon host. `npm run migrate` uses it when set, so schema changes keep a single session |
| `ADMIN_STATS_TOKEN` | For `/admin` | Secret the dashboard login checks |
| `SIGNUP_WEBHOOK_URL` | No | JSON POST for each new waitlist sign-up and each tier click |
| `SIGNUP_WEBHOOK_SECRET` | No | Sent as `Authorization: Bearer` and `X-Signup-Webhook-Secret` |

Hosts ending in `neon.tech`, and any URL with `sslmode=require`, connect with TLS. A local URL such as `postgres://localhost:5432/seller_checks` stays a plain connection. `sslmode=verify-full` checks the server certificate.

`npm run migrate` applies every file in `migrations/`, including `migrations/001_init.sql`. Tables use `IF NOT EXISTS`, and applied files are recorded in `schema_migrations`, so running it again is safe. The command loads `.env` and `.env.local` when those files exist. Variables already set in the shell or on Vercel are left unchanged.

A production server (`next start`, or Vercel) requires `DATABASE_URL` or `POSTGRES_URL`. The PGlite fallback is only for local dev and `next build`.

## Deploy on Vercel with Neon

1. Import this GitHub repository in Vercel. Framework preset: Next.js. Node.js version: 22.
2. In the Vercel project, open **Storage** → **Create** / **Connect** → **Neon**. Create or select the Neon project named `seller-checks`. An EU region such as `aws-eu-central-1` keeps the database near Nordic sellers. Accept the defaults that inject `DATABASE_URL` and/or `POSTGRES_URL`, plus the direct URL (`DATABASE_URL_UNPOOLED` or `POSTGRES_URL_NON_POOLING`).
3. In **Settings → Environment Variables**, set `ADMIN_STATS_TOKEN` to a long random string. Add `SIGNUP_WEBHOOK_URL` and `SIGNUP_WEBHOOK_SECRET` only if you want live waitlist and tier alerts.
4. Deploy. The build runs `next build` and then `npm run migrate`, which applies `migrations/001_init.sql` when a database URL is present.
5. To migrate from your own machine against that Neon database, export the direct URL and run:

```bash
DATABASE_URL="postgresql://USER:PASSWORD@ep-example.eu-central-1.aws.neon.tech/neondb?sslmode=require" npm run migrate
```

Use the direct host (no `-pooler` in the hostname) when you have it. The script prints `migrate: up to date` once the schema is already applied.

## Research

Business research that led to these three tools lives in `docs/`:

| File | Contents |
| --- | --- |
| `docs/plan.md` | First side-project shortlist and idea longlist |
| `docs/plan-v2-billionaire-perspective.md` | 10-year, large-outcome pass on the same shortlist |
| `docs/plan-v3-broad-sectors.md` | Cross-sector search across Sweden and the Nordics |
| `docs/plan-v4-broad-sectors-deep.md` | Deeper pass on ageing, succession, defence, and the grid |
| `docs/parallel-validation-top3.md` | Demand test for the three seller tools this app ships |

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Next.js dev server |
| `npm run build` | Production build, then migrations when a database URL is set |
| `npm start` | Serve the production build |
| `npm run migrate` | Apply `migrations/*.sql` idempotently |
| `npm test` | Calculator and helper tests |
