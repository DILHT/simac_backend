import type { Types } from "mongoose";

export const EVENT_STATUSES = [
  "draft",
  "published",
  "archived",
  "cancelled",
] as const;
export type EventStatus = (typeof EVENT_STATUSES)[number];

export const PRICING_TYPES = ["free", "paid"] as const;
export type PricingType = (typeof PRICING_TYPES)[number];

export const CURRENCIES = ["MWK", "USD"] as const;
export type Currency = (typeof CURRENCIES)[number];

export const EVENT_TIMEFRAMES = ["upcoming", "past", "all"] as const;
export type EventTimeframe = (typeof EVENT_TIMEFRAMES)[number];

/**
 * Suggestions only — `category` is a free-text string on the model, so the
 * admin UI can offer these as quick picks without the API rejecting a new one.
 */
export const EVENT_CATEGORY_SUGGESTIONS = [
  "Workshop",
  "Summit",
  "Concert",
  "Community",
  "Masterclass",
  "General",
] as const;
export type EventCategorySuggestion =
  (typeof EVENT_CATEGORY_SUGGESTIONS)[number];

export interface IEventImage {
  url: string;
  publicId: string;
  alt?: string;
}

export interface IEvent {
  _id: Types.ObjectId;
  title: string;
  slug: string;
  description: string;
  coverImage?: IEventImage;
  video?: string | null;
  category: string;
  startDate: Date;
  endDate?: Date | null;
  location: string;
  pricingType: PricingType;
  /** Integer MINOR units (tambala / cents). 2500 === MWK 25.00. Never a float. */
  price: number;
  currency: Currency;
  /** null === unlimited. */
  capacity?: number | null;
  status: EventStatus;
  featured: boolean;
  author: Types.ObjectId;
  views: number;
  createdAt: Date;
  updatedAt: Date;
}
