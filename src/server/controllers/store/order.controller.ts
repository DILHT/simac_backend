import type { Request, Response } from "express";
import { asyncHandler } from "@/server/utils/asyncHandler";
import { ApiError } from "@/server/utils/ApiError";
import { sendResponse } from "@/server/utils/ApiResponse";
import { OrderModel } from "@/server/models/store/order.model";
import { getPagination, getPaginationMeta } from "@/server/utils/pagination";
import { logActivity } from "../user/activity-log.controller";
import { placeOrder } from "@/server/utils/store.utils";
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
    order.orderStatus = body.orderStatus;

    if (body.orderStatus === "completed" && !order.deliveredAt) {
      order.deliveredAt = new Date();
    }

    if (body.orderStatus === "cancelled" && !order.cancelledAt) {
      order.cancelledAt = new Date();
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
