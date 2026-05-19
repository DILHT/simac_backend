import type { Types } from "mongoose";

/**
 * Augment Express's Request to include req.user after requireAuth middleware.
 *
 * Why a minimal shape (not the full User document)?
 *   - Token only carries id + role; that's all middleware can guarantee
 *   - Forces controllers that need more to query DB explicitly
 */
declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        _id: Types.ObjectId;
        role: string;
      };
    }
  }
}

export {};