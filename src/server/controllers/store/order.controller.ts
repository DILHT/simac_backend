import type { Request, Response } from "express";
import { asyncHandler } from "@/server/utils/asyncHandler";
import { ApiError } from "@/server/utils/ApiError";
import { sendResponse } from "@/server/utils/ApiResponse";
import { InventoryModel, OrderModel } from "@/server/models/store";
import { getPagination, getPaginationMeta } from "@/server/utils/pagination";
import { logActivity } from "../user/activity-log.controller";
import {
  getInventoryStatus,
  placeOrder,
  syncProductStockQty,
} from "@/server/utils/store.utils";
import type {
  CreateOrderDTO,
  UpdateOrderDTO,
} from "@/server/validations/store";

export const createOrder = asyncHandler(async (req: Request, res: Response) => {
  const body = req.body as CreateOrderDTO;
  const order = await placeOrder(body);

  sendResponse(res, {
    statusCode: 201,
    message: "Order created successfully",
    data: order,
  });
});

export const getOrders = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, skip } = getPagination(req.query);

  const [orders, total] = await Promise.all([
    OrderModel.find().sort({ createdAt: -1 }).skip(skip).limit(limit),
    OrderModel.countDocuments(),
  ]);

  sendResponse(res, {
    statusCode: 200,
    message: "Orders fetched successfully",
    data: orders,
    meta: getPaginationMeta(total, page, limit),
  });
});

export const getOrderById = asyncHandler(
  async (req: Request, res: Response) => {
    const order = await OrderModel.findById(req.params.id);

    if (!order) {
      throw new ApiError(404, "Order not found");
    }

    sendResponse(res, {
      statusCode: 200,
      message: "Order fetched successfully",
      data: order,
    });
  },
);

export const updateOrder = asyncHandler(async (req: Request, res: Response) => {
  const order = await OrderModel.findById(req.params.id);
  const body = req.body as UpdateOrderDTO;

  if (!order) {
    throw new ApiError(404, "Order not found");
  }

  if (body.paymentStatus !== undefined) {
    order.paymentStatus = body.paymentStatus;
    if (body.paymentStatus === "paid" && !order.paidAt) {
      order.paidAt = new Date();
    }
  }

  if (body.orderStatus !== undefined) {
    const previousStatus = order.orderStatus;
    order.orderStatus = body.orderStatus;

    if (body.orderStatus === "processing" && !order.shippedAt) {
      order.shippedAt = new Date();
    }

    if (body.orderStatus === "completed" && !order.deliveredAt) {
      order.deliveredAt = new Date();
    }

    if (body.orderStatus === "cancelled" && !order.cancelledAt) {
      if (previousStatus === "completed") {
        throw new ApiError(400, "Cannot cancel a completed order");
      }
      order.cancelledAt = new Date();

      for (const item of order.items) {
        const inventory = await InventoryModel.findOne({ product: item.product });
        const nextQty = (inventory?.quantity ?? 0) + item.quantity;
        const nextStatus = getInventoryStatus(
          nextQty,
          inventory?.lowStockThreshold ?? 5,
        );
        await InventoryModel.findOneAndUpdate(
          { product: item.product },
          { quantity: nextQty, status: nextStatus },
          { new: true },
        );
        await syncProductStockQty(item.product.toString(), nextQty);
      }

      await logActivity({
        action: "AUTO_RESTORE_INVENTORY",
        resource: "Inventory",
        resourceId: order._id.toString(),
        description: `Inventory auto-restored for cancelled order ${order.orderNumber}`,
        actorName: "system",
        actorRole: "system",
        metadata: { orderId: order._id.toString(), itemCount: order.items.length },
      });
    }
  }

  if (body.paymentReference !== undefined) {
    order.paymentReference = body.paymentReference;
  }

  if (body.notes !== undefined) {
    order.notes = body.notes;
  }

  if (body.cancelledReason !== undefined) {
    order.cancelledReason = body.cancelledReason;
  }

  await order.save();

  await logActivity({
    action: "UPDATE_ORDER",
    resource: "Order",
    resourceId: order._id.toString(),
    description: `Order ${order.orderNumber} updated`,
    metadata: body,
  });

  sendResponse(res, {
    statusCode: 200,
    message: "Order updated successfully",
    data: order,
  });
});
