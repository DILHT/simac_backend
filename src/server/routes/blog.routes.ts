import { Router } from "express";
import { validateRequest } from "@/server/middleware/validate-request";
import { requireStaff } from "@/server/middleware/auth.middleware";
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
blogRouter.get("/admin", ...adminGuard, validateRequest(listBlogsQuerySchema), listAdminBlogs);
blogRouter.get("/admin/:id", ...adminGuard, validateRequest(blogIdSchema), getAdminBlogById);
blogRouter.post("/", ...adminGuard, validateRequest(createBlogSchema), createBlog);
blogRouter.patch("/:id", ...adminGuard, validateRequest(updateBlogSchema), updateBlog);
blogRouter.delete("/:id", ...adminGuard, validateRequest(blogIdSchema), deleteBlog);
blogRouter.post("/:id/publish", ...adminGuard, validateRequest(blogIdSchema), publishBlog);
blogRouter.post("/:id/unpublish", ...adminGuard, validateRequest(blogIdSchema), unpublishBlog);
blogRouter.post("/:id/cover",...adminGuard,imageUpload.single("image"),validateRequest(blogIdSchema),uploadBlogCover,);

// ─── Public ──────────────────────────────────────────────────────
blogRouter.get("/", validateRequest(listBlogsQuerySchema), listPublicBlogs);
blogRouter.get("/:slug", validateRequest(blogSlugSchema), getPublicBlogBySlug);

export default blogRouter;