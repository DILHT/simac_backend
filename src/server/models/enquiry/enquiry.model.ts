import { Schema, model, type InferSchemaType, type Types } from "mongoose";

const EnquirySchema = new Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
      maxlength: [120, "Name cannot exceed 120 characters"],
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      trim: true,
      lowercase: true,
      index: true,
    },
    phone: {
      type: String,
      trim: true,
      default: null,
    },
    subject: {
      type: String,
      required: [true, "Subject is required"],
      trim: true,
      maxlength: [200, "Subject cannot exceed 200 characters"],
    },
    message: {
      type: String,
      required: [true, "Message is required"],
      trim: true,
      maxlength: [5000, "Message cannot exceed 5000 characters"],
    },
    status: {
      type: String,
      enum: {
        values: ["new", "read", "responded", "closed"],
        message: "Invalid enquiry status",
      },
      default: "new",
      index: true,
    },
    respondedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    respondedAt: {
      type: Date,
      default: null,
    },
    adminNotes: {
      type: String,
      trim: true,
      maxlength: [2000, "Notes cannot exceed 2000 characters"],
      default: "",
    },
    ipAddress: {
      type: String,
      default: null,
      select: false, // mildly sensitive — don't return by default
    },
  },
  { timestamps: true, versionKey: false },
);

// Admin inbox: newest first, filterable by status
EnquirySchema.index({ status: 1, createdAt: -1 });
EnquirySchema.index({ createdAt: -1 });

export type Enquiry = InferSchemaType<typeof EnquirySchema> & {
  _id: Types.ObjectId;
};

export const EnquiryModel = model<Enquiry>("Enquiry", EnquirySchema);