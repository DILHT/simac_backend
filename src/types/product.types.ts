export type ProductStatus = "draft" | "active" | "archived";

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
