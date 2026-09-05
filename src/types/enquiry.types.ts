import type { Types } from "mongoose";

export const ENQUIRY_STATUSES = [
  "new",
  "read",
  "responded",
  "closed",
] as const;
export type EnquiryStatus = (typeof ENQUIRY_STATUSES)[number];

export interface IEnquiry {
  _id: Types.ObjectId;
  name: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
  status: EnquiryStatus;
  respondedBy?: Types.ObjectId;
  respondedAt?: Date;
  adminNotes?: string;
  ipAddress?: string;
  createdAt: Date;
  updatedAt: Date;
}