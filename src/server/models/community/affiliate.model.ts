import { Schema, model, type InferSchemaType, type Types } from "mongoose";

const AffiliateSchema = new Schema(
  {
    name: {
      type: String,
      required: [true, "Affiliate name is required"],
      trim: true,
    },

    type: {
      type: String,
      required: [true, "Affiliate type is required"],
      trim: true,
    },

    logo: {
      type: String,
      trim: true,
      default: null,
    },

    description: {
      type: String,
      required: [true, "Description is required"],
      trim: true,
    },

    collaboration: {
      type: String,
      required: [true, "Collaboration details are required"],
      trim: true,
    },

    tags: {
      type: [String],
      default: [],
    },

    website: {
      type: String,
      trim: true,
      default: null,
    },

    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: null,
      unique: true,
      sparse: true,
    },

    status: {
      type: String,
      enum: {
        values: ["active", "on_hold", "stopped", "archived"],
        message: "Invalid affiliate status",
      },
      default: "active",
      index: true,
    },

    agreementSummary: {
      type: String,
      trim: true,
      default: null,
    },

    responsibilities: {
      type: String,
      trim: true,
      default: null,
    },

    internalNotes: {
      type: String,
      trim: true,
      default: null,
    },

    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true, versionKey: false },
);

export type Affiliate = InferSchemaType<typeof AffiliateSchema> & {
  _id: Types.ObjectId;
};

export const AffiliateModel = model("Affiliate", AffiliateSchema);
