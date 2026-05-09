export interface ApiMeta {
  page?: number;
  limit?: number;
  total?: number;
  totalPages?: number;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  message: string;
  data?: T;
  errors?: unknown;
  meta?: ApiMeta;
}

export type ApiErrorType = {
  message: string;
  field?: string;
  code?: string;
};
