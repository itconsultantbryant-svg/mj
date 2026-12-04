import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { SITE_NAME } from "@/lib/brand";
import { getBuiltInLegalPage } from "@/lib/legal-pages";
import { LegalPageView } from "@/components/storefront/legal-page-view";

export const revalidate = 300;

export async function generateMetadata({ params }) {
  const builtIn = getBuiltInLegalPage(params.slug);
  const page = await prisma.page
    .findFirst({
      where: { slug: params.slug, isPublished: true },
      select: { title: true, metaTitle: true, metaDesc: true },
    })
    .catch(() => null);

  if (page) {
    return {
      title: page.metaTitle || page.title,
      description: page.metaDesc || `${page.title} · ${SITE_NAME}`,
    };
  }
  if (builtIn) {
    return { title: builtIn.metaTitle, description: builtIn.metaDesc };
  }
  return { title: "Not found" };
}

export default async function CmsPage({ params }) {
  const builtIn = getBuiltInLegalPage(params.slug);
  const page = await prisma.page
    .findFirst({ where: { slug: params.slug, isPublished: true } })
    .catch(() => null);

  const title = page?.title || builtIn?.title;
  const content = page?.content || builtIn?.content;
  if (!title || !content) notFound();

  const updatedAt = page?.updatedAt
    ? new Date(page.updatedAt).toLocaleDateString()
    : builtIn?.updatedAt;

  return <LegalPageView title={title} updatedAt={updatedAt} content={content} />;
}
