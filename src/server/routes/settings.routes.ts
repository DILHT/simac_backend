import { Router } from "express";
import { validateRequest } from "@/server/middleware/validate-request";
import { requireAuth, requireRole } from "@/server/middleware/auth.middleware";
import {
  updateSettingsSchema,
  setCustomSettingSchema,
  deleteCustomSettingSchema,
} from "@/server/validations/settings";
import {
  getSettings,
  updateSettings,
  setCustomSetting,
  deleteCustomSetting,
} from "@/server/controllers/settings/settings.controller";

const settingsRouter = Router();
const adminGuard = [requireAuth, requireRole("admin", "manager")];

// Public
settingsRouter.get("/", getSettings);

// Admin (only admin/manager — settings are sensitive, not for general staff)
settingsRouter.patch(
  "/",
  ...adminGuard,
  validateRequest(updateSettingsSchema),
  updateSettings,
);
settingsRouter.put(
  "/custom",
  ...adminGuard,
  validateRequest(setCustomSettingSchema),
  setCustomSetting,
);
settingsRouter.delete(
  "/custom/:key",
  ...adminGuard,
  validateRequest(deleteCustomSettingSchema),
  deleteCustomSetting,
);

export default settingsRouter;