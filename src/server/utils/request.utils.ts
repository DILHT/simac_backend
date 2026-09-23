import type { Request } from "express";
import { ApiError } from "@/server/utils/ApiError";

type WithUser = Pick<Request, "user">;

export type AuthUser = NonNullable<Request["user"]>;

/**
 * SECURITY: must fail closed. Never add a fallback user here — a placeholder
 * with role "admin" made every downstream role check pass for anonymous callers.
 */
export function getAuthUser(req: WithUser): AuthUser {
  if (!req.user) {
    throw new ApiError(401, "Authentication required");
  }
  return req.user;
}

export function getActorId(req: WithUser): string | null {
  return req.user?.id ?? null;
}

export function getRequiredActorId(req: WithUser): string {
  return getAuthUser(req).id;
}

export function getActorRole(req: WithUser): string | null {
  return req.user?.role ?? null;
}
