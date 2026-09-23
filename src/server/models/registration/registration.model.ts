import { Schema, model, type InferSchemaType, type Types } from "mongoose";
import { ACTIVE_REGISTRATION_STATUSES } from "@/types/registration.types";

const RegistrationSchema = new Schema(
  {
    event: {
      type: Schema.Types.ObjectId,
      ref: "Event",
      required: [true, "Event is required"],
      index: true,
    },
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
      select: false, // PII — never returned unless explicitly selected
    },
    amount: {
      // Snapshot of event.price at registration time, in integer MINOR units.
      // Snapshotted deliberately: repricing the event must not retroactively
      // change what an existing registrant owes.
      type: Number,
      default: 0,
      min: [0, "Amount cannot be negative"],
    },
    currency: {
      type: String,
      default: "MWK",
      trim: true,
    },
    status: {
      type: String,
      enum: {
        values: ["pending", "confirmed", "cancelled"],
        message: "Status must be pending, confirmed, or cancelled",
      },
      default: "pending",
      index: true,
    },
    paymentStatus: {
      type: String,
      enum: {
        values: ["unpaid", "paid", "n_a"],
        message: "Payment status must be unpaid, paid, or n_a",
      },
      default: "unpaid",
    },
    paymentRef: {
      // INERT — reserved for the payment integration. Nothing writes this yet.
      type: String,
      default: null,
    },
    ipAddress: {
      type: String,
      default: null,
      select: false, // PII
    },
  },
  { timestamps: true, versionKey: false },
);

/**
 * One ACTIVE registration per person per event. The controller translates the
 * resulting E11000 into a 409.
 *
 * PARTIAL index: the constraint covers only rows whose status is in the active
 * set, so cancelled rows are exempt. Someone who cancels can register again;
 * their cancelled row stays as history rather than blocking them.
 *
 * Written as $in rather than { $ne: "cancelled" } because MongoDB does not
 * accept $ne inside a partialFilterExpression — it rejects the index spec
 * outright. $in over ACTIVE_REGISTRATION_STATUSES is the supported equivalent.
 */
RegistrationSchema.index(
  { event: 1, email: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: [...ACTIVE_REGISTRATION_STATUSES] },
    },
  },
);

/** Admin listing for one event, newest first. */
RegistrationSchema.index({ event: 1, createdAt: -1 });

export type Registration = InferSchemaType<typeof RegistrationSchema> & {
  _id: Types.ObjectId;
};

export const RegistrationModel = model<Registration>(
  "Registration",
  RegistrationSchema,
);
