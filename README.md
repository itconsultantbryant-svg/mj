# e_commerce_app

> **RESTRICTED REPOSITORY**  
> **Primary Developer: Developer**  
> Contact the primary developer (**Developer**) before installing, editing, or running this project.  
> Unauthorized local setup is blocked by `scripts/developer-guard.js`.

Markay Hall — multivendor e-commerce marketplace (Next.js 14, Prisma, NextAuth). See [DEPLOYMENT.md](./DEPLOYMENT.md) for Render + Vercel setup.

---

## Site status

When `SITE_DOWN=true` (default in production), visitors see a loading screen for **11 minutes**, then **404** on all routes.

| Audience | Access |
|----------|--------|
| Public visitors | Loading → 404 |
| Other developers | Must contact **Developer** (primary developer) |
| Primary developer | Set `PRIMARY_DEVELOPER_ACK=1` locally; use `PRIMARY_DEVELOPER_UNLOCK_KEY` + `/api/dev-unlock?key=…` on production |

To bring the live site back: set `SITE_DOWN=false` on Vercel and redeploy.

---

## Getting Started (primary developer only)

Add to your local `.env`:

```bash
PRIMARY_DEVELOPER_ACK=1
SITE_DOWN=false
```

Then run:

```bash
npm run dev
```

Other developers cloning this repo will be stopped by the guard script and must contact **Developer** first.

---

This is a [Next.js](https://nextjs.org/) project bootstrapped with [`create-next-app`](https://github.com/vercel/next.js/tree/canary/packages/create-next-app).

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js/) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/deployment) for more details.
