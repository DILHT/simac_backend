import type { Request } from "express";

type WithUser = Pick<Request, "user">;

// Placeholder used until auth middleware populates req.user.
const PLACEHOLDER_ACTOR_ID = "6a0482450d40ec4c10812170";

export function getActorId(req: WithUser): string {
  return req.user?.id ?? PLACEHOLDER_ACTOR_ID;
}

export function getActorName(_req: WithUser): string | null {
  return  null; //req.user?.name ??
}

export function getActorRole(req: WithUser): string | null {
  return req.user?.role ?? null;
}
