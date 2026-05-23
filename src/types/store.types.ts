import type {
  InventoryStatus,
  OrderStatus,
  PaymentStatus,
  ProductStatus,
  PromotionType,
} from "./enums";

export interface IProductImage {
  url: string;
  isPrimary?: boolean;
  alt?: string;
}

export interface IProduct {
  _id: string;
  name: string;
  slug: string;
  sku: string;
  description: string;
  price: number;
  costPrice?: number | null;
  salePrice?: number;
  appliedPromotion?: {
    title: string;
    code: string;
    type: string;
    value: number;
  } | null;
  currency: string;
  images: IProductImage[];
  categories: string[];
  tags: string[];
  stockQty: number;
  lowStockThreshold: number;
  trackStock: boolean;
  isFeatured: boolean;
  avgRating: number;
  totalReviews: number;
  status: ProductStatus;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface IReviewUser {
  _id: string;
  firstName: string;
  lastName: string;
  avatar?: string | null;
}

export interface IReview {
  _id: string;
  product: string;
  user: IReviewUser | string;
  rating: number;
  comment: string;
  isVerifiedPurchase: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface ICategory {
  _id: string;
  name: string;
  slug: string;
  description?: string | null;
  isActive: boolean;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface IInventory {
  _id: string;
  product: string;
  quantity: number;
  lowStockThreshold: number;
  status: InventoryStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface IPromotion {
  _id: string;
  title: string;
  code: string;
  type: PromotionType;
  value: number;
  minOrderAmount: number;
  maxDiscountAmount?: number | null;
  appliesToAllProducts: boolean;
  products: string[];
  categories: string[];
  isActive: boolean;
  startDate: Date;
  endDate: Date;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface IOrderItem {
  product: string;
  productName: string;
  sku: string;
  image?: string | null;
  unitPrice: number;
  discountAmount: number;
  finalUnitPrice: number;
  quantity: number;
  subtotal: number;
}

export interface IShippingAddress {
  line1: string;
  line2?: string | null;
  city: string;
  state?: string | null;
  country: string;
  postalCode?: string | null;
}

export interface IOrder {
  _id: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string | null;
  shippingAddress: IShippingAddress;
  items: IOrderItem[];
  subtotal: number;
  discountAmount: number;
  deliveryFee: number;
  totalAmount: number;
  currency: string;
  promotionCode?: string | null;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  paymentReference?: string | null;
  notes?: string | null;
  placedAt: Date;
  paidAt?: Date | null;
  shippedAt?: Date | null;
  deliveredAt?: Date | null;
  cancelledAt?: Date | null;
  cancelledReason?: string | null;
  createdAt: Date;
  updatedAt: Date;
}
