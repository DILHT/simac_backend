import { Router } from "express";
import { validateRequest } from "@/server/middleware/validate-request";
import { requireStaff, requirePermission } from "@/server/middleware/auth.middleware";
import { PERMISSIONS as P } from "@/types/permissions";
import {
  createBlogSchema,
  updateBlogSchema,
  blogIdSchema,
  blogSlugSchema,
  listBlogsQuerySchema,
} from "@/server/validations/blog";
import {
  listPublicBlogs,
  getPublicBlogBySlug,
  listAdminBlogs,
  getAdminBlogById,
  createBlog,
  updateBlog,
  deleteBlog,
  publishBlog,
  unpublishBlog,
  uploadBlogCover,
} from "@/server/controllers/blog/blog.controller";
import { imageUpload } from "../middleware/upload";

const blogRouter = Router();
// Shared guard — see @/types/roles for who these cover.
const adminGuard = requireStaff;

// ─── Admin (must precede dynamic :slug) ──────────────────────────
blogRouter.get("/admin", ...adminGuard, requirePermission(P.BLOG_READ), validateRequest(listBlogsQuerySchema), listAdminBlogs);
blogRouter.get("/admin/:id", ...adminGuard, requirePermission(P.BLOG_READ), validateRequest(blogIdSchema), getAdminBlogById);
blogRouter.post("/", ...adminGuard, requirePermission(P.BLOG_CREATE), validateRequest(createBlogSchema), createBlog);
blogRouter.patch("/:id", ...adminGuard, requirePermission(P.BLOG_UPDATE), validateRequest(updateBlogSchema), updateBlog);
blogRouter.delete("/:id", ...adminGuard, requirePermission(P.BLOG_DELETE), validateRequest(blogIdSchema), deleteBlog);
blogRouter.post("/:id/publish", ...adminGuard, requirePermission(P.BLOG_PUBLISH), validateRequest(blogIdSchema), publishBlog);
blogRouter.post("/:id/unpublish", ...adminGuard, requirePermission(P.BLOG_PUBLISH), validateRequest(blogIdSchema), unpublishBlog);
blogRouter.post("/:id/cover",...adminGuard, requirePermission(P.BLOG_UPDATE),imageUpload.single("image"),validateRequest(blogIdSchema),uploadBlogCover,);

// ─── Public ──────────────────────────────────────────────────────
blogRouter.get("/", validateRequest(listBlogsQuerySchema), listPublicBlogs);
blogRouter.get("/:slug", validateRequest(blogSlugSchema), getPublicBlogBySlug);

export default blogRouter;