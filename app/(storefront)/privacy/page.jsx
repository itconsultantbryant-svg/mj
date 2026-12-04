import { getBuiltInLegalPage } from "@/lib/legal-pages";
import { LegalPageView } from "@/components/storefront/legal-page-view";

const page = getBuiltInLegalPage("privacy");

export const metadata = {
  title: page.metaTitle,
  description: page.metaDesc,
  alternates: { canonical: "/pages/privacy" },
};

export default function PrivacyPage() {
  return <LegalPageView title={page.title} updatedAt={page.updatedAt} content={page.content} />;
}
