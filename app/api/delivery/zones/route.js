import { jsonSuccess } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/**
 * Public delivery-zone summary derived from approved delivery companies.
 * Fees are returned from backend records so the storefront and assistant quote
 * the same numbers.
 */
export async function GET(request) {
  const url = new URL(request.url);
  const county = url.searchParams.get("county")?.trim() || "";
  const city = url.searchParams.get("city")?.trim() || "";

  const companies = await prisma.deliveryCompany.findMany({
    where: { isActive: true, verificationStatus: "approved" },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      city: true,
      county: true,
      standardFee: true,
      expressFee: true,
      phone: true,
    },
  });

  const counties = Array.from(
    new Set(companies.map((company) => company.county).filter(Boolean))
  ).sort();

  const serving = companies.filter((company) => {
    if (county && company.county && company.county.toLowerCase() !== county.toLowerCase()) {
      return false;
    }
    if (city && company.city && company.city.toLowerCase() !== city.toLowerCase()) {
      return false;
    }
    return true;
  });

  return jsonSuccess({
    counties,
    companies,
    selected: {
      county,
      city,
      available: serving.length > 0,
      providerCount: serving.length,
      minStandardFee: serving.length ? Math.min(...serving.map((c) => c.standardFee)) : null,
      minExpressFee: serving.length ? Math.min(...serving.map((c) => c.expressFee)) : null,
      note: serving.length
        ? `${serving.length} approved provider${serving.length === 1 ? "" : "s"} serve this area.`
        : "No approved provider is registered for this area yet. Delivery fee can be collected on arrival.",
    },
  });
}
