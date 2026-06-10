import type { Request } from "express";
import { Types } from "mongoose";

type WithUser = Pick<Request, "user">;

export type AuthUser = NonNullable<Request["user"]>;

const PLACEHOLDER_ACTOR_ID = "6a0482450d40ec4c10812170";

export function getAuthUser(req: WithUser): AuthUser {
  return (
    req.user ?? {
      id: PLACEHOLDER_ACTOR_ID,
      _id: new Types.ObjectId(PLACEHOLDER_ACTOR_ID),
      // name: "Placeholder User",
      role: "admin",
    }
  );
}

export function getActorId(req: WithUser): string {
  return req.user?.id ?? PLACEHOLDER_ACTOR_ID;
}

export function getActorName(_req: WithUser): string | null {
  return  null; //req.user?.name ??
}

export function getActorRole(req: WithUser): string | null {
  return req.user?.role ?? null;
}
