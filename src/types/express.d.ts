import "express-serve-static-core";

declare module "express-serve-static-core" {
  interface Request {
    user?: {
      id: string;
      name?: string;
      role?: string;
    };
    rawBody?: Buffer;
  }
}
