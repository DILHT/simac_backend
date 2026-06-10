import type { Request } from "express";
import multer from "multer";
import streamifier from "streamifier";
import {
  cloudinary,
  isCloudinaryConfigured,
  type CloudinaryFolder,
} from "@/config/cloudinary";
import { ApiError } from "@/server/utils/ApiError";

/**
 * Image upload pipeline:
 *   1. multer parses multipart/form-data into memory (req.file.buffer)
 *   2. uploadBufferToCloudinary streams the buffer to Cloudinary
 *   3. controller saves the returned { url, publicId } to MongoDB
 *
 * We use memoryStorage (not diskStorage) so files never touch the server's
 * filesystem — they go straight from request → memory → Cloudinary stream.
 * Ideal for stateless hosts (Render/Railway) with ephemeral disks.
 */

// 5 MB cap; only image mime types
const ALLOWED_MIME = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_FILE_SIZE = 5 * 1024 * 1024;

export const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter: (_req: Request, file, cb) => {
    if (ALLOWED_MIME.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(
        new ApiError(
          400,
          `Unsupported file type. Allowed: ${ALLOWED_MIME.join(", ")}`,
        ),
      );
    }
  },
});

/**
 * Convenience helpers (compatibility with the team's API).
 *   uploadSingle("image")  → middleware for one file on field "image"
 *   uploadArray("images", 10) → middleware for up to 10 files on field "images"
 */
export const uploadSingle = (fieldName: string) =>
  imageUpload.single(fieldName);

export const uploadArray = (fieldName: string, maxCount: number) =>
  imageUpload.array(fieldName, maxCount);

export type UploadedImage = {
  url: string;
  publicId: string;
  width?: number;
  height?: number;
  format?: string;
  bytes?: number;
};

/**
 * Stream an in-memory buffer to Cloudinary.
 * Returns the bits we store in MongoDB.
 */
export const uploadBufferToCloudinary = (
  buffer: Buffer,
  folder: CloudinaryFolder,
): Promise<UploadedImage> => {
  if (!isCloudinaryConfigured) {
    throw new ApiError(
      503,
      "Image uploads are not available — Cloudinary is not configured.",
    );
  }

  return new Promise<UploadedImage>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: "image",
        timeout: 60000,
        // Cloudinary auto-optimizes format + quality on delivery
        transformation: [{ quality: "auto", fetch_format: "auto" }],
      },
      (error, result) => {
        if (error || !result) {
          console.error("Cloudinary upload error detail:", error);
          return reject(
            new ApiError(502, `Cloudinary upload failed: ${error?.message}`),
          );
        }
        resolve({
          url: result.secure_url,
          publicId: result.public_id,
          width: result.width,
          height: result.height,
          format: result.format,
          bytes: result.bytes,
        });
      },
    );
    streamifier.createReadStream(buffer).pipe(stream);
  });
};

/**
 * Delete an asset from Cloudinary by publicId.
 * Used when a blog/news/gallery item is deleted or its image replaced.
 * Best-effort: logs on failure but doesn't throw (don't block deletion
 * of a DB record just because image cleanup hiccuped).
 */
export const deleteFromCloudinary = async (
  publicId: string,
): Promise<void> => {
  if (!isCloudinaryConfigured || !publicId) return;
  try {
    await cloudinary.uploader.destroy(publicId, { resource_type: "image" });
  } catch (err) {
    console.error(`Failed to delete Cloudinary asset ${publicId}:`, err);
  }
};