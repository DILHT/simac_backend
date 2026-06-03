import { Schema, model, type InferSchemaType, type Types } from "mongoose";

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
      default: "MWK",
    },

    amount: {
      type: Number,
      required: [true, "Donation amount is required"],
      min: [1, "Donation amount must be greater than 0"],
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
      unique: true,
      sparse: true,
      index: true,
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

export type Donation = InferSchemaType<typeof DonationSchema> & {
  _id: Types.ObjectId;
};

export const DonationModel = model("Donation", DonationSchema);
