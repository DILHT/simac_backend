import { Schema, model, type InferSchemaType, type Types } from "mongoose";

const PermissionSchema = new Schema(
  {
    key: {
      type: String,
      required: [true, "Permission key is required"],
      trim: true,
      uppercase: true,
      unique: true,
      index: true,
    },
    label: {
      type: String,
      required: [true, "Permission label is required"],
      trim: true,
    },
    resource: {
      type: String,
      required: [true, "Permission resource is required"],
      trim: true,
      index: true,
    },
    description: {
      type: String,
      trim: true,
      default: null,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true, versionKey: false },
);

export type Permission = InferSchemaType<typeof PermissionSchema> & {
  _id: Types.ObjectId;
};

export const PermissionModel = model("Permission", PermissionSchema);
