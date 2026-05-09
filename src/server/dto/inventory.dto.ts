import type { InventoryStatus } from "@/types/store.enums";

export interface CreateInventoryDTO {
  product: string;
  quantity: number;
  lowStockThreshold?: number;
  status?: InventoryStatus;
}

export interface UpdateInventoryDTO extends Partial<CreateInventoryDTO> {}
