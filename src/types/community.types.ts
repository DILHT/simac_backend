import type {
  AffiliateStatus,
  DonationCurrency,
  DonationPaymentMethod,
  DonationProvider,
  DonationStatus,
  InKindCategory,
  InKindCondition,
  InKindDonationStatus,
  InKindHandover,
  VolunteerStatus,
} from "./enums";

export interface IDonation {
  _id: string;
  fullName: string;
  email: string;
  phone?: string | null;
  currency: DonationCurrency;
  amount: number;
  isAnonymous: boolean;
  paymentMethod: DonationPaymentMethod | null;
  provider: DonationProvider | null;
  cardNumber?: string | null;
  cardExpiry?: string | null;
  payerBank?: string | null;
  payerAccountNumber?: string | null;
  payerAccountName?: string | null;
  transactionRef?: string | null;
  purpose?: string | null;
  status: DonationStatus;
  notes?: string | null;
  processedBy?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/** An offer of goods rather than money. No amount, no currency, no payment. */
export interface IInKindDonation {
  _id: string;
  reference: string;
  fullName: string;
  email: string;
  phone: string;
  categories: InKindCategory[];
  description: string;
  quantity: number;
  condition: InKindCondition;
  handover: InKindHandover;
  status: InKindDonationStatus;
  scheduledFor?: Date | null;
  receivedAt?: Date | null;
  notes?: string | null;
  reviewedBy?: string | null;
  reviewedAt?: Date | null;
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

export interface IPayChanguWebhookPayload {
  event_type?: string;
  tx_ref?: string;
  reference?: string;
  status?: string;
  authorization?: {
    channel?: string;
    bank_payment_details?: {
      payer_bank_uuid?: string;
      payer_bank?: string;
      payer_account_number?: string;
      payer_account_name?: string;
    } | null;
    mobile_money?: { name?: string } | null;
    completed_at?: string;
  };
  data?: { tx_ref?: string };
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
    amount?: number | string;
    charges?: number | string;
    type?: string;
    mode?: string;
    authorization?: {
      channel?: string;
      card_number?: string | null;
      expiry?: string | null;
      brand?: string | null;
      provider?: string | null;
      mobile_number?: string | null;
      completed_at?: string;
      // Present in direct-charge verify responses for bank transfers
      payer_bank?: string | null;
      payer_account_number?: string | null;
      payer_account_name?: string | null;
    };
    customer?: {
      email?: string;
      first_name?: string;
      last_name?: string;
    };
  };
}
