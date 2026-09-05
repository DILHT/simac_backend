import nodemailer from "nodemailer";
import { env, isProd } from "@/config/env";

/**
 * Single shared transporter (don't recreate per email).
 * Gmail SMTP over TLS, authenticated with an App Password (NOT the account
 * password — that's why 2-Step Verification has to be on the Google account).
 */
export const isEmailConfigured = Boolean(
  env.GMAIL_USER && env.GMAIL_APP_PASSWORD,
);

if (!isEmailConfigured) {
  console.warn(
    isProd
      ? "⚠️  GMAIL_USER / GMAIL_APP_PASSWORD are not set. Emails (OTP codes, " +
          "password resets, invites) WILL NOT be delivered."
      : "⚠️  GMAIL_USER / GMAIL_APP_PASSWORD not set. Emails will be logged to " +
          "the console instead of sent.",
  );
}

const transporter = isEmailConfigured
  ? nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: {
        user: env.GMAIL_USER,
        pass: env.GMAIL_APP_PASSWORD,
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
      from: `"${env.EMAIL_FROM_NAME ?? "SIMAC"}" <${env.GMAIL_USER}>`,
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
