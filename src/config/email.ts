import nodemailer from "nodemailer";
import { env, isProd } from "@/config/env";

/**
 * Single shared transporter (don't recreate per email).
 *
 * Provider-agnostic SMTP. For Resend the username is the literal string
 * "resend" and the password is the API key — putting the sender address in
 * SMTP_USER is the usual mistake and authentication simply fails.
 *
 * Port 465 is implicit TLS (secure: true); 587 is STARTTLS (secure: false).
 * `secure` is derived from the port so the two can never disagree.
 */

export const isEmailConfigured = Boolean(env.SMTP_PASSWORD && env.EMAIL_FROM);

if (!isEmailConfigured) {
  const missing = [
    !env.SMTP_PASSWORD && "SMTP_PASSWORD",
    !env.EMAIL_FROM && "EMAIL_FROM",
  ]
    .filter(Boolean)
    .join(" and ");

  console.warn(
    isProd
      ? `⚠️  ${missing} not set. Emails (OTP codes, password resets, invites) WILL NOT be delivered.`
      : `⚠️  ${missing} not set. Emails will be logged to the console instead of sent.`,
  );
}

export const transporter = isEmailConfigured
  ? nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASSWORD,
      },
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
  // No SMTP configured — log instead, so OTP/reset/invite flows stay testable.
  if (!transporter) {
    console.log("─".repeat(60));
    console.log(`📧 [DEV EMAIL] To: ${to}`);
    console.log(`📧 Subject: ${subject}`);
    console.log(`📧 Text:\n${text ?? html.replace(/<[^>]+>/g, " ").trim()}`);
    console.log("─".repeat(60));
    return { ok: true, id: "dev-mode-no-send" };
  }

  try {
    const info = await transporter.sendMail({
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
