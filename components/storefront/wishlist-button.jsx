"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useWishlistStore } from "@/store/wishlist-store";

/**
 * @param {{ productId: string; initiallySaved?: boolean; isLoggedIn?: boolean }} props
 */
export function WishlistButton({ productId, initiallySaved = false, isLoggedIn }) {
  const router = useRouter();
  const { data: session, status } = useSession();
  const loggedIn = isLoggedIn ?? (status === "authenticated" && session?.user?.role === "customer");
  const toggleWishlist = useWishlistStore((s) => s.toggle);
  const inStore = useWishlistStore((s) => s.has(productId));
  const [serverSaved, setServerSaved] = useState(initiallySaved);
  const saved = serverSaved || inStore;

  async function toggle() {
    if (!loggedIn) {
      router.push(`/login?callbackUrl=${encodeURIComponent(window.location.pathname)}`);
      return;
    }
    const next = !saved;
    setServerSaved(next);
    toggleWishlist({
      productId,
      slug: "",
      name: "",
      thumbnail: "/placeholder-product.svg",
      price: 0,
    });
    toast.success(next ? "Added to wishlist" : "Removed from wishlist");
  }

  return (
    <Button type="button" variant={saved ? "secondary" : "outline"} onClick={toggle}>
      {saved ? "♥ In wishlist" : "♡ Add to wishlist"}
    </Button>
  );
}
