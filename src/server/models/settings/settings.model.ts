import { Schema, model, type InferSchemaType, type Types } from "mongoose";

const SettingsSchema = new Schema(
  {
    siteName: {
      type: String,
      required: true,
      trim: true,
      default: "SIMAC",
      maxlength: [120, "Site name cannot exceed 120 characters"],
    },
    tagline: { type: String, trim: true, default: "", maxlength: 200 },
    contactEmail: { type: String, trim: true, lowercase: true, default: "" },
    contactPhone: { type: String, trim: true, default: "" },
    address: { type: String, trim: true, default: "", maxlength: 300 },
    aboutShort: { type: String, trim: true, default: "", maxlength: 1000 },
    socialLinks: {
      facebook: { type: String, trim: true, default: "" },
      twitter: { type: String, trim: true, default: "" },
      instagram: { type: String, trim: true, default: "" },
      linkedin: { type: String, trim: true, default: "" },
      youtube: { type: String, trim: true, default: "" },
      tiktok: { type: String, trim: true, default: "" },
    },
    logo: {
      url: { type: String },
      publicId: { type: String },
    },
    maintenanceMode: { type: Boolean, default: false },
    // Mongoose Map gives us a flexible string→string store with proper typing
    custom: {
      type: Map,
      of: String,
      default: {},
    },
    updatedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true, versionKey: false },
);

export type Settings = InferSchemaType<typeof SettingsSchema> & {
  _id: Types.ObjectId;
};

export const SettingsModel = model<Settings>("Settings", SettingsSchema);