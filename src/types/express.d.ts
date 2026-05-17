import "http";
import "express-serve-static-core";

declare module "http" {
  interface IncomingMessage {
    rawBody?: Buffer;
  }
}

declare module "express-serve-static-core" {
  interface Request {
    user?: {
      id: string;
      name?: string;
      role?: string;
    };
  }
}
