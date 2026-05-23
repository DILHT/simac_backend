import { Schema, model, type InferSchemaType, type Types } from "mongoose";

export const ProductImageSchema = new Schema(
  {
    url: {
      type: String,
      required: [true, "Image URL is required"],
      trim: true,
    },
    isPrimary: {
      type: Boolean,
      default: false,
    },
    alt: {
      type: String,
      trim: true,
      default: null,
    },
  },
  { _id: false },
);

const ProductSchema = new Schema(
  {
    name: {
      type: String,
      required: [true, "Product name is required"],
      trim: true,
      minlength: [2, "Product name must be at least 2 characters"],
      maxlength: [200, "Product name cannot exceed 200 characters"],
      index: true,
    },
    slug: {
      type: String,
      required: [true, "Product slug is required"],
      trim: true,
      lowercase: true,
      unique: true,
      index: true,
    },
    sku: {
      type: String,
      required: [true, "Product SKU is required"],
      trim: true,
      uppercase: true,
      unique: true,
      index: true,
    },
    description: {
      type: String,
      required: [true, "Product description is required"],
      trim: true,
      minlength: [10, "Product description must be at least 10 characters"],
      maxlength: [300, "Product description cannot exceed 300 characters"],
    },

    images: {
      type: [ProductImageSchema],
      default: [],
      validate: {
        validator: (images: { url: string }[]) => images.length <= 20,
        message: "A product cannot have more than 20 images",
      },
    },
    categories: [
      {
        type: Schema.Types.ObjectId,
        ref: "Category",
      },
    ],
    tags: {
      type: [String],
      default: [],
    },
    price: {
      type: Number,
      required: [true, "Product price is required"],
      min: [0, "Product price cannot be negative"],
    },
    costPrice: {
      type: Number,
      default: null,
      min: [0, "Cost price cannot be negative"],
    },
    currency: {
      type: String,
      trim: true,
      uppercase: true,
      default: "MWK",
    },
    stockQty: {
      type: Number,
      default: 0,
      min: [0, "Stock quantity cannot be negative"],
    },
    lowStockThreshold: {
      type: Number,
      default: 5,
      min: [0, "Low stock threshold cannot be negative"],
    },
    trackStock: {
      type: Boolean,
      default: true,
    },
    isFeatured: {
      type: Boolean,
      default: false,
    },
    avgRating: {
      type: Number,
      default: 0,
      min: [0, "Average rating cannot be negative"],
      max: [5, "Average rating cannot exceed 5"],
    },
    totalReviews: {
      type: Number,
      default: 0,
      min: [0, "Total reviews cannot be negative"],
    },
    status: {
      type: String,
      enum: {
        values: ["draft", "active", "archived"],
        message: "Status must be draft, active, or archived",
      },
      default: "draft",
      index: true,
    },

    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Product creator is required"],
    },
  },
  { timestamps: true, versionKey: false },
);

ProductSchema.index({ name: "text", description: "text", tags: "text" });
ProductSchema.index({ status: 1, isFeatured: 1 });
ProductSchema.index({ stockQty: 1 });

export type Product = InferSchemaType<typeof ProductSchema> & {
  _id: Types.ObjectId;
};

export const ProductModel = model("Product", ProductSchema);
