import {
  InventoryModel,
  OrderModel,
  ProductModel,
  PromotionModel,
  ReviewModel,
  StoreConfigModel,
} from "@/server/models/store";
import { randomUUID } from "crypto";
import mongoose from "mongoose";
import type { CreateOrderDTO } from "../validations/store";
import { ApiError } from "./ApiError";
import { logActivity } from "../controllers/user/activity-log.controller";
import { notify } from "@/server/controllers/notification/notification.controller";

export function getOrderNumber() {
  return `ORD-${Date.now()}-${randomUUID().slice(0, 8).toUpperCase()}`;
}

export function getInventoryStatus(quantity: number, threshold: number) {
  if (quantity <= 0) return "out_of_stock" as const;
  if (quantity <= threshold) return "low_stock" as const;
  return "in_stock" as const;
}

export async function syncInventoryRecord(
  productId: string,
  quantity: number,
  lowStockThreshold = 5,
  session?: mongoose.ClientSession,
) {
  return InventoryModel.findOneAndUpdate(
    { product: productId },
    {
      product: productId,
      quantity,
      lowStockThreshold,
      status: getInventoryStatus(quantity, lowStockThreshold),
    },
    {
      upsert: true,
      new: true,
      setDefaultsOnInsert: true,
      ...(session ? { session } : {}),
    },
  );
}

export async function syncProductRatingStats(productId: string) {
  const [result] = await ReviewModel.aggregate<{
    avgRating: number;
    totalReviews: number;
  }>([
    {
      $match: {
        product: new mongoose.Types.ObjectId(productId),
        isActive: true,
      },
    },
    {
      $group: {
        _id: null,
        avgRating: { $avg: "$rating" },
        totalReviews: { $sum: 1 },
      },
    },
  ]);

  await ProductModel.findByIdAndUpdate(productId, {
    avgRating: result ? Math.round(result.avgRating * 10) / 10 : 0,
    totalReviews: result?.totalReviews ?? 0,
  });
}

export async function syncProductStockQty(
  productId: string,
  quantity: number,
  session?: mongoose.ClientSession,
) {
  return ProductModel.findByIdAndUpdate(
    productId,
    { stockQty: quantity },
    session ? { session } : {},
  );
}

export async function getActivePromotions() {
  const now = new Date();
  return PromotionModel.find({
    isActive: true,
    startDate: { $lte: now },
    endDate: { $gte: now },
  }).lean();
}

type ActivePromotion = Awaited<ReturnType<typeof getActivePromotions>>[number];

export function applyPromotionPricing(
  product: {
    _id: { toString(): string };
    price: number;
    categories?: Array<{ toString(): string }>;
  },
  promotions: ActivePromotion[],
) {
  const productId = product._id.toString();
  const categoryIds = (product.categories ?? []).map((c) => c.toString());

  let bestDiscount = 0;
  let bestPromotion: ActivePromotion | null = null;

  for (const promotion of promotions) {
    const discount = calculateDiscount(
      product.price,
      promotion,
      productId,
      categoryIds,
    );
    if (discount > bestDiscount) {
      bestDiscount = discount;
      bestPromotion = promotion;
    }
  }

  if (!bestPromotion || bestDiscount === 0) return null;

  return {
    salePrice:
      Math.round(Math.max(product.price - bestDiscount, 0) * 100) / 100,
    appliedPromotion: {
      title: bestPromotion.title,
      code: bestPromotion.code,
      type: bestPromotion.type,
      value: bestPromotion.value,
    },
  };
}

export async function getActivePromotionByCode(code: string) {
  const now = new Date();

  return PromotionModel.findOne({
    code: code.toUpperCase(),
    isActive: true,
    startDate: { $lte: now },
    endDate: { $gte: now },
  });
}

function matchesPromotion(
  promotion: {
    appliesToAllProducts: boolean;
    products: Array<{ toString(): string }>;
    categories: Array<{ toString(): string }>;
  },
  productId: string,
  categoryIds: string[],
) {
  if (promotion.appliesToAllProducts) return true;

  if (promotion.products.some((p) => p.toString() === productId)) {
    return true;
  }

  return promotion.categories.some((category) =>
    categoryIds.includes(category.toString()),
  );
}

export function calculateDiscount(
  price: number,
  promotion: {
    type: "percentage" | "fixed" | "free_shipping";
    value: number;
    maxDiscountAmount?: number | null;
    appliesToAllProducts: boolean;
    products: Array<{ toString(): string }>;
    categories: Array<{ toString(): string }>;
  } | null,
  productId: string,
  categoryIds: string[],
) {
  if (!promotion) return 0;
  if (promotion.type === "free_shipping") return 0;
  if (!matchesPromotion(promotion, productId, categoryIds)) return 0;

  if (promotion.type === "percentage") {
    let discount = (price * promotion.value) / 100;
    if (
      promotion.maxDiscountAmount !== null &&
      promotion.maxDiscountAmount !== undefined
    ) {
      discount = Math.min(discount, promotion.maxDiscountAmount);
    }
    return discount;
  }

  if (promotion.type === "fixed") {
    return Math.min(promotion.value, price);
  }

  return 0;
}

export async function placeOrder(input: CreateOrderDTO) {
  const productIds = input.items.map((item) => item.product);
  const products = await ProductModel.find({ _id: { $in: productIds } });

  if (products.length !== productIds.length) {
    throw new ApiError(400, "One or more products were not found");
  }

  const promotion = input.promotionCode
    ? await getActivePromotionByCode(input.promotionCode)
    : null;

  if (input.promotionCode && !promotion) {
    throw new ApiError(400, "Promotion code is invalid or has expired");
  }

  // Read shipping config OUTSIDE the transaction. Upserting the singleton
  // inside the order transaction makes every order contend on the same
  // document and forces needless WriteConflict retries; this is a plain read.
  // Fall back to sane defaults if config is missing or holds bad values.
  const cfg = await StoreConfigModel.findById("singleton").lean();
  const freeThreshold =
    typeof cfg?.freeShippingThreshold === "number" &&
    Number.isFinite(cfg.freeShippingThreshold) &&
    cfg.freeShippingThreshold >= 0
      ? cfg.freeShippingThreshold
      : 450000;
  const standardFee =
    typeof cfg?.standardDeliveryFee === "number" &&
    Number.isFinite(cfg.standardDeliveryFee) &&
    cfg.standardDeliveryFee >= 0
      ? cfg.standardDeliveryFee
      : 15000;

  const session = await mongoose.startSession();
  let createdOrder: InstanceType<typeof OrderModel> | undefined;
  // Collected inside the transaction, alerted on only after it commits — a
  // rolled-back order must not leave a low-stock warning behind.
  const stockAlerts: { name: string; quantity: number; status: string }[] = [];

  try {
    await session.withTransaction(async () => {
      let subtotal = 0;
      let discountAmount = 0;
      const orderItems: Array<{
        product: unknown;
        productName: string;
        sku: string;
        image: string | null;
        unitPrice: number;
        discountAmount: number;
        finalUnitPrice: number;
        quantity: number;
        subtotal: number;
      }> = [];

      for (const item of input.items) {
        const product = products.find((p) => p._id.toString() === item.product);
        if (!product) throw new ApiError(400, "Product not found");

        // Atomic check-and-deduct: fails if quantity < item.quantity, preventing overselling
        const updatedInventory = await InventoryModel.findOneAndUpdate(
          { product: product._id, quantity: { $gte: item.quantity } },
          { $inc: { quantity: -item.quantity } },
          { new: true, session },
        );

        if (!updatedInventory) {
          throw new ApiError(400, `Insufficient stock for ${product.name}`);
        }

        const nextStatus = getInventoryStatus(
          updatedInventory.quantity,
          updatedInventory.lowStockThreshold ?? 5,
        );
        await InventoryModel.findByIdAndUpdate(
          updatedInventory._id,
          { $set: { status: nextStatus } },
          { session },
        );
        await syncProductStockQty(
          product._id.toString(),
          updatedInventory.quantity,
          session,
        );

        if (nextStatus !== "in_stock") {
          stockAlerts.push({
            name: product.name,
            quantity: updatedInventory.quantity,
            status: nextStatus,
          });
        }

        const categoryIds = (product.categories ?? []).map((cat) =>
          cat.toString(),
        );
        const unitDiscount = calculateDiscount(
          product.price,
          promotion,
          product._id.toString(),
          categoryIds,
        );

        const finalUnitPrice = Math.max(product.price - unitDiscount, 0);
        const itemSubtotal = finalUnitPrice * item.quantity;

        subtotal += product.price * item.quantity;
        discountAmount += unitDiscount * item.quantity;

        orderItems.push({
          product: product._id,
          productName: product.name,
          sku: product.sku,
          image: product.images?.[0]?.url ?? null,
          unitPrice: product.price,
          discountAmount: unitDiscount,
          finalUnitPrice,
          quantity: item.quantity,
          subtotal: itemSubtotal,
        });
      }

      if (
        promotion &&
        promotion.minOrderAmount > 0 &&
        subtotal < promotion.minOrderAmount
      ) {
        throw new ApiError(
          400,
          `Minimum order amount of ${promotion.minOrderAmount} is required to use this promotion`,
        );
      }

      const isFreeShipping =
        standardFee === 0 ||
        promotion?.type === "free_shipping" ||
        (freeThreshold > 0 && subtotal - discountAmount >= freeThreshold);
      const deliveryFee = isFreeShipping ? 0 : standardFee;
      const totalAmount = Math.max(subtotal - discountAmount + deliveryFee, 0);

      const [order] = await OrderModel.create(
        [
          {
            orderNumber: getOrderNumber(),
            customerName: input.customerName,
            customerEmail: input.customerEmail,
            customerPhone: input.customerPhone ?? null,
            shippingAddress: input.shippingAddress,
            items: orderItems,
            subtotal,
            discountAmount,
            deliveryFee,
            totalAmount,
            currency: "MWK",
            promotionCode: input.promotionCode ?? null,
            paymentStatus: "pending",
            orderStatus: "pending",
            notes: input.notes ?? null,
            placedAt: new Date(),
          },
        ],
        { session },
      );
      createdOrder = order;

      if (promotion) {
        await PromotionModel.findByIdAndUpdate(
          promotion._id,
          { $inc: { usedCount: 1 } },
          { session },
        );
      }
    });
  } finally {
    await session.endSession();
  }

  if (!createdOrder) throw new ApiError(500, "Failed to create order");

  await logActivity({
    action: "AUTO_DEDUCT_INVENTORY",
    resource: "Inventory",
    resourceId: createdOrder._id.toString(),
    description: `Inventory auto-deducted for order ${createdOrder.orderNumber}`,
    actorName: "system",
    actorRole: "system",
    metadata: {
      orderId: createdOrder._id.toString(),
      itemCount: input.items.length,
    },
  });

  for (const alert of stockAlerts) {
    await notify({
      type: "STOCK",
      title:
        alert.status === "out_of_stock"
          ? `${alert.name} is out of stock`
          : `${alert.name} is running low`,
      message: `${alert.quantity} left after order ${createdOrder.orderNumber}.`,
      link: "/admin/store/inventory",
      severity: alert.status === "out_of_stock" ? "critical" : "warning",
      permission: "INVENTORY_READ",
      resource: "Inventory",
    });
  }

  await notify({
    type: "ORDER",
    title: `New order ${createdOrder.orderNumber}`,
    message: `${input.customerName} placed an order of ${createdOrder.totalAmount}.`,
    link: "/admin/store/orders",
    severity: "success",
    permission: "ORDER_READ",
    resource: "Order",
    resourceId: createdOrder._id.toString(),
  });

  await logActivity({
    action: "CREATE_ORDER",
    resource: "Order",
    resourceId: createdOrder._id.toString(),
    description: `Order ${createdOrder.orderNumber} created`,
    actorName: input.customerName,
    metadata: {
      customerEmail: input.customerEmail,
      itemCount: input.items.length,
      totalAmount: createdOrder.totalAmount,
    },
  });

  return createdOrder;
}
