# Deployment: Neon + Vercel

Market Junction is a **Next.js 14 monolith**. The frontend, API routes, and NextAuth run on **Vercel**; the database is **Neon PostgreSQL**.

| Layer | Platform | Role |
|-------|----------|------|
| Frontend + API | [Vercel](https://vercel.com) | Storefront, admin, seller/customer portals, `/api/*`, NextAuth |
| Database | [Neon](https://neon.tech) | PostgreSQL with pooled runtime connections and direct migrations |

The current production project is:

| Resource | Value |
|----------|-------|
| Neon project | `market-junction` (`round-band-02800049`) |
| Neon region | `aws-us-east-1` |
| Vercel project | Create/link with `vercel link` (see below) |

---

## Prerequisites

- Node.js 20+
- Neon CLI authenticated: `neon auth`
- Vercel CLI authenticated: `vercel login`
- GitHub repository connected to Vercel for automatic deploys

---

## Step 1 — Neon database

### Create or select a project

```bash
neon projects list
neon projects create \
  --name market-junction \
  --region-id aws-us-east-1 \
  --database neondb \
  --org-id <your-org-id>
```

The app is already linked to project `market-junction` during setup. To inspect it:

```bash
neon projects get round-band-02800049
neon branches list --project-id round-band-02800049
```

### Get connection strings

```bash
# Runtime URL (pooled, for Vercel)
neon connection-string --project-id round-band-02800049 --pooled --prisma

# Migration URL (direct, for prisma db push / migrate)
neon connection-string --project-id round-band-02800049 --prisma
```

Set both locally and on Vercel:

| Variable | Use |
|----------|-----|
| `DATABASE_URL` | Pooled Neon URL, includes `pgbouncer=true` |
| `DIRECT_URL` | Direct Neon URL, used by Prisma migrations |

### Push schema and seed

```bash
npx prisma generate
npx prisma db push
npm run db:seed
npm run brand:apply
```

`npm run brand:apply` updates site branding and the three homepage banners without deleting catalog data.

### Verify Neon

```bash
neon psql --project-id round-band-02800049 -c 'select count(*) from "Product";'
```

---

## Step 2 — Vercel project

### Link and configure

```bash
vercel link --yes --project market-junction
```

If the project does not exist yet, run `vercel link` and let the CLI create it, or import the repository at [vercel.com/new](https://vercel.com/new).

### Production environment variables

Add these in Vercel → **Project → Settings → Environment Variables**, or with the CLI:

| Variable | Value |
|----------|-------|
| `DATABASE_URL` | Neon **pooled** connection string |
| `DIRECT_URL` | Neon **direct** connection string |
| `NEXTAUTH_SECRET` | Long random string |
| `AUTH_SECRET` | Same value as `NEXTAUTH_SECRET` |
| `NEXTAUTH_URL` | `https://<your-production-domain>` |
| `NEXT_PUBLIC_APP_URL` | Same as `NEXTAUTH_URL` |
| `NEXT_PUBLIC_APP_NAME` | `Market Junction` |
| `CRON_SECRET` | Long random string |
| `CHAT_CHECKOUT_SECRET` | Long random string |
| `CHAT_MEDIA_SECRET` | Long random string |
| `REQUIRE_EMAIL_VERIFICATION` | `true` in production |
| `OPENAI_API_KEY` | Optional; assistant falls back to rules when unset |
| Stripe / PayPal / Flutterwave / SMTP / VAPID keys | Optional, based on enabled features |

`NEXTAUTH_URL` and `NEXT_PUBLIC_APP_URL` must use the final domain, including `https://` and no trailing slash.

### Deploy

```bash
vercel --prod
```

Vercel runs `scripts/prepare-prisma.js`, `prisma generate`, and `next build` via [`vercel.json`](./vercel.json).

### Post-deploy checks

```bash
curl -I https://<your-production-domain>/
curl https://<your-production-domain>/api/config/public
curl https://<your-production-domain>/api/delivery/zones
```

Sign in with the seeded production admin account and confirm products, storefront banners, checkout, and the assistant load.

---

## Step 3 — Automatic deploys

Connect the GitHub repository in Vercel → **Settings → Git**, with:

- Production branch: `main`
- Framework: Next.js
- Build command: from `vercel.json`
- Install command: `npm install`

Every push to `main` then deploys automatically. Alternatively, set `VERCEL_TOKEN`, `VERCEL_ORG_ID`, and `VERCEL_PROJECT_ID` GitHub Actions secrets for [`.github/workflows/vercel-production.yml`](./.github/workflows/vercel-production.yml).

---

## Local development

```bash
cp .env.example .env.local
# Fill DATABASE_URL and DIRECT_URL with Neon connection strings
npm install
npx prisma generate
npx prisma db push
npm run db:seed
npm run dev
```

`npm run build:render` is a legacy Render command. Use `npm run build` for Vercel.

---

## Uploads on Vercel

Vercel functions have an ephemeral filesystem. Local uploads written under `public/uploads` disappear between deployments and are not shared across function instances. For production image, voice-note, receipt, and document uploads, configure a persistent object store (for example Vercel Blob, S3, or Cloudflare R2) and set `NEXT_PUBLIC_UPLOAD_BASE_URL` to its public base URL. Until then, product images stored as URLs and bundled assets work normally; chat/private uploads need persistent storage for reliable production use.

---

## Assistant privacy & retention

- Private chat photos, voice notes, and documents are served through short-lived, visitor-scoped signed URLs and deleted after `CHAT_MEDIA_RETENTION_HOURS` (default 72).
- Chat transcripts are deleted after `CHAT_TRANSCRIPT_RETENTION_DAYS` (default 30); stale checkout intents and old assistant analytics metadata are removed by the daily `/api/cron/chat-retention` job.
- A shopper's delivery county is saved only in that browser's local storage and expires after 30 days, or when “Clear location” is used.
- Payment PINs, OTPs, and verification codes are rejected in chat, voice transcripts, and uploads. They must only be entered on the payment provider's own page.
- Set `CHAT_CHECKOUT_SECRET` and `CHAT_MEDIA_SECRET` to strong random values in production. Never commit real secrets.

Vercel Hobby supports daily cron jobs. Add a Vercel Cron entry for `/api/cron/chat-retention` if automated retention is required in production.

---

## Troubleshooting

| Issue | Fix |
|-------|-----|
| Auth cookies not sticking | `NEXTAUTH_URL` must exactly match the browser URL (scheme + host, no trailing slash). |
| Prisma connection pool errors | Use the Neon **pooled** URL for `DATABASE_URL`; use the **direct** URL for `DIRECT_URL`. |
| Prisma migration fails | Run `npx prisma db push` with `DIRECT_URL` set. |
| `P1001` / connection timeout | Confirm the Neon project is active and Vercel region can reach `aws-us-east-1`. |
| Build can't find `@prisma/client` | Ensure `prisma generate` runs; `postinstall` and `vercel.json` both handle this. |
| Cron unauthorized | `CRON_SECRET` must be present on Vercel and sent as `Authorization: Bearer`. |
| Uploads disappear | Configure persistent object storage; see the uploads section above. |
| Assistant has no AI reply | Set `OPENAI_API_KEY`; without it, rules-based assistant responses are used. |

---

## Demo logins (after seed)

| Role | Email | Password |
|------|-------|----------|
| Admin | `admin@markayhall.com` | `Admin@MarkayHall` |
| Seller | `seller@markayhall.com` | `Seller@2026` |
| Customer | `customer@markayhall.com` | `Customer@2026` |
