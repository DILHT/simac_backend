import type { Types } from "mongoose";

export interface ISocialLinks {
  facebook?: string;
  twitter?: string;
  instagram?: string;
  linkedin?: string;
  youtube?: string;
  tiktok?: string;
}

export interface ISettings {
  _id: Types.ObjectId;
  siteName: string;
  tagline?: string;
  contactEmail?: string;
  contactPhone?: string;
  address?: string;
  aboutShort?: string;
  socialLinks: ISocialLinks;
  logo?: {
    url: string;
    publicId: string;
  };
  maintenanceMode: boolean;
  // Flexible escape hatch: arbitrary key-value pairs SIMAC can add anytime
  custom: Record<string, string>;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}