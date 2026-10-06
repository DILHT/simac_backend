import type { Request, Response } from "express";
import { randomUUID } from "crypto";
import mongoose from "mongoose";
import { asyncHandler } from "@/server/utils/asyncHandler";
import { ApiError } from "@/server/utils/ApiError";
import { sendResponse } from "@/server/utils/ApiResponse";
import { InventoryModel, OrderModel } from "@/server/models/store";
import { getPagination, getPaginationMeta } from "@/server/utils/pagination";
import { applySearch } from "@/server/utils/searchFilter";
import { logActivity } from "../user/activity-log.controller";
import {
  getInventoryStatus,
  placeOrder,
  syncProductStockQty,
} from "@/server/utils/store.utils";
import { sanitizeMetadata } from "@/server/utils/string.utils";
import { env } from "@/config/env";
import { UserModel } from "@/server/models/user";
import { getAuthUser } from "@/server/utils/request.utils";
import type {
  CreateOrderDTO,
  UpdateOrderDTO,
} from "@/server/validations/store";

export const createOrder = asyncHandler(async (req: Request, res: Response) => {
  const body = req.body as CreateOrderDTO;
  const order = await placeOrder(body);

  const txRef = `SIMAC-ORD-${Date.now()}-${randomUUID().slice(0, 8).toUpperCase()}`;
  order.txRef = txRef;
  await order.save();

  const nameParts = order.customerName.split(" ");
  const firstName = nameParts[0] ?? order.customerName;
  const lastName = nameParts.slice(1).join(" ") || firstName;

  let paychanguJson: {
    status?: string;
    data?: { checkout_url?: string; link?: string };
  };
  try {
    const paychanguRes = await fetch("https://api.paychangu.com/payment", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.PAYCHANGU_SECRET_KEY ?? ""}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        amount: order.totalAmount,
        currency: "MWK",
        tx_ref: txRef,
        first_name: firstName,
        last_name: lastName,
        email: order.customerEmail,
        callback_url: `${env.FRONTEND_URL}/store/orders/return`,
        return_url: `${env.FRONTEND_URL}/store/orders/return`,
        meta: { orderId: order._id.toString() },
        customization: {
          title: "SIMAC Store Order",
          description: order.orderNumber,
        },
      }),
    });
    paychanguJson = (await paychanguRes.json()) as typeof paychanguJson;
  } catch {
    throw new ApiError(
      502,
      `Order ${order.orderNumber} was placed but payment initiation failed. Please contact support.`,
    );
  }

  const checkoutUrl =
    paychanguJson?.data?.checkout_url ?? paychanguJson?.data?.link ?? null;

  if (!checkoutUrl) {
    throw new ApiError(
      502,
      `Order ${order.orderNumber} was placed but payment gateway did not return a checkout URL. Please contact support.`,
    );
  }

  order.checkoutUrl = checkoutUrl;
  await order.save();

  sendResponse(res, {
    statusCode: 201,
    message: "Order created successfully",
    data: { order, checkoutUrl },
  });
});

export const getOrders = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, skip } = getPagination(req.query);
  // The admin table has sent these three since it was built; nothing read
  // them, so every filter and the search box silently returned the full list.
  const { search, orderStatus, paymentStatus } = req.query as {
    search?: string;
    orderStatus?: string;
    paymentStatus?: string;
  };

  const filter: Record<string, unknown> = {};
  if (orderStatus) filter.orderStatus = orderStatus;
  if (paymentStatus) filter.paymentStatus = paymentStatus;
  applySearch(filter, search, [
    "orderNumber",
    "customerName",
    "customerEmail",
    "customerPhone",
  ]);

  const [orders, total] = await Promise.all([
    OrderModel.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit),
    OrderModel.countDocuments(filter),
  ]);

  sendResponse(res, {
    statusCode: 200,
    message: "Orders fetched successfully",
    data: orders,
    meta: getPaginationMeta(total, page, limit),
  });
});

/**
 * GET /store/orders/mine — the signed-in customer's own orders.
 *
 * Orders carry no user reference, only `customerEmail`, so ownership is proven
 * by the email instead. That is sound because registration verifies the address
 * by emailed OTP: holding a verified email means holding the mailbox. It also
 * means orders placed as a guest on the same address appear once the person
 * registers, which is what a shopper expects.
 *
 * SECURITY: the address comes from the authenticated user record, never from
 * the request — a client-supplied email would read any customer's orders. An
 * unverified address returns nothing rather than someone else's history.
 */
export const getMyOrders = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, skip } = getPagination(req.query);

  const user = await UserModel.findById(getAuthUser(req).id);

  if (!user?.emailVerified) {
    throw new ApiError(403, "Verify your email address to see your orders");
  }

  const filter = { customerEmail: user.email };

  const [orders, total] = await Promise.all([
    OrderModel.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit),
    OrderModel.countDocuments(filter),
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

      if (body.paymentReference !== undefined)
        order.paymentReference = body.paymentReference;
      if (body.notes !== undefined) order.notes = body.notes;
      if (body.cancelledReason !== undefined)
        order.cancelledReason = body.cancelledReason;

      const restoreSession = await mongoose.startSession();
      try {
        await restoreSession.withTransaction(async () => {
          for (const item of order.items) {
            const inventory = await InventoryModel.findOne(
              { product: item.product },
              null,
              { session: restoreSession },
            );
            const nextQty = (inventory?.quantity ?? 0) + item.quantity;
            const nextStatus = getInventoryStatus(
              nextQty,
              inventory?.lowStockThreshold ?? 5,
            );
            await InventoryModel.findOneAndUpdate(
              { product: item.product },
              { quantity: nextQty, status: nextStatus },
              { new: true, session: restoreSession },
            );
            await syncProductStockQty(
              item.product.toString(),
              nextQty,
              restoreSession,
            );
          }
          await order.save({ session: restoreSession });
        });
      } finally {
        await restoreSession.endSession();
      }

      await logActivity({
        action: "AUTO_RESTORE_INVENTORY",
        resource: "Inventory",
        resourceId: order._id.toString(),
        description: `Inventory auto-restored for cancelled order ${order.orderNumber}`,
        actorName: "system",
        actorRole: "system",
        metadata: {
          orderId: order._id.toString(),
          itemCount: order.items.length,
        },
      });

      // Already committed inside the transaction — skip the standalone save below.
      return void (await Promise.all([
        logActivity({
          action: "UPDATE_ORDER",
          resource: "Order",
          resourceId: order._id.toString(),
          description: `Order ${order.orderNumber} updated`,
          metadata: sanitizeMetadata(body as Record<string, unknown>),
          req,
        }),
      ]).then(() =>
        sendResponse(res, {
          statusCode: 200,
          message: "Order updated successfully",
          data: order,
        }),
      ));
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
    metadata: sanitizeMetadata(body as Record<string, unknown>),
  });

  sendResponse(res, {
    statusCode: 200,
    message: "Order updated successfully",
    data: order,
  });
});

export const verifyOrderPayment = asyncHandler(
  async (req: Request, res: Response) => {
    const { txRef } = req.params;
    const order = await OrderModel.findOne({ txRef });
    if (!order) throw new ApiError(404, "Order not found");

    if (order.paymentStatus === "paid") {
      return sendResponse(res, {
        statusCode: 200,
        message: "Payment already confirmed",
        data: order,
      });
    }

    // Verify with PayChangu
    const verifyRes = await fetch(
      `https://api.paychangu.com/verify-payment/${txRef}`,
      {
        headers: {
          Authorization: `Bearer ${env.PAYCHANGU_SECRET_KEY ?? ""}`,
          Accept: "application/json",
        },
      },
    );

    const json = (await verifyRes.json()) as {
      status?: string;
      data?: {
        status?: string;
        reference?: string;
        amount?: number | string;
        currency?: string;
      };
    };

    if (
      !verifyRes.ok ||
      !["success", "successful"].includes(json.status?.toLowerCase() ?? "")
    ) {
      throw new ApiError(502, "Failed to verify payment with PayChangu");
    }

    const data = json.data;
    const paymentSucceeded = ["success", "successful"].includes(
      data?.status?.toLowerCase() ?? "",
    );

    if (paymentSucceeded) {
      order.paymentStatus = "paid";
      order.paidAt = new Date();
      order.verifiedAt = new Date();
      order.paychanguReference = data?.reference ?? null;
      await order.save();

      await logActivity({
        action: "ORDER_PAYMENT_CONFIRMED",
        resource: "Order",
        resourceId: order._id.toString(),
        description: `Order ${order.orderNumber} payment confirmed`,
        metadata: { txRef },
        req,
      });
    }

    return sendResponse(res, {
      statusCode: 200,
      message: paymentSucceeded ? "Payment confirmed" : "Payment not confirmed",
      data: order,
    });
  },
);
