import "http";
// import "express-serve-static-core";

declare module "http" {
  interface IncomingMessage {
    rawBody?: Buffer;
  }
}

// declare module "express-serve-static-core" {
//   interface Request {
//     user?: {
//       id: string;
//       name?: string;
//       role?: string;
//     };
//   }
// }
import type { Types } from "mongoose";

/**
 * Augment Express.User (not Express.Request.user).
 *
 * Why: @types/passport already declares `user?: User` on Express.Request,
 * where User = Express.User (an empty interface, intentionally left as an
 * extension point). If we redeclare `user?:` on Request with a literal shape,
 * declaration merging silently keeps passport's typing and drops ours.
 *
 * By augmenting Express.User directly, passport's `req.user` reference
 * inherits our fields everywhere.
 */

declare global {
  namespace Express {
    interface User {
      id: string;
      _id: Types.ObjectId;
      role: string;
    }
  }
}

export {};