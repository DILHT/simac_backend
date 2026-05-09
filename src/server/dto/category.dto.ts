export interface CreateCategoryDTO {
  name: string;
  slug: string;
  description?: string;
  isActive?: boolean;
}

export type UpdateCategoryDTO = Partial<CreateCategoryDTO>;
