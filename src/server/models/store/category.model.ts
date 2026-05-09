import { Schema, model, type InferSchemaType, type Types } from "mongoose";

const CategorySchema = new Schema(
  {
    name: {
      type: String,
      required: [true, "Category name is required"],
      trim: true,
    },
    slug: {
      type: String,
      required: [true, "Category slug is required"],
      trim: true,
      lowercase: true,
      unique: true,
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
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Category creator is required"],
    },
  },
  { timestamps: true, versionKey: false },
);

export type Category = InferSchemaType<typeof CategorySchema> & {
  _id: Types.ObjectId;
};

export const CategoryModel = model("Category", CategorySchema);
