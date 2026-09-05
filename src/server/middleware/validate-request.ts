import type { NextFunction, Request, Response } from "express";
import { z } from "zod";

type ParsedRequest = {
  body?: unknown;
  params?: unknown;
  query?: unknown;
};

/**
 * Validates against a zod schema and applies the parsed result.
 *
 * Applying it matters: zod strips unknown keys only from its own output, so
 * while `result.data` was discarded, tightening a schema did nothing — handlers
 * read the raw body — and every `.default()`/`.coerce` was inert.
 */
export const validateRequest =
  <T extends z.ZodType>(schema: T) =>
  (req: Request, res: Response, next: NextFunction): void => {
    const result = schema.safeParse({
      body: req.body,
      params: req.params,
      query: req.query,
    });

    if (!result.success) {
      res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: result.error.issues,
      });
      return;
    }

    const parsed = result.data as ParsedRequest;

    // Only overwrite what the schema declared — a body-only schema yields no
    // params/query, and blanking those strips route params from the handler.
    if (parsed.body !== undefined) {
      req.body = parsed.body;
    }
    if (parsed.params !== undefined) {
      req.params = parsed.params as Request["params"];
    }
    if (parsed.query !== undefined) {
      // req.query is getter-only in Express 5, so assignment throws.
      Object.defineProperty(req, "query", {
        value: parsed.query,
        writable: true,
        configurable: true,
        enumerable: true,
      });
    }

    next();
  };
