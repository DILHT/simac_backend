import type { Types } from "mongoose";

export const NEWS_STATUSES = ["draft", "published", "archived"] as const;
export type NewsStatus = (typeof NEWS_STATUSES)[number];

export const NEWS_CATEGORIES = [
  "announcement",
  "event",
  "press",
  "general",
] as const;
export type NewsCategory = (typeof NEWS_CATEGORIES)[number];

export interface INewsImage {
  url: string;
  publicId: string;
  alt?: string;
}

export interface INews {
  _id: Types.ObjectId;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  coverImage?: INewsImage;
  video?: string | null;
  category: NewsCategory;
  author: Types.ObjectId;
  status: NewsStatus;
  views: number;
  publishedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}