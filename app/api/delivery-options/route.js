import { prisma } from "@/lib/prisma";
import { jsonSuccess } from "@/lib/api-response";

export const dynamic = "force-dynamic";

function matchesLocation(entry, { county, city }) {
  if (!county) return true;
  if (String(entry.county || "").toLowerCase() !== county.toLowerCase()) return false;
  if (!city) return true;
  const entryCity = String(entry.city || "").toLowerCase();
  return !entryCity || entryCity === city.toLowerCase();
}

/**
 * Delivery choices for the current cart and delivery location.
 *
 * Returns third-party delivery companies (with location-aware fees when they
 * cover the shopper's county) and the seller-owned delivery services attached
 * to the stores in the cart.
 */
export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const county = searchParams.get("county")?.trim() || "";
  const city = searchParams.get("city")?.trim() || "";
  const sellerIds = (searchParams.get("sellerIds") || "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean)
    .slice(0, 50);

  const [companies, storeDeliveries] = await Promise.all([
    prisma.deliveryCompany.findMany({
      where: { isActive: true, verificationStatus: "approved" },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        slug: true,
        logo: true,
        description: true,
        city: true,
        county: true,
        standardFee: true,
        expressFee: true,
        coverage: {
          where: { isActive: true },
          select: { county: true, city: true, area: true, fee: true, expressFee: true, etaDays: true },
        },
      },
    }),
    sellerIds.length
      ? prisma.storeDelivery.findMany({
          where: { sellerId: { in: sellerIds }, isActive: true },
          orderBy: [{ county: "asc" }, { city: "asc" }, { name: "asc" }],
        })
      : Promise.resolve([]),
  ]);

  const normalizedCompanies = companies.map((company) => {
    const coverageMatch = company.coverage.find((entry) => matchesLocation(entry, { county, city }));
    return {
      id: company.id,
      kind: "company",
      name: company.name,
      slug: company.slug,
      logo: company.logo,
      description: company.description,
      city: company.city,
      county: company.county,
      standardFee: coverageMatch?.fee ?? company.standardFee,
      expressFee: coverageMatch?.expressFee ?? company.expressFee,
      etaDays: coverageMatch?.etaDays ?? null,
      coversLocation: county ? Boolean(coverageMatch) : true,
    };
  });

  const normalizedStoreDeliveries = storeDeliveries
    .filter((entry) => matchesLocation(entry, { county, city }))
    .map((entry) => ({
      id: entry.id,
      kind: "store",
      sellerId: entry.sellerId,
      name: entry.name,
      phone: entry.phone,
      county: entry.county,
      city: entry.city,
      area: entry.area,
      standardFee: entry.fee,
      expressFee: entry.expressFee ?? entry.fee,
      etaDays: entry.etaDays,
      coversLocation: true,
    }));

  return jsonSuccess({
    location: { county, city },
    companies: normalizedCompanies,
    storeDeliveries: normalizedStoreDeliveries,
  });
}
