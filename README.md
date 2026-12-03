# Market Junction

Market Junction is a multivendor e-commerce marketplace built for Liberia. Shoppers can browse products and shops, compare prices, checkout, track orders, and get help from an AI shopping assistant. Sellers can open a shop, manage listings, and fulfil orders.

- **Frontend + API:** Next.js 14 on Vercel
- **Database:** Neon PostgreSQL with Prisma
- **Auth:** NextAuth
- **Payments:** Stripe, PayPal, mobile money, cash on delivery, bank transfer, wallet
- **Assistant:** text chat, voice notes, live voice, image/visual search, documents, checkout, tracking, and support

## Local setup

```bash
cp .env.example .env.local
# Add Neon DATABASE_URL and DIRECT_URL
npm install
npx prisma generate
npx prisma db push
npm run db:seed
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Useful commands

```bash
npm run lint
npm run build
npm run db:push
npm run db:seed
npm run brand:apply
```

## Deploy

See [DEPLOYMENT.md](./DEPLOYMENT.md) for Neon CLI, Vercel CLI, environment variables, migrations, and post-deploy verification.

## Demo accounts

| Role | Email | Password |
|------|-------|----------|
| Admin | `admin@markayhall.com` | `Admin@MarkayHall` |
| Seller | `seller@markayhall.com` | `Seller@2026` |
| Customer | `customer@markayhall.com` | `Customer@2026` |
# mj
