#!/usr/bin/env node
/**
 * Non-destructive Market Junction rebrand for an existing database.
 *
 * Updates the site name/logo settings and the three homepage hero banner slots
 * to the new campaign artwork. Safe to run against production once:
 *
 *   DATABASE_URL="postgresql://..." npm run brand:apply
 */
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

const BANNERS = [
  {
    sortOrder: 0,
    title: "Find your next favorite",
    image: "/banners/market-junction-hero-1.webp",
    link: "/products",
  },
  {
    sortOrder: 1,
    title: "Buy and sell across Liberia",
    image: "/banners/market-junction-hero-2.webp",
    link: "/stores",
  },
  {
    sortOrder: 2,
    title: "Open your online shop",
    image: "/banners/market-junction-hero-3.webp",
    link: "/seller/register",
  },
];

async function main() {
  const settings = [
    { key: "site_name", value: "Market Junction", group: "general" },
    { key: "site_logo", value: "/brand/market-junction-logo.png", group: "general" },
    {
      key: "meta_title",
      value: "Market Junction — Buy & sell across Liberia",
      group: "seo",
    },
  ];

  for (const setting of settings) {
    await prisma.setting.upsert({
      where: { key: setting.key },
      update: { value: setting.value },
      create: setting,
    });
  }

  for (const banner of BANNERS) {
    const existing = await prisma.banner.findFirst({
      where: { position: "homepage", sortOrder: banner.sortOrder },
    });

    if (existing) {
      await prisma.banner.update({
        where: { id: existing.id },
        data: { ...banner, position: "homepage", isActive: true },
      });
    } else {
      await prisma.banner.create({
        data: { ...banner, position: "homepage", isActive: true },
      });
    }
  }

  console.log("Market Junction branding applied: settings + homepage banners.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
