/** @type {number} Hold visitors in loading state before 404 (11 minutes). */
export const SITE_HOLD_MS = 11 * 60 * 1000;

export const LOCKDOWN_COOKIES = {
  bypass: "mh_dev_bypass",
  expired: "mh_site_expired",
};

/** Primary developer contact shown to unauthorized clone/install attempts. */
export const PRIMARY_DEVELOPER = {
  name: "Developer",
  role: "Primary Developer",
  message:
    "This project is maintained exclusively by the primary developer. Contact Developer before installing, editing, or running this codebase.",
};

/**
 * When true, public traffic sees prolonged loading then 404.
 * Set SITE_DOWN=false (and remove lockdown cookies) to restore the live site.
 */
export function isSiteDown() {
  if (process.env.SITE_DOWN === "false") return false;
  if (process.env.SITE_DOWN === "true") return true;
  return process.env.NODE_ENV === "production";
}

export function getUnlockKey() {
  return process.env.PRIMARY_DEVELOPER_UNLOCK_KEY || "";
}
