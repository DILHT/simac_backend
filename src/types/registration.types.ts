import type { Types } from "mongoose";

export const REGISTRATION_STATUSES = [
  "pending",
  "confirmed",
  "cancelled",
] as const;
export type RegistrationStatus = (typeof REGISTRATION_STATUSES)[number];

/**
 * Statuses that occupy a seat. Single source of truth for two things that MUST
 * agree: the partial unique index (one active registration per person per
 * event) and the capacity count. A cancelled registration is in neither.
 *
 * Adding a status above is a decision about this list too.
 */
export const ACTIVE_REGISTRATION_STATUSES = ["pending", "confirmed"] as const;
export type ActiveRegistrationStatus =
  (typeof ACTIVE_REGISTRATION_STATUSES)[number];

/** "n_a" == the event is free, so payment does not apply. */
export const PAYMENT_STATUSES = ["unpaid", "paid", "n_a"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export interface IRegistration {
  _id: Types.ObjectId;
  event: Types.ObjectId;
  name: string;
  email: string;
  /** PII — select:false on the model, so absent unless explicitly requested. */
  phone?: string | null;
  /**
   * Snapshot of the event price at the moment of registration, in integer
   * MINOR units. Snapshotted so a later price change never rewrites history.
   */
  amount: number;
  currency: string;
  status: RegistrationStatus;
  paymentStatus: PaymentStatus;
  /**
   * INERT. Reserved for the payment integration (PayChangu transaction id).
   * Nothing in this codebase writes it yet.
   */
  paymentRef?: string | null;
  /** PII — select:false on the model. */
  ipAddress?: string | null;
  createdAt: Date;
  updatedAt: Date;
}
