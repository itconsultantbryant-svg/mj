import { createSectionMetadata } from "@/lib/site-metadata";

export const metadata = createSectionMetadata("Cart", "Review the items in your Market Junction cart");

export default function CartLayout({ children }) {
  return children;
}
