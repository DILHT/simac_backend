import { Schema, model, type InferSchemaType, type Types } from "mongoose";

const NewsSchema = new Schema(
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
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    excerpt: {
      type: String,
      trim: true,
      maxlength: [500, "Excerpt cannot exceed 500 characters"],
      default: "",
    },
    content: {
      type: String,
      required: [true, "Content is required"],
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
      type: String,
      enum: {
        values: ["announcement", "event", "press", "general"],
        message: "Category must be announcement, event, press, or general",
      },
      default: "general",
      index: true,
    },
    author: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: {
        values: ["draft", "published", "archived"],
        message: "Status must be draft, published, or archived",
      },
      default: "draft",
      index: true,
    },
    views: { type: Number, default: 0, min: 0 },
    publishedAt: { type: Date, default: null, index: true },
  },
  { timestamps: true, versionKey: false },
);

NewsSchema.index({ title: "text", content: "text" });
NewsSchema.index({ status: 1, publishedAt: -1 });
NewsSchema.index({ category: 1, status: 1, publishedAt: -1 });

export type News = InferSchemaType<typeof NewsSchema> & {
  _id: Types.ObjectId;
};

export const NewsModel = model<News>("News", NewsSchema);