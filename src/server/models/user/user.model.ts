import { Schema, model, type InferSchemaType, type Types } from "mongoose";

const UserSchema = new Schema(
  {
    firstName: {
      type: String,
      required: [true, "First name is required"],
      trim: true,
    },
    lastName: {
      type: String,
      required: [true, "Last name is required"],
      trim: true,
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      trim: true,
      lowercase: true,
      index: true,
    },
    password: {
      type: String,
      default: null,
      select: false,
    },
    role: {
      type: String,
      required: [true, "Role is required"],
      enum: {
        values: ["admin", "manager", "staff", "customer", "student"],
        message: "Role must be admin, manager, staff, or customer",
      },
      index: true,
    },
    phone: {
      type: String,
      trim: true,
      default: null,
    },
    avatar: {
      type: String,
      trim: true,
      default: null,
    },
    status: {
      type: String,
      enum: {
        values: ["pending", "active", "suspended"],
        message: "Status must be pending, active, or suspended",
      },
      default: "pending",
      index: true,
    },
    isActive: {
      type: Boolean,
      default: false,
    },
    passwordChangedAt: {
      type: Date,
      default: null,
      select: false,
    },
  },
  { timestamps: true, versionKey: false },
);

UserSchema.index({ role: 1, status: 1 });

export type User = InferSchemaType<typeof UserSchema> & {
  _id: Types.ObjectId;
};

export const UserModel = model("User", UserSchema);
