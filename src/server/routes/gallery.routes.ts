import { Router } from "express";
import { validateRequest } from "@/server/middleware/validate-request";
import { requireStaff, requirePermission } from "@/server/middleware/auth.middleware";
import { PERMISSIONS as P } from "@/types/permissions";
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
// Shared guard — see @/types/roles for who these cover.
const adminGuard = requireStaff;

// Admin (specific paths before none needed; no :slug here so order is simpler)
galleryRouter.get(
  "/admin",
  ...adminGuard,
  requirePermission(P.GALLERY_READ),
  validateRequest(listGalleryQuerySchema),
  listAdminGallery,
);

// Upload: multer runs BEFORE validation (it parses multipart into req.body + req.file)
galleryRouter.post(
  "/",
  ...adminGuard,
  requirePermission(P.GALLERY_CREATE),
  imageUpload.single("image"), // field name in form-data must be "image"
  validateRequest(createGalleryImageSchema),
  uploadGalleryImage,
);

galleryRouter.patch(
  "/:id",
  ...adminGuard,
  requirePermission(P.GALLERY_UPDATE),
  validateRequest(updateGalleryImageSchema),
  updateGalleryImage,
);

galleryRouter.delete(
  "/:id",
  ...adminGuard,
  requirePermission(P.GALLERY_DELETE),
  validateRequest(galleryIdSchema),
  deleteGalleryImage,
);

// Public
galleryRouter.get("/albums", listAlbums);
galleryRouter.get("/", validateRequest(listGalleryQuerySchema), listPublicGallery);

export default galleryRouter;