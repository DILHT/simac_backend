import type { OrderStatus, PaymentStatus } from "@/types/store.enums";

export interface CreateOrderDTO {
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  shippingAddress: {
    line1: string;
    line2?: string;
    city: string;
    state?: string;
    country: string;
    postalCode?: string;
  };
  items: {
    product: string;
    quantity: number;
  }[];
  promotionCode?: string;
  notes?: string;
}

export interface UpdateOrderDTO {
  paymentStatus?: PaymentStatus;
  orderStatus?: OrderStatus;
  paymentReference?: string;
  notes?: string;
}
