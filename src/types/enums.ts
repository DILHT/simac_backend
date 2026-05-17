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

export type AffiliateStatus = "active" | "on_hold" | "stopped" | "archived";

export type VolunteerStatus =
  | "pending"
  | "under_review"
  | "approved"
  | "active"
  | "rejected"
  | "inactive";
