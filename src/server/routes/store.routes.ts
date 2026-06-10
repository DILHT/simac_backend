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

const storeRouter = Router();

// categories
storeRouter.get("/categories", asyncHandler(getCategories));
storeRouter.get(
  "/categories/:id",
  validateRequest(idSchema),
  asyncHandler(getCategoryById),
);
storeRouter.post(
  "/categories",
  validateRequest(createCategorySchema),
  asyncHandler(createCategory),
);
storeRouter.put(
  "/categories/:id",
  validateRequest(updateCategorySchema),
  asyncHandler(updateCategory),
);
storeRouter.delete(
  "/categories/:id",
  validateRequest(idSchema),
  asyncHandler(deleteCategory),
);

// products
storeRouter.get("/products", asyncHandler(getProducts));
storeRouter.get(
  "/products/:id",
  validateRequest(idSchema),
  asyncHandler(getProductById),
);
storeRouter.post(
  "/products",
  uploadArray("imageFiles", 5),
  validateRequest(createProductSchema),
  asyncHandler(createProduct),
);
storeRouter.put(
  "/products/:id",
  uploadArray("imageFiles", 5),
  validateRequest(updateProductSchema),
  asyncHandler(updateProduct),
);
storeRouter.delete(
  "/products/:id",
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
  validateRequest(createReviewSchema),
  asyncHandler(createReview),
);
storeRouter.put(
  "/products/:id/reviews/:reviewId",
  validateRequest(updateReviewSchema),
  asyncHandler(updateReview),
);
storeRouter.delete(
  "/products/:id/reviews/:reviewId",
  validateRequest(reviewParamsSchema),
  asyncHandler(deleteReview),
);
storeRouter.patch(
  "/products/:id/reviews/:reviewId/status",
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
  validateRequest(createPromotionSchema),
  asyncHandler(createPromotion),
);
storeRouter.patch(
  "/promotions/:id",
  validateRequest(updatePromotionSchema),
  asyncHandler(updatePromotion),
);
storeRouter.patch(
  "/promotions/:id/status",
  validateRequest(setPromotionStatusSchema),
  asyncHandler(setPromotionStatus),
);
storeRouter.delete(
  "/promotions/:id",
  validateRequest(idSchema),
  asyncHandler(deletePromotion),
);

// Inventory
storeRouter.get("/inventory", asyncHandler(getInventory));
storeRouter.get(
  "/inventory/:id",
  validateRequest(idSchema),
  asyncHandler(getInventoryById),
);
storeRouter.put(
  "/inventory/:id",
  validateRequest(updateInventorySchema),
  asyncHandler(updateInventory),
);

// orders
storeRouter.get("/orders", asyncHandler(getOrders));
storeRouter.get("/orders/verify/:txRef", asyncHandler(verifyOrderPayment));
storeRouter.get(
  "/orders/:id",
  validateRequest(idSchema),
  asyncHandler(getOrderById),
);
storeRouter.post(
  "/orders",
  validateRequest(createOrderSchema),
  asyncHandler(createOrder),
);
storeRouter.put(
  "/orders/:id",
  validateRequest(updateOrderSchema),
  asyncHandler(updateOrder),
);

// Store config (singleton)
storeRouter.get("/config", asyncHandler(getStoreConfig));
storeRouter.put("/config", asyncHandler(updateStoreConfig));

export default storeRouter;
