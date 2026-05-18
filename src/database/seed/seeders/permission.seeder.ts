import { PermissionModel } from "@/server/models/user";
import { logActivity } from "@/server/controllers/user/activity-log.controller";
import { permissionsData } from "../data/permissions.data";

export async function seedPermissions(): Promise<void> {
  const ops = permissionsData.map((p) => ({
    updateOne: {
      filter: { key: p.key.toUpperCase() },
      update: { $set: p },
      upsert: true,
    },
  }));

  const result = await PermissionModel.bulkWrite(ops, { ordered: false });

  console.log(
    `  ✔ Permissions — upserted: ${result.upsertedCount}, modified: ${result.modifiedCount}, matched: ${result.matchedCount}`,
  );

  await logActivity({
    action: "SEED_PERMISSIONS",
    resource: "Permission",
    description: `Seeded ${permissionsData.length} permissions`,
    actorName: "SYSTEM",
    actorRole: "SYSTEM",
    metadata: {
      total: permissionsData.length,
      upserted: result.upsertedCount,
      modified: result.modifiedCount,
      matched: result.matchedCount,
    },
  });
}
