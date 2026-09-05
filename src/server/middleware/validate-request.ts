import type { NextFunction, Request, Response } from "express";
import { z } from "zod";

type ParsedRequest = {
  body?: unknown;
  params?: unknown;
  query?: unknown;
};

/**
 * Validate req.body/params/query against a zod schema AND apply the result.
 *
 * Applying the parsed output is the important half. This middleware previously
 * discarded `result.data` and called next() with the raw request untouched,
 * which had two consequences:
 *
 *   1. SECURITY — zod strips unknown keys, but only from its own output. Since
 *      the controllers read the raw req.body, a field removed from a schema was
 *      still delivered to any handler doing `$set: req.body`. Tightening a
 *      schema therefore did nothing on its own.
 *   2. Every `.default()` and `.coerce` in the schemas was inert — a declared
 *      `limit: z.coerce.number().default(10)` never reached the controller, so
 *      defaults silently came from whatever the handler improvised.
 *
 * Assigning the parsed values back makes the schema the single description of
 * what a handler actually receives.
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

    // Only overwrite the parts the schema actually declared — a schema with just
    // a `body` key yields no `params`/`query`, and blanking those would strip the
    // route params out from under the handler.
    if (parsed.body !== undefined) {
      req.body = parsed.body;
    }
    if (parsed.params !== undefined) {
      req.params = parsed.params as Request["params"];
    }
    if (parsed.query !== undefined) {
      // Express 5 exposes req.query as a getter-only property, so a plain
      // assignment throws. Redefine it as an own value property instead.
      Object.defineProperty(req, "query", {
        value: parsed.query,
        writable: true,
        configurable: true,
        enumerable: true,
      });
    }

    next();
  };
