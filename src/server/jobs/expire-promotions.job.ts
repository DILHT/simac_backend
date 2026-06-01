import cron, { type ScheduledTask } from "node-cron";
import { PromotionModel } from "@/server/models/store";
import { logActivity } from "@/server/controllers/user/activity-log.controller";

async function expirePromotions() {
  const now = new Date();

  const result = await PromotionModel.updateMany(
    { isActive: true, endDate: { $lt: now } },
    { $set: { isActive: false } },
  );

  if (result.modifiedCount > 0) {
    await logActivity({
      action: "AUTO_EXPIRE_PROMOTIONS",
      resource: "Promotion",
      resourceId: "system",
      description: `Auto-expired ${result.modifiedCount} promotion(s)`,
      actorName: "system",
      actorRole: "system",
      metadata: { expiredCount: result.modifiedCount },
    });

    console.log(
      `[expire-promotions] Expired ${result.modifiedCount} promotion(s)`,
    );
  }
}

export async function startExpirePromotionsJob(): Promise<ScheduledTask> {
  await expirePromotions();

  const task = cron.schedule(
    "0 * * * *",
    async () => {
      try {
        await expirePromotions();
      } catch (err) {
        console.error("[expire-promotions] Error:", err);
      }
    },
    { noOverlap: true },
  );

  console.log("[expire-promotions] Job scheduled (every hour)");
  return task;
}
