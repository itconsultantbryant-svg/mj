import { BrandLogo } from "@/components/brand/brand-logo";

/**
 * Centered logo block for sign-in / register screens.
 */
export function AuthBrandPanel() {
  return (
    <div className="mb-8 flex flex-col items-center text-center">
      <BrandLogo href="/" size="xl" priority className="justify-center" imageClassName="mx-auto object-center" />
      <p className="mt-3 text-sm font-medium text-muted-foreground">Buy &amp; sell across Liberia</p>
    </div>
  );
}
