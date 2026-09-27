import { Schema, model, type InferSchemaType, type Types } from "mongoose";
import { DONATION_CURRENCIES } from "@/types/enums";

const DonationSchema = new Schema(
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
      required: false,
      trim: true,
      default: null,
    },

    currency: {
      type: String,
      required: [true, "Currency is required"],
      uppercase: true,
      trim: true,
      enum: {
        values: DONATION_CURRENCIES,
        message: "Unsupported donation currency",
      },
      default: "MWK",
      index: true,
    },

    // No ceiling and no floor beyond "greater than zero" — the donor decides the
    // amount. The 0.01 minimum only rules out zero/negative rows; it is below the
    // smallest meaningful gift in every supported currency.
    amount: {
      type: Number,
      required: [true, "Donation amount is required"],
      min: [0.01, "Donation amount must be greater than 0"],
    },

    // Donor asked not to be named publicly. Excluded from donor-facing
    // aggregates such as the top-donors leaderboard.
    isAnonymous: {
      type: Boolean,
      default: false,
    },

    paymentMethod: {
      type: String,
      enum: {
        values: ["mobile_money", "bank_transfer", "cash", "card"],
        message: "Invalid payment method",
      },
      default: null,
    },

    provider: {
      type: String,
      enum: {
        values: [
          "airtel_money",
          "mpamba",
          "bank",
          "visa",
          "mastercard",
          "other",
        ],
        message: "Invalid payment provider",
      },
      default: null,
    },
    paymentGateway: {
      type: String,
      trim: true,
      default: "paychangu",
    },

    txRef: {
      type: String,
      trim: true,
      default: null,
    },

    checkoutUrl: {
      type: String,
      trim: true,
      default: null,
    },

    paychanguReference: {
      type: String,
      trim: true,
      default: null,
    },

    // Card payment details (masked — from PayChangu verify response)
    cardNumber: {
      type: String,
      trim: true,
      default: null,
    },
    cardExpiry: {
      type: String,
      trim: true,
      default: null,
    },

    // Bank transfer details (from PayChangu webhook)
    payerBank: {
      type: String,
      trim: true,
      default: null,
    },
    payerAccountNumber: {
      type: String,
      trim: true,
      default: null,
    },
    payerAccountName: {
      type: String,
      trim: true,
      default: null,
    },

    verifiedAt: {
      type: Date,
      default: null,
    },
    purpose: {
      type: String,
      trim: true,
      default: "general",
    },
    notes: {
      type: String,
      trim: true,
      default: null,
    },

    status: {
      type: String,
      enum: {
        values: ["pending", "confirmed", "failed", "rejected", "refunded"],
        message: "Invalid donation status",
      },
      default: "pending",
      index: true,
    },

    processedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true, versionKey: false },
);

/**
 * Unique only across documents that actually hold a txRef.
 *
 * `unique + sparse` does NOT work here: sparse skips documents where the field is
 * MISSING, but `default: null` writes an explicit null, so every row without a
 * txRef collides on the second insert with E11000. A partial index scoped to
 * strings is the supported equivalent — the same approach registration.model.ts
 * uses for its active-status constraint.
 */
DonationSchema.index(
  { txRef: 1 },
  { unique: true, partialFilterExpression: { txRef: { $type: "string" } } },
);

export type Donation = InferSchemaType<typeof DonationSchema> & {
  _id: Types.ObjectId;
};

export const DonationModel = model("Donation", DonationSchema);
