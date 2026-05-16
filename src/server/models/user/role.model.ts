import { Schema, model, type InferSchemaType, type Types } from "mongoose";

const RoleSchema = new Schema(
  {
    name: {
      type: String,
      required: [true, "Role name is required"],
      trim: true,
      unique: true,
      index: true,
    },
    description: {
      type: String,
      trim: true,
      default: null,
    },
    permissions: [
      {
        type: Schema.Types.ObjectId,
        ref: "Permission",
      },
    ],
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true, versionKey: false },
);

export type Role = InferSchemaType<typeof RoleSchema> & {
  _id: Types.ObjectId;
};

export const RoleModel = model("Role", RoleSchema);
