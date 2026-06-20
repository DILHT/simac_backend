import nodemailer from "nodemailer";
import { env } from "@/config/env";

/**
 * Single shared transporter (don't recreate per email).
 * Gmail SMTP over TLS, authenticated with an App Password (NOT the account
 * password — that's why 2-Step Verification has to be on the Google account).
 */
const transporter = nodemailer.createTransport({
  host: "smtp.gmail.com",
  port: 465,
  secure: true,
  auth: {
    user: env.GMAIL_USER,
    pass: env.GMAIL_APP_PASSWORD,
  },
});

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
