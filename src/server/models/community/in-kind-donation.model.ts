import { Schema, model, type InferSchemaType, type Types } from "mongoose";
import {
  IN_KIND_CATEGORIES,
  IN_KIND_CONDITIONS,
  IN_KIND_HANDOVERS,
  IN_KIND_STATUSES,
} from "@/types/enums";

/**
 * An offer of goods rather than money — instruments, art supplies, books.
 *
 * Deliberately a separate collection from `Donation`: there is no payment, no
 * amount and no currency, the lifecycle is a triage queue rather than a payment
 * reconciliation, and mixing the two would leave every money column empty on
 * half the rows (and every goods column empty on the other half).
 */
const InKindDonationSchema = new Schema(
  {
    // Human-quotable handle for the offer — the donor sees it on submit and the
    // team uses it in email subject lines.
    reference: {
      type: String,
      required: [true, "Reference is required"],
      trim: true,
      unique: true,
      index: true,
    },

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
      index: true,
    },

    phone: {
      type: String,
      required: [true, "Phone number is required"],
      trim: true,
    },

    categories: {
      type: [String],
      required: true,
      validate: {
        validator: (values: string[]) => values.length > 0,
        message: "Select at least one category of items",
      },
      enum: {
        values: IN_KIND_CATEGORIES,
        message: "Invalid item category",
      },
      index: true,
    },

    description: {
      type: String,
      required: [true, "Description of the items is required"],
      trim: true,
      maxlength: [2000, "Description cannot exceed 2000 characters"],
    },

    quantity: {
      type: Number,
      required: [true, "Quantity is required"],
      min: [1, "Quantity must be at least 1"],
      default: 1,
    },

    // Asked up front so the team can triage before contacting the donor.
    condition: {
      type: String,
      required: [true, "Condition is required"],
      enum: {
        values: IN_KIND_CONDITIONS,
        message: "Invalid item condition",
      },
    },

    handover: {
      type: String,
      required: [true, "Handover preference is required"],
      enum: {
        values: IN_KIND_HANDOVERS,
        message: "Invalid handover method",
      },
    },

    status: {
      type: String,
      enum: {
        values: IN_KIND_STATUSES,
        message: "Invalid in-kind donation status",
      },
      default: "pending",
      index: true,
    },

    // Agreed date for the drop-off, collection or shipment.
    scheduledFor: {
      type: Date,
      default: null,
    },

    receivedAt: {
      type: Date,
      default: null,
    },

    // Internal only — never returned to the donor-facing pages.
    notes: {
      type: String,
      trim: true,
      maxlength: [1000, "Notes cannot exceed 1000 characters"],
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

export type InKindDonation = InferSchemaType<typeof InKindDonationSchema> & {
  _id: Types.ObjectId;
};

export const InKindDonationModel = model(
  "InKindDonation",
  InKindDonationSchema,
);
