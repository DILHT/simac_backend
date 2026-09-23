import { ApiError } from "@/server/utils/ApiError";
import type { PaymentStatus } from "@/types/registration.types";

/**
 * The slice of an Event that registration cares about. Declared structurally
 * rather than importing the mongoose doc type so these stay pure functions,
 * unit-testable without a database.
 */
export interface RegistrableEvent {
  status: string;
  startDate: Date;
  pricingType: string;
  price: number;
  currency: string;
  capacity?: number | null;
}

/**
 * Gate a registration attempt on the event's own state.
 * Throws ApiError; returns void when registration is permitted.
 *
 * "cancelled" is checked before the generic published check so the caller gets
 * the specific reason rather than a vague "not open".
 */
export const assertEventOpenForRegistration = (
  event: RegistrableEvent,
  now: Date = new Date(),
): void => {
  if (event.status === "cancelled") {
    throw new ApiError(400, "This event has been cancelled.");
  }
  if (event.status !== "published") {
    throw new ApiError(400, "This event is not open for registration.");
  }
  if (event.startDate.getTime() < now.getTime()) {
    throw new ApiError(400, "Event has passed.");
  }
};

/**
 * Capacity gate. `capacity == null` means unlimited.
 *
 * NOTE: the caller counts existing registrations separately, so this is a
 * check-then-act sequence, not an atomic reservation. See the comment in
 * createRegistration.
 */
export const assertCapacityAvailable = (
  capacity: number | null | undefined,
  taken: number,
): void => {
  if (capacity == null) return;
  if (taken >= capacity) {
    throw new ApiError(409, "This event is full.");
  }
};

export interface PaymentSnapshot {
  amount: number;
  currency: string;
  paymentStatus: PaymentStatus;
}

/**
 * Freeze the money terms at registration time. A free event records "n_a" so
 * it never shows up in an unpaid-invoices query later.
 */
export const resolvePaymentSnapshot = (
  event: RegistrableEvent,
): PaymentSnapshot => {
  const isFree = event.pricingType === "free";
  return {
    amount: isFree ? 0 : event.price,
    currency: event.currency,
    paymentStatus: isFree ? "n_a" : "unpaid",
  };
};

/** True for a MongoDB duplicate-key error (E11000). */
export const isDuplicateKeyError = (err: unknown): boolean =>
  typeof err === "object" &&
  err !== null &&
  "code" in err &&
  (err as { code?: unknown }).code === 11000;
