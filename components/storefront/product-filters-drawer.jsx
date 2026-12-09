"use client";

import { useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Filter, X } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { ProductFiltersSidebar } from "@/components/storefront/product-filters-sidebar";

/**
 * Client-side drawer that hides the category/brand/price/rating filters
 * behind a single "Filters" button. Tapping the button opens a slide-out
 * panel so the product grid gets maximum space on all screen sizes.
 *
 * @param {{
 *   basePath: string;
 *   categories: { slug: string; name: string }[];
 *   brands: { slug: string; name: string }[];
 *   q: Record<string, string | undefined>;
 *   activeCount: number;
 * }} props
 */
export function ProductFiltersDrawer({ basePath, categories, brands, q, activeCount = 0 }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
      {/* Grid area placeholder is owned by the parent; this only renders the trigger. */}
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>
          <Button variant="outline" className="w-full sm:w-auto items-center justify-center gap-2 rounded-full border-market-line bg-white font-bold text-market-ink hover:border-market-blue hover:text-market-blue">
            <Filter className="h-4 w-4" aria-hidden />
            <span className="hidden sm:inline">Filters</span>
            <span className="inline sm:hidden">☰</span>
            {activeCount > 0 ? (
              <Badge variant="outline" className="h-6 w-6 flex items-center justify-center p-0 text-[10px] border-transparent bg-market-amber font-extrabold text-market-ink">
                {activeCount}
              </Badge>
            ) : null}
          </Button>
        </SheetTrigger>
        <SheetContent side="left" className="w-full max-w-[380px] lg:max-w-md p-0 border-l border-border/60 shadow-2xl">
          <SheetHeader className="px-6">
            <SheetTitle className="text-base">Filters</SheetTitle>
            <p className="text-xs text-muted-foreground">
              Refine by category, brand, price, or rating.
            </p>
          </SheetHeader>
          <div className="flex-1 overflow-y-auto p-6 space-y-8">
            <ProductFiltersSidebar basePath={basePath} categories={categories} brands={brands} q={q} mode="all" />
          </div>
          <div className="border-t p-6 flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setOpen(false)} className="flex-1">
              <X className="h-4 w-4 mr-2" aria-hidden /> Close
            </Button>
            <Button
              size="sm"
              className="flex-1 rounded-full bg-market-blue font-bold text-white hover:bg-market-deep"
              asChild
            >
              <Link href={basePath}>Clear all</Link>
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
