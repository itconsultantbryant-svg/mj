#!/usr/bin/env node
/**
 * Blocks local dev/start unless the primary developer has acknowledged access.
 * Vercel/CI builds are allowed so production lockdown pages can still deploy.
 */
const PRIMARY = "Developer";

if (process.env.VERCEL === "1" || process.env.CI === "true") {
  process.exit(0);
}

if (process.env.PRIMARY_DEVELOPER_ACK === "1") {
  process.exit(0);
}

console.error(`
══════════════════════════════════════════════════════════════════
  UNAUTHORIZED — PRIMARY DEVELOPER APPROVAL REQUIRED
══════════════════════════════════════════════════════════════════

  Primary Developer: ${PRIMARY}

  You must contact the primary developer (${PRIMARY}) before
  installing, editing, or running this application.

  This repository is not available for independent local setup
  without explicit approval from the primary developer.

══════════════════════════════════════════════════════════════════
`);

process.exit(1);
