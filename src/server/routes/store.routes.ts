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
  getMyOrders,
  updateOrder,
  verifyOrderPayment,
} from "../controllers/store/order.controller";

import {
  requireAuth,
  requireStaff,
  requireAdmin,
  requirePermission,
} from "../middleware/auth.middleware";
import { PERMISSIONS as P } from "@/types/permissions";

const storeRouter = Router();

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
  requirePermission(P.CATEGORY_CREATE),
  validateRequest(createCategorySchema),
  asyncHandler(createCategory),
);
storeRouter.put(
  "/categories/:id",
  ...requireStaff,
  requirePermission(P.CATEGORY_UPDATE),
  validateRequest(updateCategorySchema),
  asyncHandler(updateCategory),
);
storeRouter.delete(
  "/categories/:id",
  ...requireStaff,
  requirePermission(P.CATEGORY_DELETE),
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
  requirePermission(P.PRODUCT_CREATE),
  uploadArray("imageFiles", 5),
  validateRequest(createProductSchema),
  asyncHandler(createProduct),
);
storeRouter.put(
  "/products/:id",
  ...requireStaff,
  requirePermission(P.PRODUCT_UPDATE),
  uploadArray("imageFiles", 5),
  validateRequest(updateProductSchema),
  asyncHandler(updateProduct),
);
storeRouter.delete(
  "/products/:id",
  ...requireStaff,
  requirePermission(P.PRODUCT_DELETE),
  validateRequest(idSchema),
  asyncHandler(deleteProduct),
);

// Product reviews
storeRouter.get(
  "/products/:id/reviews",
  validateRequest(idSchema),
  asyncHandler(getProductReviews),
);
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
storeRouter.patch(
  "/products/:id/reviews/:reviewId/status",
  ...requireStaff,
  requirePermission(P.REVIEW_MODERATE),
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
  requirePermission(P.PROMOTION_CREATE),
  validateRequest(createPromotionSchema),
  asyncHandler(createPromotion),
);
storeRouter.patch(
  "/promotions/:id",
  ...requireStaff,
  requirePermission(P.PROMOTION_UPDATE),
  validateRequest(updatePromotionSchema),
  asyncHandler(updatePromotion),
);
storeRouter.patch(
  "/promotions/:id/status",
  ...requireStaff,
  requirePermission(P.PROMOTION_UPDATE),
  validateRequest(setPromotionStatusSchema),
  asyncHandler(setPromotionStatus),
);
storeRouter.delete(
  "/promotions/:id",
  ...requireStaff,
  requirePermission(P.PROMOTION_DELETE),
  validateRequest(idSchema),
  asyncHandler(deletePromotion),
);

// Inventory — stock levels and costs are internal; staff only throughout.
storeRouter.get(
  "/inventory",
  ...requireStaff,
  requirePermission(P.INVENTORY_READ),
  asyncHandler(getInventory),
);
storeRouter.get(
  "/inventory/:id",
  ...requireStaff,
  requirePermission(P.INVENTORY_READ),
  validateRequest(idSchema),
  asyncHandler(getInventoryById),
);
storeRouter.put(
  "/inventory/:id",
  ...requireStaff,
  requirePermission(P.INVENTORY_UPDATE),
  validateRequest(updateInventorySchema),
  asyncHandler(updateInventory),
);

// orders
// Listing every order exposes customer names, emails, phones and addresses.
storeRouter.get(
  "/orders",
  ...requireStaff,
  requirePermission(P.ORDER_READ),
  asyncHandler(getOrders),
);
// Public: the payment provider redirects the shopper back here by txRef.
storeRouter.get("/orders/verify/:txRef", asyncHandler(verifyOrderPayment));
// A signed-in shopper's own orders, matched on their verified email. Must come
// before "/orders/:id" or that route swallows "mine" as an id.
storeRouter.get("/orders/mine", requireAuth, asyncHandler(getMyOrders));
// Staff-only: every order, for anyone. A customer uses /orders/mine.
storeRouter.get(
  "/orders/:id",
  ...requireStaff,
  requirePermission(P.ORDER_READ),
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
  requirePermission(P.ORDER_UPDATE),
  validateRequest(updateOrderSchema),
  asyncHandler(updateOrder),
);

// Store config (singleton) — public to read (the storefront renders from it),
// admin to change.
storeRouter.get("/config", asyncHandler(getStoreConfig));
storeRouter.put(
  "/config",
  ...requireAdmin,
  requirePermission(P.STORE_CONFIG_UPDATE),
  asyncHandler(updateStoreConfig),
);

export default storeRouter;
