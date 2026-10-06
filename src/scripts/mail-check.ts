import { env } from "@/config/env";
import { transporter, isEmailConfigured } from "@/config/email";

/**
 * `npm run mail:check` — validate the mail configuration before trusting it.
 *
 * A failed send in the app surfaces as a generic "couldn't send", and the
 * provider's own errors are rarely specific: an unverified domain and a wrong
 * API key both come back as a bare 4xx. This checks each part separately and
 * says which one is wrong.
 *
 * Pass --to=someone@example.com to actually send a test message.
 */

const argv = process.argv.slice(2);
const toArg = argv.find((a) => a.startsWith("--to="));
const SEND_TO = toArg?.split("=")[1];

/** Pull the address out of "Name <addr@host>" or a bare "addr@host". */
const parseAddress = (from: string): string | null => {
  const angled = /<([^>]+)>/.exec(from);
  const addr = (angled ? angled[1] : from).trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(addr) ? addr : null;
};

async function main(): Promise<void> {
  console.log("Mail configuration\n");
  console.log(`  host     : ${env.SMTP_HOST}`);
  console.log(`  port     : ${env.SMTP_PORT} (${env.SMTP_PORT === 465 ? "implicit TLS" : "STARTTLS"})`);
  console.log(`  user     : ${env.SMTP_USER}`);
  console.log(`  password : ${env.SMTP_PASSWORD ? "set" : "<unset>"}`);
  console.log(`  from     : ${env.EMAIL_FROM ?? "<unset>"}`);

  if (!isEmailConfigured) {
    console.log("\nstatus   : NOT CONFIGURED");
    console.log(
      "Emails are logged to the console rather than sent. That is fine for local\n" +
        "development. Set SMTP_PASSWORD and EMAIL_FROM to send for real.",
    );
    process.exit(0);
  }

  const address = parseAddress(env.EMAIL_FROM!);
  if (!address) {
    console.log("\nstatus   : FAILED (EMAIL_FROM)");
    console.log(
      'EMAIL_FROM must be an address, optionally with a display name —\n' +
        '  SIMAC <no-reply@your-domain.com>\n' +
        "A bare domain is the usual mistake and the provider rejects it with an\n" +
        "unhelpful 422.",
    );
    process.exit(1);
  }

  const domain = address.split("@")[1];
  console.log(`  address  : ${address}`);
  console.log(`  domain   : ${domain}`);

  if (env.SMTP_HOST.includes("resend") && env.SMTP_USER !== "resend") {
    console.log(
      `\n⚠️  SMTP_USER is "${env.SMTP_USER}". Resend expects the literal string\n` +
        '   "resend" as the username, not an email address.',
    );
  }

  if (domain === "resend.dev") {
    console.log(
      "\n⚠️  Sending from resend.dev only delivers to your own Resend account\n" +
        "   address. Fine for a smoke test, not for testing a real signup flow.",
    );
  }

  // Authenticate without sending; this is what separates "bad key" from
  // "unverified domain", since the latter only fails at send time.
  console.log("\nVerifying SMTP connection...");
  try {
    await transporter!.verify();
    console.log("  ✔ connected and authenticated");
  } catch (err) {
    console.log("  ✘ FAILED");
    console.log(`    ${err instanceof Error ? err.message : String(err)}`);
    console.log(
      "\nCheck SMTP_PASSWORD (for Resend this is the API key) and that the host\n" +
        "and port are reachable from here — some networks block 465.",
    );
    process.exit(1);
  }

  if (!SEND_TO) {
    console.log(
      "\nstatus   : OK (connection verified)\n" +
        "Domain verification is only proven by an actual send. Re-run with\n" +
        "  npm run mail:check -- --to=you@example.com",
    );
    process.exit(0);
  }

  console.log(`\nSending a test message to ${SEND_TO}...`);
  try {
    const info = await transporter!.sendMail({
      from: env.EMAIL_FROM,
      to: SEND_TO,
      subject: "SIMAC mail check",
      text: `If you are reading this, ${domain} is verified and sending works.`,
      html: `<p>If you are reading this, <strong>${domain}</strong> is verified and sending works.</p>`,
    });
    console.log(`  ✔ accepted — id ${info.messageId}`);
    console.log("\nstatus   : OK");
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.log("  ✘ REJECTED");
    console.log(`    ${message}`);
    console.log(
      `\nThe connection works, so this is almost certainly the sender domain.\n` +
        `Check "${domain}" with your provider. On Resend, look at the per-record\n` +
        `statuses rather than the overall one: a domain reads "partially_failed"\n` +
        `when only the inbound "Receiving" MX fails, and that does not affect\n` +
        `sending. DKIM and both SPF records are the ones that matter.`,
    );
    process.exit(1);
  }
}

main();
