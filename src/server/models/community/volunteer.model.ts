import { Schema, model, type InferSchemaType, type Types } from "mongoose";

const VolunteerSchema = new Schema(
  {
    fullName: {
      type: String,
      required: [true, "Full name is required"],
      trim: true,
    },

    email: {
      type: String,
      required: [true, "Email is required"],
      trim: true,
      lowercase: true,
    },

    phone: {
      type: String,
      required: [true, "Phone number is required"],
      trim: true,
    },

    areaOfExpertise: {
      type: String,
      required: [true, "Area of expertise is required"],
      trim: true,
    },

    reason: {
      type: String,
      required: [true, "Reason is required"],
      trim: true,
    },

    availability: {
      type: String,
      trim: true,
      default: null,
    },

    skills: {
      type: [String],
      default: [],
    },

    status: {
      type: String,
      enum: {
        values: [
          "pending",
          "under_review",
          "approved",
          "active",
          "rejected",
          "inactive",
        ],
        message: "Invalid volunteer status",
      },
      default: "pending",
      index: true,
    },

    notes: {
      type: String,
      trim: true,
      default: null,
    },

    assignedArea: {
      type: String,
      trim: true,
      default: null,
    },

    reviewedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    reviewedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true, versionKey: false },
);

export type Volunteer = InferSchemaType<typeof VolunteerSchema> & {
  _id: Types.ObjectId;
};

export const VolunteerModel = model("Volunteer", VolunteerSchema);
