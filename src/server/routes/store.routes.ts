import { Router } from "express";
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
  createProductSchema,
  updateCategorySchema,
  updateProductSchema,
} from "../validations/store";
import { idSchema } from "../validations/common/id.validation";
import {
  createProduct,
  deleteProduct,
  getProductById,
  getProducts,
  updateProduct,
} from "../controllers/store/product.controller";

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
  validateRequest(createProductSchema),
  asyncHandler(createProduct),
);
storeRouter.put(
  "/products/:id",
  validateRequest(updateProductSchema),
  asyncHandler(updateProduct),
);
storeRouter.delete(
  "/products/:id",
  validateRequest(idSchema),
  asyncHandler(deleteProduct),
);

export default storeRouter;
