import { Schema, model, type InferSchemaType, type Types } from "mongoose";

const BlogSchema = new Schema(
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
    author: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    tags: {
      type: [String],
      default: [],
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
    views: {
      type: Number,
      default: 0,
      min: 0,
    },
    publishedAt: {
      type: Date,
      default: null,
      index: true,
    },
  },
  { timestamps: true, versionKey: false },
);

// Full-text search across title, content, tags
BlogSchema.index({ title: "text", content: "text", tags: "text" });

// Admin query: "drafts by author, newest first"
BlogSchema.index({ author: 1, status: 1, createdAt: -1 });

// Public query: "published, newest published first"
BlogSchema.index({ status: 1, publishedAt: -1 });

export type Blog = InferSchemaType<typeof BlogSchema> & {
  _id: Types.ObjectId;
};

export const BlogModel = model<Blog>("Blog", BlogSchema);