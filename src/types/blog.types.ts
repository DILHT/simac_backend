import type { Types } from "mongoose";

/**
 * Blog domain types.
 *
 * Why a separate types file (Tony's convention):
 *   - Enums shared between model, validation, and frontend
 *   - Single source of truth for the BlogStatus union
 */

export const BLOG_STATUSES = ["draft", "published", "archived"] as const;
export type BlogStatus = (typeof BLOG_STATUSES)[number];

export interface IBlogImage {
  url: string;
  publicId: string; // Cloudinary stable id — needed to delete the asset later
  alt?: string;
}

export interface IBlog {
  _id: Types.ObjectId;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  coverImage?: IBlogImage;
  author: Types.ObjectId;
  tags: string[];
  status: BlogStatus;
  views: number;
  publishedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}