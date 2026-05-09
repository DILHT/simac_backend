// export type ProductStatus = "draft" | "active" | "archived";

import type { InventoryStatus, ProductStatus } from "./store.enums";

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

  compareAtPrice?: number | null;

  costPrice?: number | null;

  currency: string;

  images: IProductImage[];

  categories: string[];

  tags: string[];

  stockQty: number;

  lowStockThreshold: number;

  trackStock: boolean;

  isFeatured: boolean;

  status: ProductStatus;

  promotion?: string | null;

  createdBy: string;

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
