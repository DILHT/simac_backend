// Store
export type ProductStatus = "draft" | "active" | "archived";
export type PromotionType = "percentage" | "fixed" | "free_shipping";
export type InventoryStatus = "in_stock" | "low_stock" | "out_of_stock";
export type OrderStatus = "pending" | "processing" | "completed" | "cancelled";
export type PaymentStatus = "pending" | "paid" | "failed";

// Community
export type DonationStatus =
  | "pending"
  | "confirmed"
  | "failed"
  | "rejected"
  | "refunded";

export type DonationPaymentMethod =
  | "mobile_money"
  | "bank_transfer"
  | "cash"
  | "card";

export type DonationProvider =
  | "airtel_money"
  | "mpamba"
  | "bank"
  | "visa"
  | "mastercard"
  | "other";

/**
 * Currencies a money donation may be charged in.
 *
 * Bounded by the payment gateway, not by preference: PayChangu's
 * initiate-transaction reference documents `currency` as `[ 'MWK', 'USD' ]`
 * only. The donation redesign also asked for GBP and EUR — those are
 * deliberately absent, because a donation created in a currency PayChangu
 * cannot charge fails at checkout with an opaque gateway error instead of a
 * clear rejection here. Add them once a gateway supports them.
 *
 * @see https://developer.paychangu.com/reference/initiate-transaction
 */
export const DONATION_CURRENCIES = ["MWK", "USD"] as const;
export type DonationCurrency = (typeof DONATION_CURRENCIES)[number];

// In-kind (goods & items) donations — a pledge of goods, never a payment.
export const IN_KIND_CATEGORIES = [
  "music_instruments",
  "art_supplies",
  "books_learning",
  "other",
] as const;
export type InKindCategory = (typeof IN_KIND_CATEGORIES)[number];

export const IN_KIND_CONDITIONS = [
  "new",
  "like_new",
  "good",
  "used",
  "needs_repair",
] as const;
export type InKindCondition = (typeof IN_KIND_CONDITIONS)[number];

export const IN_KIND_HANDOVERS = [
  "drop_off",
  "collection",
  "ship",
  "unsure",
] as const;
export type InKindHandover = (typeof IN_KIND_HANDOVERS)[number];

export const IN_KIND_STATUSES = [
  "pending",
  "acknowledged",
  "scheduled",
  "received",
  "declined",
  "cancelled",
] as const;
export type InKindDonationStatus = (typeof IN_KIND_STATUSES)[number];

export type AffiliateStatus = "active" | "on_hold" | "stopped" | "archived";

export type VolunteerStatus =
  | "pending"
  | "under_review"
  | "approved"
  | "active"
  | "rejected"
  | "inactive";
