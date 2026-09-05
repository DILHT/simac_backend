import { Schema, model, type InferSchemaType } from "mongoose";

const StoreConfigSchema = new Schema(
  {
    freeShippingThreshold: { type: Number, default: 450000, min: 0 },
    standardDeliveryFee: { type: Number, default: 15000, min: 0 },
    currency: { type: String, default: "MWK", uppercase: true, trim: true },
    storeName: { type: String, default: "SIMAC Store", trim: true },
    _id: { type: String, default: "singleton" },
  },
  { timestamps: true, versionKey: false, _id: false },
);

export type StoreConfig = InferSchemaType<typeof StoreConfigSchema>;

export const StoreConfigModel = model<StoreConfig>(
  "StoreConfig",
  StoreConfigSchema,
);
