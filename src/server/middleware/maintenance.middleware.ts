import type { NextFunction, Request, Response } from "express";
import { Types } from "mongoose";
import { ApiError } from "@/server/utils/ApiError";
import { COOKIE_NAMES } from "@/server/utils/cookies";
import { verifyAccessToken } from "@/server/utils/jwt";
import { SettingsModel } from "@/server/models/settings";
import { STAFF_ROLES } from "@/types/roles";

/**
 * Maintenance mode — refuses public writes while the site is closed.
 *
 * Enforced here rather than in the UI alone: a maintenance screen on the
 * frontend stops nobody, because the API is reachable directly. Anyone could
 * still check out, submit an application or register while the site claimed to
 * be closed.
 *
 * What stays open, deliberately:
 *  - Reads (GET/HEAD/OPTIONS). The frontend has to fetch settings to know it is
 *    in maintenance at all, and a closed site that cannot render is worse than
 *    one that is read-only.
 *  - Everything under /auth. Staff must be able to sign in to turn it back off,
 *    and locking out the login is how you lock yourself out of your own site.
 *  - Any write by a signed-in staff member, so the admin panel keeps working.
 */

/**
 * The flag is read per write-request, so cache it — a DB round trip on every
 * request to answer "are we closed?" costs more than the feature.
 * Short TTL: toggling maintenance should take effect in seconds, not on deploy.
 */
const CACHE_TTL_MS = 10_000;
let cached: { value: boolean; at: number } | null = null;

/** Lets the settings controller make a change visible immediately. */
export function invalidateMaintenanceCache(): void {
  cached = null;
}

async function isMaintenanceOn(): Promise<boolean> {
  const now = Date.now();
  if (cached && now - cached.at < CACHE_TTL_MS) return cached.value;

  // Fail OPEN on a lookup error. The alternative — refusing every write
  // because the settings read failed — turns a transient database blip into a
  // site-wide outage, which is the opposite of what this feature is for.
  try {
    const settings = await SettingsModel.findOne().select("maintenanceMode").lean();
    cached = { value: settings?.maintenanceMode === true, at: now };
  } catch {
    cached = { value: false, at: now };
  }
  return cached.value;
}

/** True when the caller holds a valid access token for a staff role. */
function isStaffRequest(req: Request): boolean {
  const token = req.cookies?.[COOKIE_NAMES.ACCESS];
  if (!token || typeof token !== "string") return false;

  const payload = verifyAccessToken(token);
  if (!payload || !Types.ObjectId.isValid(payload.sub)) return false;

  return (STAFF_ROLES as readonly string[]).includes(payload.role);
}

export const maintenanceGuard = async (
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  if (req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS") {
    return next();
  }
  if (req.path.startsWith("/auth/")) return next();

  if (!(await isMaintenanceOn())) return next();
  if (isStaffRequest(req)) return next();

  return next(
    new ApiError(
      503,
      "The site is under maintenance and is not accepting changes right now. Please try again shortly.",
    ),
  );
};
