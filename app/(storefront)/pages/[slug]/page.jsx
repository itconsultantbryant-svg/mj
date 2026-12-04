import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { SITE_NAME } from "@/lib/brand";
import { getBuiltInLegalPage } from "@/lib/legal-pages";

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

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <header className="border-b border-primary/10 pb-6">
        <h1 className="text-4xl font-bold tracking-tight">{title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Last updated {updatedAt}
        </p>
      </header>
      <div
        className="prose prose-neutral mt-8 max-w-none"
        dangerouslySetInnerHTML={{ __html: content }}
      />
    </div>
  );
}
