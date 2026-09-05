import { Router } from "express";
import {
  getStoreConfig,
  updateStoreConfig,
} from "../controllers/store/storeConfig.controller";
import { asyncHandler } from "../utils/asyncHandler";
import { validateRequest } from "../middleware/validate-request";
import {
  createCategory,
  deleteCategory,
  getCategories,
  getCategoryById,
  updateCategory,
} from "../controllers/store/category.controller";
import {
  createCategorySchema,
  createOrderSchema,
  createProductSchema,
  createPromotionSchema,
  createReviewSchema,
  promotionCodeParamSchema,
  reviewParamsSchema,
  setPromotionStatusSchema,
  updateCategorySchema,
  updateInventorySchema,
  updateOrderSchema,
  updateProductSchema,
  updatePromotionSchema,
  updateReviewSchema,
  validatePromotionSchema,
} from "../validations/store";
import { idSchema } from "../validations/common/id.validation";
import {
  createProduct,
  deleteProduct,
  getProductById,
  getProducts,
  updateProduct,
} from "../controllers/store/product.controller";
import { uploadArray } from "../middleware/upload";
import {
  createReview,
  deleteReview,
  getProductReviews,
  removeReview,
  updateReview,
} from "../controllers/store/review.controller";
import {
  createPromotion,
  deletePromotion,
  getPromotionByCode,
  getPromotionById,
  getPromotionProducts,
  getPromotions,
  setPromotionStatus,
  updatePromotion,
  validatePromotion,
} from "../controllers/store/promotion.controller";
import {
  getInventory,
  getInventoryById,
  updateInventory,
} from "../controllers/store/inventory.controller";
import {
  createOrder,
  getOrderById,
  getOrders,
  updateOrder,
  verifyOrderPayment,
} from "../controllers/store/order.controller";

import {
  requireAuth,
  requireStaff,
  requireAdmin,
} from "../middleware/auth.middleware";

const storeRouter = Router();

/**
 * Auth split for this router:
 *   PUBLIC — browsing the catalogue (categories, products, reviews, promotions),
 *            placing an order, and the payment return URL. A storefront needs
 *            these open.
 *   AUTH   — writing a review (the controller ties it to req.user and checks the
 *            reviewer actually bought the product).
 *   STAFF  — catalogue management, inventory, order administration.
 *   ADMIN  — store configuration.
 */

// categories — public to browse, staff to manage
storeRouter.get("/categories", asyncHandler(getCategories));
storeRouter.get(
  "/categories/:id",
  validateRequest(idSchema),
  asyncHandler(getCategoryById),
);
storeRouter.post(
  "/categories",
  ...requireStaff,
  validateRequest(createCategorySchema),
  asyncHandler(createCategory),
);
storeRouter.put(
  "/categories/:id",
  ...requireStaff,
  validateRequest(updateCategorySchema),
  asyncHandler(updateCategory),
);
storeRouter.delete(
  "/categories/:id",
  ...requireStaff,
  validateRequest(idSchema),
  asyncHandler(deleteCategory),
);

// products — public to browse, staff to manage
storeRouter.get("/products", asyncHandler(getProducts));
storeRouter.get(
  "/products/:id",
  validateRequest(idSchema),
  asyncHandler(getProductById),
);
storeRouter.post(
  "/products",
  ...requireStaff,
  uploadArray("imageFiles", 5),
  validateRequest(createProductSchema),
  asyncHandler(createProduct),
);
storeRouter.put(
  "/products/:id",
  ...requireStaff,
  uploadArray("imageFiles", 5),
  validateRequest(updateProductSchema),
  asyncHandler(updateProduct),
);
storeRouter.delete(
  "/products/:id",
  ...requireStaff,
  validateRequest(idSchema),
  asyncHandler(deleteProduct),
);

// Product reviews
storeRouter.get(
  "/products/:id/reviews",
  validateRequest(idSchema),
  asyncHandler(getProductReviews),
);
// createReview resolves the reviewer from req.user and verifies purchase, so it
// needs a real session — any authenticated customer will do.
storeRouter.post(
  "/products/:id/reviews",
  requireAuth,
  validateRequest(createReviewSchema),
  asyncHandler(createReview),
);
storeRouter.put(
  "/products/:id/reviews/:reviewId",
  requireAuth,
  validateRequest(updateReviewSchema),
  asyncHandler(updateReview),
);
// Owner-or-admin: the controller decides which, but it needs a user to decide on.
storeRouter.delete(
  "/products/:id/reviews/:reviewId",
  requireAuth,
  validateRequest(reviewParamsSchema),
  asyncHandler(deleteReview),
);
// Moderation — the controller additionally requires admin/manager.
storeRouter.patch(
  "/products/:id/reviews/:reviewId/status",
  ...requireStaff,
  validateRequest(reviewParamsSchema),
  asyncHandler(removeReview),
);

// Promotions
storeRouter.get("/promotions", asyncHandler(getPromotions));
storeRouter.get(
  "/promotions/code/:code",
  validateRequest(promotionCodeParamSchema),
  asyncHandler(getPromotionByCode),
);
storeRouter.post(
  "/promotions/validate",
  validateRequest(validatePromotionSchema),
  asyncHandler(validatePromotion),
);
storeRouter.get(
  "/promotions/:id/products",
  validateRequest(idSchema),
  asyncHandler(getPromotionProducts),
);
storeRouter.get(
  "/promotions/:id",
  validateRequest(idSchema),
  asyncHandler(getPromotionById),
);
storeRouter.post(
  "/promotions",
  ...requireStaff,
  validateRequest(createPromotionSchema),
  asyncHandler(createPromotion),
);
storeRouter.patch(
  "/promotions/:id",
  ...requireStaff,
  validateRequest(updatePromotionSchema),
  asyncHandler(updatePromotion),
);
storeRouter.patch(
  "/promotions/:id/status",
  ...requireStaff,
  validateRequest(setPromotionStatusSchema),
  asyncHandler(setPromotionStatus),
);
storeRouter.delete(
  "/promotions/:id",
  ...requireStaff,
  validateRequest(idSchema),
  asyncHandler(deletePromotion),
);

// Inventory — stock levels and costs are internal; staff only throughout.
storeRouter.get("/inventory", ...requireStaff, asyncHandler(getInventory));
storeRouter.get(
  "/inventory/:id",
  ...requireStaff,
  validateRequest(idSchema),
  asyncHandler(getInventoryById),
);
storeRouter.put(
  "/inventory/:id",
  ...requireStaff,
  validateRequest(updateInventorySchema),
  asyncHandler(updateInventory),
);

// orders
// Listing every order exposes customer names, emails, phones and addresses.
storeRouter.get("/orders", ...requireStaff, asyncHandler(getOrders));
// Public: the payment provider redirects the shopper back here by txRef.
storeRouter.get("/orders/verify/:txRef", asyncHandler(verifyOrderPayment));
// NOTE: orders carry no user reference (only customerEmail), so there is no way
// to scope this to "my own order" yet — staff-only until an ownership link
// exists. A customer-facing order lookup needs its own endpoint keyed on txRef.
storeRouter.get(
  "/orders/:id",
  ...requireStaff,
  validateRequest(idSchema),
  asyncHandler(getOrderById),
);
// Public: guest checkout.
storeRouter.post(
  "/orders",
  validateRequest(createOrderSchema),
  asyncHandler(createOrder),
);
storeRouter.put(
  "/orders/:id",
  ...requireStaff,
  validateRequest(updateOrderSchema),
  asyncHandler(updateOrder),
);

// Store config (singleton) — public to read (the storefront renders from it),
// admin to change.
storeRouter.get("/config", asyncHandler(getStoreConfig));
storeRouter.put("/config", ...requireAdmin, asyncHandler(updateStoreConfig));

export default storeRouter;
