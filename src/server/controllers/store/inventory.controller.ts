import type { Request, Response } from "express";
import { asyncHandler } from "@/server/utils/asyncHandler";
import { ApiError } from "@/server/utils/ApiError";
import { sendResponse } from "@/server/utils/ApiResponse";
import { InventoryModel } from "@/server/models/store/inventory.model";
import { ProductModel } from "@/server/models/store/product.model";
import { getPagination, getPaginationMeta } from "@/server/utils/pagination";
import { buildSearchFilter } from "@/server/utils/searchFilter";
import {
  getInventoryStatus,
  syncProductStockQty,
} from "@/server/utils/store.utils";
import { logActivity } from "../user/activity-log.controller";
import type { UpdateInventoryDTO } from "@/server/validations/store";
import { sanitizeMetadata } from "@/server/utils/string.utils";

export const getInventory = asyncHandler(
  async (req: Request, res: Response) => {
    const { page, limit, skip } = getPagination(req.query);
    const { search } = req.query as { search?: string };

    // An inventory row holds only a product reference, so "search by product
    // name" has to resolve the products first and match on their ids. Done in
    // two steps rather than an aggregation pipeline: the admin list is small,
    // and this keeps populate() and the existing shape intact.
    const filter: Record<string, unknown> = {};
    const productMatch = buildSearchFilter(search, ["name", "sku"]);
    if (productMatch) {
      const productIds = await ProductModel.find(productMatch)
        .select("_id")
        .lean();
      filter.product = { $in: productIds.map((p) => p._id) };
    }

    const [inventory, total] = await Promise.all([
      InventoryModel.find(filter)
        .populate("product")
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit),
      InventoryModel.countDocuments(filter),
    ]);

    sendResponse(res, {
      statusCode: 200,
      message: "Inventory fetched successfully",
      data: inventory,
      meta: getPaginationMeta(total, page, limit),
    });
  },
);

export const getInventoryById = asyncHandler(
  async (req: Request, res: Response) => {
    const inventory = await InventoryModel.findById(req.params.id).populate(
      "product",
    );

    if (!inventory) {
      throw new ApiError(404, "Inventory not found");
    }

    sendResponse(res, {
      statusCode: 200,
      message: "Inventory fetched successfully",
      data: inventory,
    });
  },
);

export const updateInventory = asyncHandler(
  async (req: Request, res: Response) => {
    const body = req.body as UpdateInventoryDTO;
    const inventory = await InventoryModel.findById(req.params.id);

    if (!inventory) {
      throw new ApiError(404, "Inventory not found");
    }

    if (body.quantity !== undefined) {
      inventory.quantity = body.quantity;
    }

    if (body.lowStockThreshold !== undefined) {
      inventory.lowStockThreshold = body.lowStockThreshold;
    }

    inventory.status = getInventoryStatus(
      inventory.quantity,
      inventory.lowStockThreshold,
    );

    await inventory.save();
    await syncProductStockQty(inventory.product.toString(), inventory.quantity);

    await logActivity({
      action: "UPDATE_INVENTORY",
      resource: "Inventory",
      resourceId: inventory._id.toString(),
      description: `Inventory updated for product ${inventory.product.toString()}`,
      metadata: sanitizeMetadata(body as Record<string, unknown>),
      req,
    });

    sendResponse(res, {
      statusCode: 200,
      message: "Inventory updated successfully",
      data: inventory,
    });
  },
);

