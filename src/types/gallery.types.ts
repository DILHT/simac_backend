import type { Types } from "mongoose";

export const GALLERY_CATEGORIES = [
  "event",
  "program",
  "community",
  "facility",
  "general",
] as const;
export type GalleryCategory = (typeof GALLERY_CATEGORIES)[number];

export interface IGalleryImage {
  _id: Types.ObjectId;
  title: string;
  caption?: string;
  image: {
    url: string;
    publicId: string;
    width?: number;
    height?: number;
  };
  album?: string; // optional grouping, e.g. "Annual Gala 2026"
  category: GalleryCategory;
  isPublished: boolean;
  uploadedBy: Types.ObjectId;
  order: number; // for manual sorting within an album
  createdAt: Date;
  updatedAt: Date;
}