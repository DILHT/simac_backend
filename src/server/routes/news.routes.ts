import { Router } from "express";
import { validateRequest } from "@/server/middleware/validate-request";
import { requireStaff } from "@/server/middleware/auth.middleware";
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

newsRouter.get("/admin", ...adminGuard, validateRequest(listNewsQuerySchema), listAdminNews);
newsRouter.get("/admin/:id", ...adminGuard, validateRequest(newsIdSchema), getAdminNewsById);
newsRouter.post("/", ...adminGuard, validateRequest(createNewsSchema), createNews);
newsRouter.patch("/:id", ...adminGuard, validateRequest(updateNewsSchema), updateNews);
newsRouter.delete("/:id", ...adminGuard, validateRequest(newsIdSchema), deleteNews);
newsRouter.post("/:id/publish", ...adminGuard, validateRequest(newsIdSchema), publishNews);
newsRouter.post("/:id/unpublish", ...adminGuard, validateRequest(newsIdSchema), unpublishNews);
newsRouter.post("/:id/cover",...adminGuard,imageUpload.single("image"),validateRequest(newsIdSchema),uploadNewsCover,);

newsRouter.get("/", validateRequest(listNewsQuerySchema), listPublicNews);
newsRouter.get("/:slug", validateRequest(newsSlugSchema), getPublicNewsBySlug);

export default newsRouter;