import type {
  AffiliateStatus,
  DonationPaymentMethod,
  DonationProvider,
  DonationStatus,
  VolunteerStatus,
} from "./enums";

export interface IDonation {
  _id: string;
  fullName: string;
  email: string;
  phone: string;
  currency: string;
  amount: number;
  paymentMethod: DonationPaymentMethod | null;
  provider: DonationProvider | null;
  transactionRef?: string | null;
  purpose?: string | null;
  status: DonationStatus;
  notes?: string | null;
  processedBy?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface IAffiliate {
  _id: string;
  name: string;
  type: string;
  logo?: string | null;
  description: string;
  collaboration: string;
  tags: string[];
  website?: string | null;
  email?: string | null;
  status: AffiliateStatus;
  agreementSummary?: string | null;
  responsibilities?: string | null;
  internalNotes?: string | null;
  createdBy?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface IVolunteer {
  _id: string;
  fullName: string;
  email: string;
  phone: string;
  areaOfExpertise: string;
  reason: string;
  availability?: string | null;
  skills: string[];
  status: VolunteerStatus;
  notes?: string | null;
  assignedArea?: string | null;
  reviewedBy?: string | null;
  reviewedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface IPayChanguCheckoutResponse {
  status?: string;
  message?: string;
  data?: {
    checkout_url?: string;
    tx_ref?: string;
    event?: string;
    data?: {
      tx_ref?: string;
      currency?: string;
      amount?: number;
      mode?: string;
      status?: string;
    };
  };
}

export interface IPayChanguVerificationResponse {
  status?: string;
  message?: string;
  data?: {
    event_type?: string;
    tx_ref?: string;
    status?: string;
    reference?: string;
    currency?: string;
    amount?: number;
    authorization?: {
      channel?: string;
      provider?: string;
      completion_timestamp?: string;
    };
  };
}
