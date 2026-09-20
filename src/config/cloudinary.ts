import { v2 as cloudinary } from "cloudinary";
import { env } from "@/config/env";

/**
 * Cloudinary SDK config — runs once at import.
 *
 * Graceful: if keys are missing, we warn (not crash) so the rest of the app
 * runs and non-upload features work. The upload middleware checks isConfigured
 * and returns a clean error instead of a cryptic SDK failure.
 */

export const isCloudinaryConfigured = Boolean(
  env.CLOUDINARY_CLOUD_NAME &&
    env.CLOUDINARY_API_KEY &&
    env.CLOUDINARY_API_SECRET,
);

if (!isCloudinaryConfigured) {
  console.warn(
    "⚠️  Cloudinary not configured. Image uploads will return 503 until keys are set.",
  );
} else {
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true, // always https URLs
  });
}

export { cloudinary };

/** Organized folder structure inside Cloudinary. */
export const CLOUDINARY_FOLDERS = {
  BLOG_COVERS: "simac/blogs",
  NEWS_COVERS: "simac/news",
  EVENT_COVERS: "simac/events",
  GALLERY: "simac/gallery",
  AVATARS: "simac/avatars",
} as const;

export type CloudinaryFolder =
  (typeof CLOUDINARY_FOLDERS)[keyof typeof CLOUDINARY_FOLDERS];