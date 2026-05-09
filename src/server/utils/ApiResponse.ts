import type { Response } from "express";
import type { ApiErrorType, ApiMeta, ApiResponse } from "@/types/api.types";

type ApiResponseParams<T> = {
  statusCode: number;
  message?: string;
  data?: T;
  errors?: ApiErrorType;
  meta?: ApiMeta;
};

export function createApiResponse<T>({
  statusCode,
  message = "Success",
  data,
  errors,
  meta,
}: ApiResponseParams<T>): ApiResponse<T> {
  return {
    success: statusCode >= 200 && statusCode < 400,
    message,
    ...(data !== undefined && { data }),
    ...(errors !== undefined && { errors }),
    ...(meta !== undefined && { meta }),
  };
}

export function sendResponse<T>(res: Response, params: ApiResponseParams<T>) {
  const { statusCode, ...rest } = params;

  return res.status(statusCode).json(
    createApiResponse({
      statusCode,
      ...rest,
    }),
  );
}
