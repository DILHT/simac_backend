import multer from "multer";
import { ApiError } from "@/server/utils/ApiError";

const ALLOWED_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter(_req, file, cb) {
    if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new ApiError(400, "Only JPEG, PNG and WebP images are allowed"));
    }
  },
});

export const uploadSingle = (fieldName: string) => upload.single(fieldName);

export const uploadArray = (fieldName: string, maxCount: number) =>
  upload.array(fieldName, maxCount);
