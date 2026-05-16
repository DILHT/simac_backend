import type { Request } from "express";

// Placeholder used until auth middleware populates req.user.
const PLACEHOLDER_ACTOR_ID = "6a0482450d40ec4c10812170";

export function getActorId(req: Request): string {
  return req.user?.id ?? PLACEHOLDER_ACTOR_ID;
}
