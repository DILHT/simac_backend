import { Schema, model, type InferSchemaType, type Types } from "mongoose";

const GallerySchema = new Schema(
  {
    title: {
      type: String,
      required: [true, "Title is required"],
      trim: true,
      maxlength: [150, "Title cannot exceed 150 characters"],
    },
    caption: {
      type: String,
      trim: true,
      maxlength: [500, "Caption cannot exceed 500 characters"],
      default: "",
    },
    image: {
      url: { type: String, required: true },
      publicId: { type: String, required: true },
      width: { type: Number },
      height: { type: Number },
    },
    album: {
      type: String,
      trim: true,
      default: null,
      index: true,
    },
    category: {
      type: String,
      enum: {
        values: ["event", "program", "community", "facility", "general"],
        message: "Invalid gallery category",
      },
      default: "general",
      index: true,
    },
    isPublished: {
      type: Boolean,
      default: true, // gallery images are usually published immediately
      index: true,
    },
    uploadedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    order: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true, versionKey: false },
);

// Public browse: published images, grouped by album, ordered
GallerySchema.index({ isPublished: 1, album: 1, order: 1, createdAt: -1 });
GallerySchema.index({ isPublished: 1, category: 1, createdAt: -1 });

export type Gallery = InferSchemaType<typeof GallerySchema> & {
  _id: Types.ObjectId;
};

export const GalleryModel = model<Gallery>("Gallery", GallerySchema);