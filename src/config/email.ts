import { Resend } from "resend";
import { env } from "@/config/env";

/**
 * Email service abstraction.
 *
 * Why wrap Resend instead of using it directly?
 *   - Easy to swap providers later (just change this file)
 *   - Centralized "from" address and logging
 *   - Graceful degradation when API key missing (logs to console in dev)
 */

const resend = env.RESEND_API_KEY ? new Resend(env.RESEND_API_KEY) : null;

if (!resend) {
  console.warn(
    "⚠️  RESEND_API_KEY not set. Emails will be logged to console instead of sent.",
  );
}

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
  // Dev mode without API key — log and pretend success
  if (!resend) {
    console.log("─".repeat(60));
    console.log(`📧 [DEV EMAIL] To: ${to}`);
    console.log(`📧 Subject: ${subject}`);
    console.log(`📧 HTML preview:\n${html.substring(0, 400)}...`);
    console.log("─".repeat(60));
    return { ok: true, id: "dev-mode-no-send" };
  }

  try {
    const result = await resend.emails.send({
      from: env.EMAIL_FROM,
      to: [to],
      subject,
      html,
      text,
    });

    if (result.error) {
      console.error("Email send failed:", result.error);
      return { ok: false, error: result.error.message };
    }

    return { ok: true, id: result.data?.id };
  } catch (err) {
    console.error("Email send threw:", err);
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Unknown error",
    };
  }
};