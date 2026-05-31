import rateLimit from "express-rate-limit";
import { sendResponse } from "@/server/utils/ApiResponse";

/**
 * Rate limiter for public-facing endpoints that are spam/abuse targets
 * (contact forms, etc.). Keyed by IP.
 *
 * 5 requests per 15 minutes per IP. Generous enough for real users,
 * tight enough to deter spam bots.
 */
export const publicSubmitLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    sendResponse(res, {
      statusCode: 429,
      message: "Too many submissions. Please try again later.",
      data: null,
    });
  },
});