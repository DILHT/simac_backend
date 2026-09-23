import { Router } from "express";
import { validateRequest } from "@/server/middleware/validate-request";
import { requireManagement, requirePermission } from "@/server/middleware/auth.middleware";
import { PERMISSIONS as P } from "@/types/permissions";
import {
  updateSettingsSchema,
  setCustomSettingSchema,
  deleteCustomSettingSchema,
} from "@/server/validations/settings";
import {
  getSettings,
  getAdminSettings,
  updateSettings,
  setCustomSetting,
  deleteCustomSetting,
} from "@/server/controllers/settings/settings.controller";

const settingsRouter = Router();
// Shared guard — see @/types/roles for who these cover.
const adminGuard = requireManagement;

settingsRouter.get("/", getSettings);

// Admin (only admin/manager — settings are sensitive, not for general staff)
// Registered before "/" variants that could shadow it.
settingsRouter.get("/admin", ...adminGuard, requirePermission(P.SETTINGS_READ), getAdminSettings);
settingsRouter.patch(
  "/",
  ...adminGuard,
  requirePermission(P.SETTINGS_UPDATE),
  validateRequest(updateSettingsSchema),
  updateSettings,
);
settingsRouter.put(
  "/custom",
  ...adminGuard,
  requirePermission(P.SETTINGS_UPDATE),
  validateRequest(setCustomSettingSchema),
  setCustomSetting,
);
settingsRouter.delete(
  "/custom/:key",
  ...adminGuard,
  requirePermission(P.SETTINGS_UPDATE),
  validateRequest(deleteCustomSettingSchema),
  deleteCustomSetting,
);

export default settingsRouter;
