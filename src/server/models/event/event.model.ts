import { Schema, model, type InferSchemaType, type Types } from "mongoose";

const EventSchema = new Schema(
  {
    title: {
      type: String,
      required: [true, "Title is required"],
      trim: true,
      maxlength: [200, "Title cannot exceed 200 characters"],
    },
    slug: {
      type: String,
      required: true,
      // `unique` already creates the index; adding `index: true` as well makes
      // mongoose warn about a duplicate schema index.
      unique: true,
      lowercase: true,
      trim: true,
    },
    description: {
      type: String,
      required: [true, "Description is required"],
    },
    coverImage: {
      url: { type: String },
      publicId: { type: String },
      alt: { type: String },
    },
    video: {
      // Canonical YouTube watch URL, normalised + host-checked on save.
      type: String,
      default: null,
    },
    category: {
      // Free text by design — the admin coins new categories without a deploy.
      // EVENT_CATEGORY_SUGGESTIONS in types feeds the UI picker only.
      type: String,
      required: [true, "Category is required"],
      trim: true,
      maxlength: [60, "Category cannot exceed 60 characters"],
      index: true,
    },
    startDate: {
      type: Date,
      required: [true, "Start date is required"],
      index: true,
    },
    endDate: {
      type: Date,
      default: null,
    },
    location: {
      type: String,
      required: [true, "Location is required"],
      trim: true,
      maxlength: [200, "Location cannot exceed 200 characters"],
    },
    pricingType: {
      type: String,
      enum: {
        values: ["free", "paid"],
        message: "Pricing type must be free or paid",
      },
      default: "free",
    },
    price: {
      // INTEGER MINOR UNITS (tambala / cents). 2500 === MWK 25.00.
      // Never store a float — binary floats cannot represent money exactly.
      type: Number,
      default: 0,
      min: [0, "Price cannot be negative"],
      validate: {
        validator: (v: number) => Number.isInteger(v),
        message:
          "Price must be a whole number in minor units (tambala/cents), not a decimal",
      },
    },
    currency: {
      type: String,
      enum: {
        values: ["MWK", "USD"],
        message: "Currency must be MWK or USD",
      },
      default: "MWK",
    },
    capacity: {
      // null === unlimited.
      type: Number,
      default: null,
      min: [1, "Capacity must be at least 1"],
      validate: {
        validator: (v: number | null) => v === null || Number.isInteger(v),
        message: "Capacity must be a whole number, or null for unlimited",
      },
    },
    status: {
      type: String,
      enum: {
        values: ["draft", "published", "archived", "cancelled"],
        message: "Status must be draft, published, archived, or cancelled",
      },
      default: "draft",
      index: true,
    },
    featured: {
      type: Boolean,
      default: false,
      index: true,
    },
    author: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    views: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true, versionKey: false },
);

/**
 * Pricing invariant, enforced at the data layer so it holds even if a caller
 * bypasses the zod schema:
 *   free → price is forced to 0 (a stale price can never linger and be charged)
 *   paid → price must be a positive integer
 *
 * Runs on doc.save() and doc.validate(). It does NOT run on findOneAndUpdate /
 * updateOne — the controllers deliberately load-then-save so this always fires.
 */
interface PricingInvariant {
  pricingType: string;
  price: number;
  invalidate(path: string, message: string): void;
}

EventSchema.pre("validate", function () {
  const doc = this as unknown as PricingInvariant;

  if (doc.pricingType === "free") {
    doc.price = 0;
  } else if (doc.pricingType === "paid") {
    if (!Number.isInteger(doc.price) || doc.price <= 0) {
      doc.invalidate(
        "price",
        "A paid event must have a price greater than 0 (in minor units)",
      );
    }
  }
});

EventSchema.index({ title: "text", description: "text" });
EventSchema.index({ status: 1, startDate: -1 });
EventSchema.index({ category: 1, status: 1, startDate: -1 });
EventSchema.index({ featured: 1, status: 1, startDate: -1 });

export type Event = InferSchemaType<typeof EventSchema> & {
  _id: Types.ObjectId;
};

export const EventModel = model<Event>("Event", EventSchema);
