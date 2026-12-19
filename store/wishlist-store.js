import { create } from "zustand";
import { persist } from "zustand/middleware";

/**
 * @typedef {{ productId: string; slug: string; name: string; thumbnail?: string | null; price: number }} WishlistLine
 */

export const useWishlistStore = create(
  persist(
    (set, get) => ({
      /** @type {WishlistLine[]} */
      items: [],
      /** @type {boolean} */
      hydrated: false,
      setHydrated: () => set({ hydrated: true }),
      setItems: (items) => set({ items }),
      /**
       * Replace the local list with the server list (signed-in customers).
       * @param {WishlistLine[]} serverItems
       */
      syncFromServer: (serverItems) => {
        const serverIds = new Set(serverItems.map((i) => i.productId));
        const localOnly = get().items.filter((i) => !serverIds.has(i.productId));
        if (localOnly.length) {
          // Guest hearts made before sign-in: push them to the server.
          Promise.allSettled(
            localOnly.map((line) =>
              fetch("/api/customer/wishlist", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ productId: line.productId }),
              }).catch(() => null)
            )
          ).catch(() => {});
        }
        set({ items: [...serverItems, ...localOnly], hydrated: true });
      },
      /**
       * @param {WishlistLine} line
       */
      toggle: (line) => {
        const exists = get().items.some((i) => i.productId === line.productId);
        set((state) => ({
          items: exists
            ? state.items.filter((i) => i.productId !== line.productId)
            : [...state.items, line],
        }));
        // Fire-and-forget server sync for signed-in customers (optimistic UI).
        try {
          if (exists) {
            fetch(`/api/customer/wishlist?productId=${encodeURIComponent(line.productId)}`, {
              method: "DELETE",
            }).catch(() => {});
          } else {
            fetch("/api/customer/wishlist", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ productId: line.productId }),
            }).catch(() => {});
          }
        } catch {
          /* offline: local state still updates */
        }
      },
      /** @param {string} productId */
      remove: (productId) => {
        set((state) => ({ items: state.items.filter((i) => i.productId !== productId) }));
        fetch(`/api/customer/wishlist?productId=${encodeURIComponent(productId)}`, {
          method: "DELETE",
        }).catch(() => {});
      },
      /** @param {string} productId */
      has: (productId) => get().items.some((i) => i.productId === productId),
    }),
    { name: "shoplib-wishlist-v1" }
  )
);
