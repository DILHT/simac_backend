import crypto from "node:crypto";
import { frontendUrl, inviteUserTemplate } from "./email-templates";
import { sendEmail } from "@/config/email";

/** How long an emailed set-password link stays valid. */
export const INVITE_TOKEN_EXPIRY_DAYS = 7;

/**
 * A new set-password token. Only the hash is stored; the raw half goes in the
 * email and is never persisted, so a database leak cannot be replayed as a
 * password reset.
 */
export function createInviteToken() {
  const rawToken = crypto.randomBytes(32).toString("hex");
  return {
    rawToken,
    tokenHash: crypto.createHash("sha256").update(rawToken).digest("hex"),
    expiresAt: new Date(
      Date.now() + INVITE_TOKEN_EXPIRY_DAYS * 24 * 60 * 60 * 1000,
    ),
  };
}

/**
 * Emails the set-password link.
 *
 * Deliberately fire-and-forget: a mail outage must not fail the request and
 * leave the account half-created. The account exists either way and the link
 * can be reissued, so the failure is logged rather than thrown.
 */
export function sendInviteEmail(params: {
  email: string;
  firstName: string;
  role: string;
  inviterName: string;
  rawToken: string;
}) {
  const template = inviteUserTemplate(
    frontendUrl(`/set-password?token=${params.rawToken}`),
    params.firstName,
    params.role,
    params.inviterName,
  );

  return sendEmail({
    to: params.email,
    subject: template.subject,
    html: template.html,
    text: template.text,
  }).catch((err) => console.error("Failed to send invite email:", err));
}
