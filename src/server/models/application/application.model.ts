import { Schema, model, type InferSchemaType, type Types } from "mongoose";

const ApplicationSchema = new Schema(
  {
    programType: {
      type: String,
      required: [true, "Program type is required"],
      enum: {
        values: ["music", "arts_culture"],
        message: "Program type must be music or arts_culture",
      },
      index: true,
    },

    status: {
      type: String,
      required: [true, "Status is required"],
      enum: {
        values: ["pending", "under_review", "on_hold", "approved", "rejected"],
        message: "Invalid application status",
      },
      default: "pending",
      index: true,
    },

    firstName: {
      type: String,
      required: [true, "First name is required"],
      trim: true,
      minlength: [2, "First name must be at least 2 characters"],
    },

    lastName: {
      type: String,
      required: [true, "Last name is required"],
      trim: true,
      minlength: [2, "Last name must be at least 2 characters"],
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
      required: [true, "Phone number is required"],
      trim: true,
      index: true,
    },

    dateOfBirth: {
      type: Date,
      required: [true, "Date of birth is required"],
    },

    gender: {
      type: String,
      required: [true, "Gender is required"],
      enum: {
        values: ["male", "female"],
        message: "Gender must be male or female",
      },
    },

    city: {
      type: String,
      trim: true,
      default: null,
    },

    // Music
    primaryInstrument: {
      type: String,
      trim: true,
      default: null,
    },

    skillLevel: {
      type: String,
      enum: {
        values: ["beginner", "intermediate", "advanced"],
        message: "Invalid skill level",
      },
      default: null,
    },

    ownInstrument: {
      type: String,
      enum: {
        values: ["yes", "no"],
        message: "Own instrument must be yes or no",
      },
      default: null,
    },

    preferredTrack: {
      type: String,
      enum: {
        values: ["performance", "production", "theory", "composition"],
        message: "Invalid preferred track",
      },
      default: null,
    },

    motivation: {
      type: String,
      trim: true,
      default: null,
    },

    // Arts & culture
    coursePreference: {
      type: String,
      enum: {
        values: ["dance", "visual_arts", "textile"],
        message: "Invalid course preference",
      },
      default: null,
    },

    primaryInterest: {
      type: [String],
      enum: {
        values: ["performing", "teaching", "exhibiting"],
        message: "Invalid primary interest",
      },
      default: [],
    },

    experience: {
      type: String,
      trim: true,
      default: null,
    },

    reviewNotes: {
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

    studentUserId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    accountCreatedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true, versionKey: false },
);

ApplicationSchema.index({ programType: 1, status: 1, createdAt: -1 });
ApplicationSchema.index({ email: 1, programType: 1 });
/**
 * One application per linked student account.
 *
 * Partial, not sparse: studentUserId defaults to null, and sparse only skips
 * MISSING fields — an explicit null still indexes, so the second unapproved
 * application would collide with E11000.
 */
ApplicationSchema.index(
  { studentUserId: 1 },
  { unique: true, partialFilterExpression: { studentUserId: { $type: "objectId" } } },
);
ApplicationSchema.index({
  firstName: "text",
  lastName: "text",
  email: "text",
  phone: "text",
  city: "text",
});

export type Application = InferSchemaType<typeof ApplicationSchema> & {
  _id: Types.ObjectId;
};

export const ApplicationModel = model("Application", ApplicationSchema);
