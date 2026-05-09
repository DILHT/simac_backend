import { Schema, model, type InferSchemaType, type Types } from "mongoose";

const ActivityLogSchema = new Schema(
  {
    actor: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    actorName: {
      type: String,
      trim: true,
      default: null,
    },
    actorRole: {
      type: String,
      trim: true,
      default: null,
    },
    action: {
      type: String,
      required: [true, "Activity action is required"],
      trim: true,
      index: true,
    },
    resource: {
      type: String,
      required: [true, "Activity resource is required"],
      trim: true,
      index: true,
    },
    resourceId: {
      type: Schema.Types.ObjectId,
      default: null,
      index: true,
    },
    description: {
      type: String,
      required: [true, "Activity description is required"],
      trim: true,
    },
    metadata: {
      type: Schema.Types.Mixed,
      default: {},
    },
    ipAddress: {
      type: String,
      trim: true,
      default: null,
    },
    userAgent: {
      type: String,
      trim: true,
      default: null,
    },
    success: {
      type: Boolean,
      default: true,
    },
    statusCode: {
      type: Number,
      default: null,
    },
    errorMessage: {
      type: String,
      trim: true,
      default: null,
    },
  },
  { timestamps: true, versionKey: false },
);

ActivityLogSchema.index({ createdAt: -1 });
ActivityLogSchema.index({ actor: 1, createdAt: -1 });
ActivityLogSchema.index({ resource: 1, action: 1 });

export type ActivityLog = InferSchemaType<typeof ActivityLogSchema> & {
  _id: Types.ObjectId;
};

export const ActivityLogModel = model("ActivityLog", ActivityLogSchema);
