import nodemailer from "nodemailer";
import { Resend } from "resend";
import { env, isProd } from "@/config/env";

/**
 * Two transports, picked by which credentials are present:
 *
 *   RESEND_API_KEY  → Resend over HTTPS. Use this in production: Render and
 *                     most PaaS hosts block outbound SMTP, which fails as
 *                     ETIMEDOUT on connect no matter what the credentials are.
 *   SMTP_PASSWORD   → plain SMTP via nodemailer. Any provider, and the local
 *                     catcher (`npm run mail:dev`).
 *   neither         → messages are logged to the console.
 *
 * Port 465 is implicit TLS, 587 STARTTLS; `secure` is derived from the port.
 */

export type MailTransport = "resend-api" | "smtp" | "none";

const hasFrom = Boolean(env.EMAIL_FROM);

export const mailTransport: MailTransport = !hasFrom
  ? "none"
  : env.RESEND_API_KEY
    ? "resend-api"
    : env.SMTP_PASSWORD
      ? "smtp"
      : "none";

export const isEmailConfigured = mailTransport !== "none";

if (!isEmailConfigured) {
  const missing = !hasFrom
    ? "EMAIL_FROM"
    : "RESEND_API_KEY or SMTP_PASSWORD";
  console.warn(
    isProd
      ? `⚠️  ${missing} not set. Emails (OTP codes, password resets, invites) WILL NOT be delivered.`
      : `⚠️  ${missing} not set. Emails will be logged to the console instead of sent.`,
  );
} else if (isProd && mailTransport === "smtp") {
  console.warn(
    "⚠️  Sending over SMTP in production. Hosts that block outbound SMTP fail " +
      "with ETIMEDOUT — set RESEND_API_KEY to send over HTTPS instead.",
  );
}

const resend = env.RESEND_API_KEY ? new Resend(env.RESEND_API_KEY) : null;

export const transporter =
  mailTransport === "smtp"
    ? nodemailer.createTransport({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT,
        secure: env.SMTP_PORT === 465,
        auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD },
      })
    : null;

export type SendEmailParams = {
  to: string;
  subject: string;
  html: string;
  text?: string; // plaintext fallback for clients that don't render HTML
};

export const sendEmail = async ({
  to,
  subject,
  html,
  text,
}: SendEmailParams): Promise<{ ok: boolean; id?: string; error?: string }> => {
  if (mailTransport === "none") {
    console.log("─".repeat(60));
    console.log(`📧 [DEV EMAIL] To: ${to}`);
    console.log(`📧 Subject: ${subject}`);
    console.log(`📧 Text:\n${text ?? html.replace(/<[^>]+>/g, " ").trim()}`);
    console.log("─".repeat(60));
    return { ok: true, id: "dev-mode-no-send" };
  }

  try {
    if (resend) {
      const { data, error } = await resend.emails.send({
        from: env.EMAIL_FROM!,
        to: [to],
        subject,
        html,
        text: text ?? html.replace(/<[^>]+>/g, " ").trim(),
      });
      if (error) {
        console.error("Email send failed:", error.message);
        return { ok: false, error: error.message };
      }
      return { ok: true, id: data?.id };
    }

    const info = await transporter!.sendMail({
      from: env.EMAIL_FROM,
      to,
      subject,
      html,
      text,
    });
    return { ok: true, id: info.messageId };
  } catch (err) {
    console.error("Email send threw:", err);
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Unknown error",
    };
  }
};
