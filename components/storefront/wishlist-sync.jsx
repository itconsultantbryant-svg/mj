"use client";

import { useEffect } from "react";
import { useSession } from "next-auth/react";
import { useWishlistStore } from "@/store/wishlist-store";

/**
 * Keeps the local wishlist (product-card hearts) in sync with the
 * signed-in customer's server wishlist. Guest hearts made before
 * sign-in are pushed up on first sync.
 */
export function WishlistSync() {
  const { data: session, status } = useSession();
  const syncFromServer = useWishlistStore((s) => s.syncFromServer);

  useEffect(() => {
    if (status !== "authenticated" || session?.user?.role !== "customer") return;
    let cancelled = false;
    fetch("/api/customer/wishlist", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (cancelled || !json?.success) return;
        const rows = Array.isArray(json.data) ? json.data : [];
        syncFromServer(
          rows
            .filter((row) => row?.product)
            .map((row) => ({
              productId: row.product.id,
              slug: row.product.slug,
              name: row.product.name,
              thumbnail: row.product.thumbnail || "/placeholder-product.svg",
              price: row.product.price,
            }))
        );
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [status, session?.user?.role, session?.user?.id, syncFromServer]);

  return null;
}
