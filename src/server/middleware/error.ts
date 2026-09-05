import type { Request, Response, NextFunction } from "express";
import { MulterError } from "multer";
import { ApiError } from "../utils/ApiError";
import { sendResponse } from "../utils/ApiResponse";
import { isProd } from "../../config/env";

/** Human-readable copy for multer's upload failures. */
const MULTER_MESSAGES: Record<string, { status: number; message: string }> = {
  LIMIT_FILE_SIZE: { status: 413, message: "File is too large. Maximum size is 5MB." },
  LIMIT_FILE_COUNT: { status: 400, message: "Too many files uploaded." },
  LIMIT_UNEXPECTED_FILE: { status: 400, message: "Unexpected file field." },
  LIMIT_PART_COUNT: { status: 400, message: "Too many form parts." },
  LIMIT_FIELD_KEY: { status: 400, message: "Form field name is too long." },
  LIMIT_FIELD_VALUE: { status: 400, message: "Form field value is too long." },
  LIMIT_FIELD_COUNT: { status: 400, message: "Too many form fields." },
};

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

  // Upload failures are the caller's problem, not a server fault. Without this
  // a 6MB image fell through to the 500 branch and reported "Internal Server
  // Error" instead of telling the user the file was too big.
  if (err instanceof MulterError) {
    const mapped = MULTER_MESSAGES[err.code] ?? {
      status: 400,
      message: "File upload failed.",
    };
    return sendResponse(res, {
      statusCode: mapped.status,
      message: err.field ? `${mapped.message} (field: ${err.field})` : mapped.message,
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
