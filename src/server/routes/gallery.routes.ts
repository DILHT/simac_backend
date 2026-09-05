import { Router } from "express";
import { validateRequest } from "@/server/middleware/validate-request";
import { requireAuth, requireRole } from "@/server/middleware/auth.middleware";
import { imageUpload } from "@/server/middleware/upload";
import {
  createGalleryImageSchema,
  updateGalleryImageSchema,
  galleryIdSchema,
  listGalleryQuerySchema,
} from "@/server/validations/gallery";
import {
  listPublicGallery,
  listAlbums,
  listAdminGallery,
  uploadGalleryImage,
  updateGalleryImage,
  deleteGalleryImage,
} from "@/server/controllers/gallery/gallery.controller";

const galleryRouter = Router();
const adminGuard = [requireAuth, requireRole("admin", "manager", "staff")];

// Admin (specific paths before none needed; no :slug here so order is simpler)
galleryRouter.get(
  "/admin",
  ...adminGuard,
  validateRequest(listGalleryQuerySchema),
  listAdminGallery,
);

// Upload: multer runs BEFORE validation (it parses multipart into req.body + req.file)
galleryRouter.post(
  "/",
  ...adminGuard,
  imageUpload.single("image"), // field name in form-data must be "image"
  validateRequest(createGalleryImageSchema),
  uploadGalleryImage,
);

galleryRouter.patch(
  "/:id",
  ...adminGuard,
  validateRequest(updateGalleryImageSchema),
  updateGalleryImage,
);

galleryRouter.delete(
  "/:id",
  ...adminGuard,
  validateRequest(galleryIdSchema),
  deleteGalleryImage,
);

// Public
galleryRouter.get("/albums", listAlbums);
galleryRouter.get("/", validateRequest(listGalleryQuerySchema), listPublicGallery);

export default galleryRouter;