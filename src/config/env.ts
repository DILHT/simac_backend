import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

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

  FRONTEND_URL: z.url(),
  COOKIE_DOMAIN: z.string().default("localhost"),

  /**
   * Number of reverse proxies in front of the app (Render/Railway/nginx = 1).
   *
   * Express needs this to read the real client IP out of X-Forwarded-For. Left
   * at 0, every request appears to come from the proxy, which silently merges
   * all callers into one rate-limit bucket and records the proxy's IP in the
   * audit log. Only set it as high as the number of proxies you actually
   * control — each extra hop is one more that can spoof a client IP.
   */
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(10).default(0),

  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().default("SIMAC <onboarding@resend.dev>"),
  EMAIL_FROM_NAME: z.string().default("SIMAC"),
  GMAIL_USER: z.string().email(),
  GMAIL_APP_PASSWORD: z.string().min(1),

  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  GOOGLE_CALLBACK_URL: z.string().optional(),

  CLOUDINARY_CLOUD_NAME: z.string().min(1, "CLOUDINARY_CLOUD_NAME is required"),
  CLOUDINARY_API_KEY: z.string().min(1, "CLOUDINARY_API_KEY is required"),
  CLOUDINARY_API_SECRET: z.string().min(1, "CLOUDINARY_API_SECRET is required"),

  PAYCHANGU_SECRET_KEY: z.string().optional(),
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
