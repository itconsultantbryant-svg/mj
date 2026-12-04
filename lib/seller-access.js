/**
 * Central seller access rules.
 *
 * A seller account can sign in as soon as the OTP is verified, but the shop
 * cannot publish products until business details are submitted and an admin
 * approves the shop.
 *
 * @param {{ verificationStatus?: string | null; isShopActive?: boolean | null; onboardingSubmittedAt?: Date | string | null } | null | undefined} seller
 */
export function getSellerAccess(seller) {
  const status = seller?.verificationStatus || "pending";
  const approved = status === "approved";
  const onboardingSubmitted = Boolean(seller?.onboardingSubmittedAt);
  return {
    status,
    approved,
    onboardingSubmitted,
    canSell: approved && Boolean(seller?.isShopActive),
    needsOnboarding: !onboardingSubmitted && !approved,
    rejected: status === "rejected",
  };
}

/** Throws a response-friendly error code when a seller cannot publish. */
export function sellerPublishBlockReason(access) {
  if (access.approved) return null;
  if (access.rejected) return "Your shop application was declined. Update your business details and resubmit for review.";
  if (!access.onboardingSubmitted) return "Complete your business details and submit them for admin approval before adding products.";
  return "Your shop is awaiting admin approval. You can add products once your shop is approved.";
}
