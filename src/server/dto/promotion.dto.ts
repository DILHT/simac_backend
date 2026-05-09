import type { PromotionType } from "@/types/store.enums";

export interface CreatePromotionDTO {
  title: string;
  code: string;
  type: PromotionType;
  value: number;
  minOrderAmount?: number;
  maxDiscountAmount?: number;
  appliesToAllProducts?: boolean;
  products?: string[];
  categories?: string[];
  isActive?: boolean;
  startDate: string;
  endDate: string;
}

export interface UpdatePromotionDTO extends Partial<CreatePromotionDTO> {}
