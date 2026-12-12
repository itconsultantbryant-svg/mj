import nodemailer from "nodemailer";
import Handlebars from "handlebars";
import fs from "fs";
import path from "path";
import { SITE_NAME } from "@/lib/brand";

function getTransporter() {
  const host = process.env.SMTP_HOST;
  if (!host) return null;
  return nodemailer.createTransport({
    host,
    port: Number(process.env.SMTP_PORT || 587),
    secure: false,
    auth:
      process.env.SMTP_USER && process.env.SMTP_PASS
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
        : undefined,
  });
}

/**
 * Send a raw HTML/text email (newsletter sends, notifications).
 * Returns { skipped: true } when SMTP is not configured.
 *
 * @param {{ to: string; subject: string; html: string; text?: string }} opts
 */
export async function sendRawEmail(opts) {
  const transporter = getTransporter();
  if (!transporter) {
    console.warn("[email] SMTP not configured; skipping send to", opts.to);
    return { skipped: true };
  }
  await transporter.sendMail({
    from: process.env.SMTP_FROM || "Market Junction <noreply@localhost>",
    to: opts.to,
    subject: opts.subject,
    html: opts.html,
    text: opts.text,
  });
  return { sent: true };
}

/**
 * @param {{ to: string, subject: string, template: string, data: Record<string, unknown> }} opts
 */
export async function sendTemplateEmail(opts) {
  const transporter = getTransporter();
  if (!transporter) {
    console.warn("[email] SMTP not configured; skipping send to", opts.to);
    return { skipped: true };
  }

  const filePath = path.join(process.cwd(), "emails", opts.template);
  const source = fs.readFileSync(filePath, "utf8");
  const html = Handlebars.compile(source)({
    siteName: SITE_NAME,
    ...opts.data,
  });

  await transporter.sendMail({
    from: process.env.SMTP_FROM || "Market Junction <noreply@localhost>",
    to: opts.to,
    subject: opts.subject,
    html,
  });

  return { sent: true };
}
