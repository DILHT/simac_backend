export interface CreateProductDTO {
  name: string;
  slug: string;
  sku: string;
  description: string;
  price: number;
  compareAtPrice?: number;
  costPrice?: number;
  currency?: string;
  images?: string[];
  categories?: string[];
  tags?: string[];
  stockQty?: number;
  lowStockThreshold?: number;
  trackStock?: boolean;
  isFeatured?: boolean;
  status?: "draft" | "active" | "archived";
}

export type UpdateProductDTO = Partial<CreateProductDTO>;
