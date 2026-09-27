import { Schema, model, type InferSchemaType, type Types } from "mongoose";

const ShippingAddressSchema = new Schema(
  {
    line1: {
      type: String,
      required: [true, "Address line 1 is required"],
      trim: true,
    },
    line2: {
      type: String,
      trim: true,
      default: null,
    },
    city: {
      type: String,
      required: [true, "City is required"],
      trim: true,
    },
    state: {
      type: String,
      trim: true,
      default: null,
    },
    country: {
      type: String,
      required: [true, "Country is required"],
      trim: true,
    },
    postalCode: {
      type: String,
      trim: true,
      default: null,
    },
  },
  { _id: false },
);

const OrderItemSchema = new Schema(
  {
    product: {
      type: Schema.Types.ObjectId,
      ref: "Product",
      required: [true, "Product is required"],
    },
    productName: {
      type: String,
      required: [true, "Product name is required"],
      trim: true,
    },
    sku: {
      type: String,
      required: [true, "Product SKU is required"],
      trim: true,
    },
    image: {
      type: String,
      default: null,
    },
    unitPrice: {
      type: Number,
      required: [true, "Unit price is required"],
      min: [0, "Unit price cannot be negative"],
    },
    discountAmount: {
      type: Number,
      default: 0,
      min: [0, "Discount amount cannot be negative"],
    },
    finalUnitPrice: {
      type: Number,
      required: [true, "Final unit price is required"],
      min: [0, "Final unit price cannot be negative"],
    },
    quantity: {
      type: Number,
      required: [true, "Quantity is required"],
      min: [1, "Quantity must be at least 1"],
    },
    subtotal: {
      type: Number,
      required: [true, "Subtotal is required"],
      min: [0, "Subtotal cannot be negative"],
    },
  },
  { _id: false },
);

const OrderSchema = new Schema(
  {
    orderNumber: {
      type: String,
      required: [true, "Order number is required"],
      unique: true,
      trim: true,
      index: true,
    },
    customerName: {
      type: String,
      required: [true, "Customer name is required"],
      trim: true,
    },
    customerEmail: {
      type: String,
      required: [true, "Customer email is required"],
      trim: true,
      lowercase: true,
      index: true,
    },
    customerPhone: {
      type: String,
      required: [true, "Customer phone is required"],
      trim: true,
    },
    shippingAddress: {
      type: ShippingAddressSchema,
      required: [true, "Shipping address is required"],
    },
    items: {
      type: [OrderItemSchema],
      required: [true, "Order items are required"],
      validate: {
        validator: (items: unknown[]) =>
          Array.isArray(items) && items.length > 0,
        message: "Order must contain at least one item",
      },
    },
    subtotal: {
      type: Number,
      required: [true, "Subtotal is required"],
      min: [0, "Subtotal cannot be negative"],
    },
    discountAmount: {
      type: Number,
      default: 0,
      min: [0, "Discount amount cannot be negative"],
    },
    deliveryFee: {
      type: Number,
      default: 0,
      min: [0, "Delivery fee cannot be negative"],
    },
    totalAmount: {
      type: Number,
      required: [true, "Total amount is required"],
      min: [0, "Total amount cannot be negative"],
    },
    currency: {
      type: String,
      default: "MWK",
      trim: true,
      uppercase: true,
    },
    promotionCode: {
      type: String,
      trim: true,
      default: null,
    },
    paymentStatus: {
      type: String,
      enum: {
        values: ["pending", "paid", "failed"],
        message: "Payment status must be pending, paid, or failed",
      },
      default: "pending",
      index: true,
    },
    orderStatus: {
      type: String,
      enum: {
        values: ["pending", "processing", "completed", "cancelled"],
        message:
          "Order status must be pending, processing, completed, or cancelled",
      },
      default: "pending",
      index: true,
    },
    paymentReference: {
      type: String,
      trim: true,
      default: null,
    },
    notes: {
      type: String,
      trim: true,
      default: null,
    },
    placedAt: {
      type: Date,
      default: Date.now,
    },
    paidAt: {
      type: Date,
      default: null,
    },
    shippedAt: {
      type: Date,
      default: null,
    },
    deliveredAt: {
      type: Date,
      default: null,
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
    cancelledReason: {
      type: String,
      trim: true,
      default: null,
    },
    txRef: {
      type: String,
      trim: true,
      default: null,
    },
    checkoutUrl: {
      type: String,
      trim: true,
      default: null,
    },
    paychanguReference: {
      type: String,
      trim: true,
      default: null,
    },
    verifiedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true, versionKey: false },
);

OrderSchema.index({ customerEmail: 1, createdAt: -1 });
OrderSchema.index({ paymentStatus: 1, createdAt: -1 });
OrderSchema.index({ orderStatus: 1, createdAt: -1 });

/**
 * Unique only across documents that actually hold a txRef.
 *
 * `unique + sparse` does NOT work here: sparse skips documents where the field is
 * MISSING, but `default: null` writes an explicit null, so every row without a
 * txRef collides on the second insert with E11000. A partial index scoped to
 * strings is the supported equivalent — the same approach registration.model.ts
 * uses for its active-status constraint.
 */
OrderSchema.index(
  { txRef: 1 },
  { unique: true, partialFilterExpression: { txRef: { $type: "string" } } },
);

export type Order = InferSchemaType<typeof OrderSchema> & {
  _id: Types.ObjectId;
};

export const OrderModel = model("Order", OrderSchema);
