import type { Request, Response, NextFunction } from "express";
import { ApiError } from "../utils/ApiError";
import { sendResponse } from "../utils/ApiResponse";
import { isProd } from "../../config/env";

export const errorHandler = (
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction,
) => {
  if (err instanceof ApiError) {
    return sendResponse(res, {
      statusCode: err.statusCode,
      message: err.message,
      errors: err.errors as { message: string; code?: string },
    });
  }

  if (
    typeof (err as unknown as Record<string, unknown>).code === "number" &&
    (err as unknown as Record<string, unknown>).code === 11000
  ) {
    return sendResponse(res, {
      statusCode: 409,
      message: "A record with that value already exists",
    });
  }

  if (err.name === "CastError") {
    return sendResponse(res, {
      statusCode: 400,
      message: "Invalid id format",
    });
  }

  console.error("Unexpected error:", err);
  return sendResponse(res, {
    statusCode: 500,
    message: isProd ? "Internal Server Error" : err.message,
    ...(!isProd && { errors: { message: err.stack ?? err.message } }),
  });
};

export const notFound = (req: Request, _res: Response, next: NextFunction) => {
  next(new ApiError(404, `Route not Found - ${req.originalUrl}`));
};
