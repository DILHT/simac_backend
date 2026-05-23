import { Schema, model, type InferSchemaType, type Types } from "mongoose";

const PromotionSchema = new Schema(
  {
    title: {
      type: String,
      required: [true, "Promotion title is required"],
      trim: true,
      maxlength: [160, "Promotion title cannot exceed 160 characters"],
    },
    code: {
      type: String,
      required: [true, "Promotion code is required"],
      trim: true,
      uppercase: true,
      unique: true,
      index: true,
    },
    type: {
      type: String,
      required: [true, "Promotion type is required"],
      enum: {
        values: ["percentage", "fixed", "free_shipping"],
        message: "Promotion type must be percentage, fixed, or free_shipping",
      },
    },
    value: {
      type: Number,
      required: [true, "Promotion value is required"],
      min: [0, "Promotion value cannot be negative"],
    },
    minOrderAmount: {
      type: Number,
      default: 0,
      min: [0, "Minimum order amount cannot be negative"],
    },
    maxDiscountAmount: {
      type: Number,
      default: null,
      min: [0, "Maximum discount amount cannot be negative"],
    },
    appliesToAllProducts: {
      type: Boolean,
      default: false,
    },
    products: [
      {
        type: Schema.Types.ObjectId,
        ref: "Product",
      },
    ],
    categories: [
      {
        type: Schema.Types.ObjectId,
        ref: "Category",
      },
    ],
    isActive: {
      type: Boolean,
      default: true,
    },
    startDate: {
      type: Date,
      required: [true, "Start date is required"],
    },
    endDate: {
      type: Date,
      required: [true, "End date is required"],
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Promotion creator is required"],
    },
    usedCount: {
      type: Number,
      default: 0,
      min: [0, "Used count cannot be negative"],
    },
  },
  { timestamps: true, versionKey: false },
);

PromotionSchema.index({ isActive: 1, startDate: 1, endDate: 1 });

export type Promotion = InferSchemaType<typeof PromotionSchema> & {
  _id: Types.ObjectId;
};

export const PromotionModel = model("Promotion", PromotionSchema);
