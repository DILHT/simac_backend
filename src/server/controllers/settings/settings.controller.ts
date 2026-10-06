import type { Request, Response } from "express";
import { invalidateMaintenanceCache } from "@/server/middleware/maintenance.middleware";
import { SettingsModel } from "@/server/models/settings";
import type { HydratedDocument } from "mongoose";
import type { Settings } from "@/server/models/settings";
import { asyncHandler } from "@/server/utils/asyncHandler";
import { ApiError } from "@/server/utils/ApiError";
import { sendResponse } from "@/server/utils/ApiResponse";
import { param } from "@/server/utils/params";
import type {
  UpdateSettingsDTO,
  SetCustomSettingDTO,
} from "@/server/validations/settings";

/**
 * Singleton accessor.
 *
 * There is exactly ONE settings document for the whole site. This helper
 * uses findOneAndUpdate with upsert — "get the settings doc; if none exists,
 * create it with defaults." Guarantees a doc always comes back, even on a
 * fresh database. This is the canonical singleton pattern.
 */
const getOrCreateSettings = async (): Promise<HydratedDocument<Settings>> => {
  const settings = await SettingsModel.findOneAndUpdate(
    {},
    { $setOnInsert: { siteName: "SIMAC" } },
    { returnDocument: "after", upsert: true, setDefaultsOnInsert: true },
  );
  // upsert:true + new:true guarantees a document is always returned
  return settings as HydratedDocument<Settings>;
};

/**
 * Allowlist, not a blocklist: `custom` is an open key/value map an admin can put
 * anything into, so it must never become world-readable by default.
 */
const toPublicSettings = (settings: HydratedDocument<Settings>) => ({
  siteName: settings.siteName,
  tagline: settings.tagline,
  contactEmail: settings.contactEmail,
  contactPhone: settings.contactPhone,
  address: settings.address,
  aboutShort: settings.aboutShort,
  socialLinks: settings.socialLinks,
  logo: settings.logo,
  maintenanceMode: settings.maintenanceMode,
});

// ═════ PUBLIC ═══════════════════════════════════════════════════
/**
 * GET /api/v1/settings
 * Public — frontend needs site name, contact, social links, etc.
 * (maintenanceMode is included so the frontend can show a banner.)
 */
export const getSettings = asyncHandler(
  async (_req: Request, res: Response) => {
    const settings = await getOrCreateSettings();
    return sendResponse(res, {
      statusCode: 200,
      message: "Settings fetched successfully",
      data: toPublicSettings(settings),
    });
  },
);

// ═════ ADMIN ════════════════════════════════════════════════════
/** GET /api/v1/settings/admin — full document, including the custom map. */
export const getAdminSettings = asyncHandler(
  async (_req: Request, res: Response) => {
    const settings = await getOrCreateSettings();
    return sendResponse(res, {
      statusCode: 200,
      message: "Settings fetched successfully",
      data: settings,
    });
  },
);

// ═════ ADMIN ════════════════════════════════════════════════════
/**
 * PATCH /api/v1/settings
 * Update the known typed fields. Only provided fields change.
 */
export const updateSettings = asyncHandler(
  async (req: Request, res: Response) => {
    if (!req.user) throw new ApiError(401, "Authentication required");
    const body = req.body as UpdateSettingsDTO;

    const settings = await getOrCreateSettings();

    if (body.siteName !== undefined) settings.siteName = body.siteName;
    if (body.tagline !== undefined) settings.tagline = body.tagline;
    if (body.contactEmail !== undefined)
      settings.contactEmail = body.contactEmail;
    if (body.contactPhone !== undefined)
      settings.contactPhone = body.contactPhone;
    if (body.address !== undefined) settings.address = body.address;
    if (body.aboutShort !== undefined) settings.aboutShort = body.aboutShort;
    if (body.maintenanceMode !== undefined) {
      settings.maintenanceMode = body.maintenanceMode;
      // The guard caches the flag; drop it so the change takes effect now
      // rather than up to its TTL later.
      invalidateMaintenanceCache();
    }

    if (body.socialLinks !== undefined) {
      const links = body.socialLinks;
      // Ensure the nested object exists (schema defaults it, but TS doesn't know)
      if (!settings.socialLinks) {
        settings.socialLinks = {
          facebook: "",
          twitter: "",
          instagram: "",
          linkedin: "",
          youtube: "",
          tiktok: "",
        };
      }
      if (links.facebook !== undefined)
        settings.socialLinks.facebook = links.facebook;
      if (links.twitter !== undefined)
        settings.socialLinks.twitter = links.twitter;
      if (links.instagram !== undefined)
        settings.socialLinks.instagram = links.instagram;
      if (links.linkedin !== undefined)
        settings.socialLinks.linkedin = links.linkedin;
      if (links.youtube !== undefined)
        settings.socialLinks.youtube = links.youtube;
      if (links.tiktok !== undefined)
        settings.socialLinks.tiktok = links.tiktok;
    }

    settings.updatedBy = req.user._id;
    await settings.save();

    return sendResponse(res, {
      statusCode: 200,
      message: "Settings updated successfully",
      data: settings,
    });
  },
);

/**
 * PUT /api/v1/settings/custom
 * Add or update one arbitrary custom key-value pair.
 */
export const setCustomSetting = asyncHandler(
  async (req: Request, res: Response) => {
    if (!req.user) throw new ApiError(401, "Authentication required");
    const { key, value } = req.body as SetCustomSettingDTO;

    const settings = await getOrCreateSettings();
    settings.custom.set(key, value);
    settings.updatedBy = req.user._id;
    await settings.save();

    return sendResponse(res, {
      statusCode: 200,
      message: `Custom setting "${key}" saved`,
      data: settings,
    });
  },
);

/**
 * DELETE /api/v1/settings/custom/:key
 * Remove a custom key-value pair.
 */
export const deleteCustomSetting = asyncHandler(
  async (req: Request, res: Response) => {
    const key = param(req.params.key);
    const settings = await getOrCreateSettings();

    if (!settings.custom.has(key)) {
      throw new ApiError(404, `Custom setting "${key}" not found`);
    }

    settings.custom.delete(key);
    if (req.user) settings.updatedBy = req.user._id;
    await settings.save();

    return sendResponse(res, {
      statusCode: 200,
      message: `Custom setting "${key}" deleted`,
      data: settings,
    });
  },
);
