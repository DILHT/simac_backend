import { Router } from "express";
import { validateRequest } from "@/server/middleware/validate-request";
import { requireStaff, requirePermission } from "@/server/middleware/auth.middleware";
import { PERMISSIONS as P } from "@/types/permissions";
import {
  createNewsSchema,
  updateNewsSchema,
  newsIdSchema,
  newsSlugSchema,
  listNewsQuerySchema,
} from "@/server/validations/news";
import {
  listPublicNews,
  getPublicNewsBySlug,
  listAdminNews,
  getAdminNewsById,
  createNews,
  updateNews,
  deleteNews,
  publishNews,
  unpublishNews,
  uploadNewsCover,
} from "@/server/controllers/news/news.controller";
import { imageUpload } from "../middleware/upload";

const newsRouter = Router();
// Shared guard — see @/types/roles for who these cover.
const adminGuard = requireStaff;

newsRouter.get("/admin", ...adminGuard, requirePermission(P.NEWS_READ), validateRequest(listNewsQuerySchema), listAdminNews);
newsRouter.get("/admin/:id", ...adminGuard, requirePermission(P.NEWS_READ), validateRequest(newsIdSchema), getAdminNewsById);
newsRouter.post("/", ...adminGuard, requirePermission(P.NEWS_CREATE), validateRequest(createNewsSchema), createNews);
newsRouter.patch("/:id", ...adminGuard, requirePermission(P.NEWS_UPDATE), validateRequest(updateNewsSchema), updateNews);
newsRouter.delete("/:id", ...adminGuard, requirePermission(P.NEWS_DELETE), validateRequest(newsIdSchema), deleteNews);
newsRouter.post("/:id/publish", ...adminGuard, requirePermission(P.NEWS_PUBLISH), validateRequest(newsIdSchema), publishNews);
newsRouter.post("/:id/unpublish", ...adminGuard, requirePermission(P.NEWS_PUBLISH), validateRequest(newsIdSchema), unpublishNews);
newsRouter.post("/:id/cover",...adminGuard, requirePermission(P.NEWS_UPDATE),imageUpload.single("image"),validateRequest(newsIdSchema),uploadNewsCover,);

newsRouter.get("/", validateRequest(listNewsQuerySchema), listPublicNews);
newsRouter.get("/:slug", validateRequest(newsSlugSchema), getPublicNewsBySlug);

export default newsRouter;