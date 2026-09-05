import type { Request, Response } from "express";
import { asyncHandler } from "@/server/utils/asyncHandler";
import { sendResponse } from "@/server/utils/ApiResponse";
import { StoreConfigModel } from "@/server/models/store";
import { logActivity } from "@/server/controllers/user/activity-log.controller";

/** Returns the singleton store config, creating defaults if it doesn't exist yet. */
export const getStoreConfig = asyncHandler(
  async (_req: Request, res: Response) => {
    const config = await StoreConfigModel.findByIdAndUpdate(
      "singleton",
      { $setOnInsert: {} },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );

    sendResponse(res, {
      statusCode: 200,
      message: "Store config fetched successfully",
      data: config,
    });
  },
);

/** Updates the singleton store config (partial update). */
export const updateStoreConfig = asyncHandler(
  async (req: Request, res: Response) => {
    const allowed = [
      "freeShippingThreshold",
      "standardDeliveryFee",
      "currency",
      "storeName",
    ];
    const updates: Record<string, unknown> = {};
    for (const key of allowed) {
      if (req.body[key] !== undefined) updates[key] = req.body[key];
    }

    const config = await StoreConfigModel.findByIdAndUpdate(
      "singleton",
      { $set: updates },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );

    await logActivity({
      action: "UPDATE_STORE_CONFIG",
      resource: "StoreConfig",
      resourceId: "singleton",
      description: "Store configuration updated",
      metadata: updates,
      req,
    });

    sendResponse(res, {
      statusCode: 200,
      message: "Store config updated successfully",
      data: config,
    });
  },
);
