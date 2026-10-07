import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

/**
 * Optional var that treats a blank .env line as unset.
 *
 * `.optional()` alone is not enough: `FOO=` yields "", which is present, so
 * `.min(1)`/`.email()` reject it and the process exits — the opposite of
 * optional, and exactly what copying .env.example produces.
 */
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
    schema.optional(),
  );

/** Same blank-is-unset handling, but for vars that carry a default. */
const blankable = <T extends z.ZodType>(schema: T) =>
  z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
    schema,
  );

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),
  PORT: z.coerce.number().default(5000),

  MONGODB_URI: z.string().min(1, "MONGODB_URI is required"),

  JWT_ACCESS_SECRET: z.string().min(32, "JWT_ACCESS_SECRET must be 32+ chars"),
  JWT_REFRESH_SECRET: z
    .string()
    .min(32, "JWT_REFRESH_SECRET must be 32+ chars"),
  JWT_ACCESS_EXPIRES_IN: z.string().default("15m"),
  JWT_REFRESH_EXPIRES_IN: z.string().default("7d"),

  // Trailing slash stripped: Origin headers carry none, and this is
  // concatenated with paths for redirects and email links.
  FRONTEND_URL: z.url().transform((u) => u.replace(/\/+$/, "")),

  /** Extra CORS origins, comma-separated. FRONTEND_URL is always allowed. */
  CORS_ORIGINS: optional(z.string()),

  // COOKIE_DOMAIN removed: it was never read, and the frontend/backend are
  // separate origins using sameSite=none, which needs no Domain attribute.
  // Host-only cookies are correct here. Any leftover .env line is ignored.

  /**
   * Reverse proxies in front of the app (Render/Railway/nginx = 1). Needed to
   * read the real client IP; each extra hop is one more that can spoof one.
   */
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(10).default(0),

  /**
   * Serve the Swagger UI at /api/v1/docs. Enabled everywhere by default,
   * production included. Set to "false" to take the docs down without a deploy.
   * A string enum, not z.coerce.boolean() — that would read "false" as true.
   */
  API_DOCS_ENABLED: z.enum(["true", "false"]).default("true"),

  // Resend over HTTPS. Preferred in production: many hosts (Render included)
  // block outbound SMTP, which surfaces as ETIMEDOUT on connect.
  RESEND_API_KEY: optional(z.string().min(1)),

  /**
   * SMTP transport. Optional as a group — with no SMTP_PASSWORD, email.ts logs
   * messages to the console instead of sending, so the app still boots and OTP
   * or reset flows stay testable locally.
   *
   * For Resend: host smtp.resend.com, port 465, and the username is the literal
   * string "resend" — NOT an email address. The password is the API key.
   */
  SMTP_HOST: blankable(z.string().default("smtp.resend.com")),
  SMTP_PORT: blankable(z.coerce.number().int().min(1).max(65535).default(465)),
  SMTP_USER: blankable(z.string().default("resend")),
  SMTP_PASSWORD: optional(z.string().min(1)),

  // "Name <addr@host>". Wrapping quotes are stripped: dashboards often store the
  // literal quotes, and nodemailer then builds '"Name  user"@host' instead.
  EMAIL_FROM: optional(
    z
      .string()
      .transform((v) => v.trim().replace(/^(['"])(.*)\1$/s, "$2").trim())
      .refine((v) => /@/.test(v), "EMAIL_FROM must be an address, not a bare domain"),
  ),

  GOOGLE_CLIENT_ID: optional(z.string()),
  GOOGLE_CLIENT_SECRET: optional(z.string()),
  GOOGLE_CALLBACK_URL: optional(z.string()),

  // Optional: uploads return 503 when unset (cloudinary.ts degrades gracefully).
  CLOUDINARY_CLOUD_NAME: optional(z.string().min(1)),
  CLOUDINARY_API_KEY: optional(z.string().min(1)),
  CLOUDINARY_API_SECRET: optional(z.string().min(1)),

  PAYCHANGU_SECRET_KEY: optional(z.string()),
  PAYCHANGU_WEBHOOK_SECRET: z
    .string()
    .min(1, "PAYCHANGU_WEBHOOK_SECRET is required"),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("❌ Invalid environment variables:");
  console.error(parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
export const isProd = env.NODE_ENV === "production";
