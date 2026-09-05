import type { Request } from "express";
import { ApiError } from "@/server/utils/ApiError";

type WithUser = Pick<Request, "user">;

export type AuthUser = NonNullable<Request["user"]>;

/**
 * The authenticated user, or a 401.
 *
 * SECURITY: this must FAIL CLOSED. It previously returned a placeholder actor
 * with role "admin" when req.user was absent, which meant every `role === "admin"`
 * check downstream passed for anonymous callers. Never reintroduce a fallback —
 * routes that need a user must sit behind requireAuth, and this throws if one
 * slips through.
 */
export function getAuthUser(req: WithUser): AuthUser {
  if (!req.user) {
    throw new ApiError(401, "Authentication required");
  }
  return req.user;
}

/**
 * Actor id for AUDIT LOGGING only.
 *
 * Returns null on public endpoints (guest checkout, public donation, volunteer
 * signup) where there is legitimately no actor. Callers that persist a real
 * reference — createdBy, reviewedBy — must use getRequiredActorId instead, so a
 * missing user is a 401 rather than a dangling ObjectId.
 */
export function getActorId(req: WithUser): string | null {
  return req.user?.id ?? null;
}

/**
 * Actor id where a real user is required (createdBy / reviewedBy ownership).
 * Throws 401 rather than attributing the write to nobody.
 */
export function getRequiredActorId(req: WithUser): string {
  return getAuthUser(req).id;
}

export function getActorName(_req: WithUser): string | null {
  // The access token carries only { sub, role } — no name to read. Resolving a
  // display name would need a DB lookup per logged action; callers that have the
  // name already can pass actorName explicitly to logActivity.
  return null;
}

export function getActorRole(req: WithUser): string | null {
  return req.user?.role ?? null;
}
