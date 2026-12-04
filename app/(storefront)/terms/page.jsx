import { getBuiltInLegalPage } from "@/lib/legal-pages";
import { LegalPageView } from "@/components/storefront/legal-page-view";

const page = getBuiltInLegalPage("terms");

export const metadata = {
  title: page.metaTitle,
  description: page.metaDesc,
  alternates: { canonical: "/pages/terms" },
};

export default function TermsPage() {
  return <LegalPageView title={page.title} updatedAt={page.updatedAt} content={page.content} />;
}
