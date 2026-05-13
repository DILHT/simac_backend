import type { Request, Response } from "express";
import { asyncHandler } from "@/server/utils/asyncHandler";
import { ApiError } from "@/server/utils/ApiError";
import { sendResponse } from "@/server/utils/ApiResponse";
import { InventoryModel } from "@/server/models/store/inventory.model";
import { getPagination, getPaginationMeta } from "@/server/utils/pagination";
import {
  getInventoryStatus,
  syncProductStockQty,
} from "@/server/utils/store.utils";
import { logActivity } from "../user/activity-log.controller";
import type {
  CreateInventoryDTO,
  UpdateInventoryDTO,
} from "@/server/validations/store";

export const createInventory = asyncHandler(
  async (req: Request, res: Response) => {
    const body = req.body as CreateInventoryDTO;

    const quantity = body.quantity ?? 0;
    const lowStockThreshold = body.lowStockThreshold ?? 5;

    const inventory = await InventoryModel.findOneAndUpdate(
      { product: body.product },
      {
        product: body.product,
        quantity,
        lowStockThreshold,
        status: getInventoryStatus(quantity, lowStockThreshold),
      },
      {
        upsert: true,
        new: true,
        setDefaultsOnInsert: true,
      },
    );

    await syncProductStockQty(body.product, quantity);

    await logActivity({
      action: "CREATE_INVENTORY",
      resource: "Inventory",
      resourceId: inventory._id.toString(),
      description: `Inventory created for product ${body.product}`,
      metadata: { quantity, lowStockThreshold },
    });

    sendResponse(res, {
      statusCode: 201,
      message: "Inventory created successfully",
      data: inventory,
    });
  },
);

export const getInventory = asyncHandler(
  async (req: Request, res: Response) => {
    const { page, limit, skip } = getPagination(req.query);

    const [inventory, total] = await Promise.all([
      InventoryModel.find()
        .populate("product")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      InventoryModel.countDocuments(),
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

    inventory.status =
      body.status ??
      getInventoryStatus(inventory.quantity, inventory.lowStockThreshold);

    await inventory.save();
    await syncProductStockQty(inventory.product.toString(), inventory.quantity);

    await logActivity({
      action: "UPDATE_INVENTORY",
      resource: "Inventory",
      resourceId: inventory._id.toString(),
      description: `Inventory updated for product ${inventory.product.toString()}`,
      metadata: body,
    });

    sendResponse(res, {
      statusCode: 200,
      message: "Inventory updated successfully",
      data: inventory,
    });
  },
);

export const deleteInventory = asyncHandler(
  async (req: Request, res: Response) => {
    const inventory = await InventoryModel.findByIdAndDelete(req.params.id);

    if (!inventory) {
      throw new ApiError(404, "Inventory not found");
    }

    await syncProductStockQty(inventory.product.toString(), 0);

    await logActivity({
      action: "DELETE_INVENTORY",
      resource: "Inventory",
      resourceId: inventory._id.toString(),
      description: `Inventory deleted for product ${inventory.product.toString()}`,
    });

    sendResponse(res, {
      statusCode: 200,
      message: "Inventory deleted successfully",
    });
  },
);
