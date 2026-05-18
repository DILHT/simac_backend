import { PermissionModel, RoleModel } from "@/server/models/user";
import { logActivity } from "@/server/controllers/user/activity-log.controller";
import { rolesData } from "../data/roles.data";

export async function seedRoles(): Promise<void> {
  const permissions = await PermissionModel.find(
    {
      key: {
        $in: rolesData
          .flatMap((r) => r.permissionKeys)
          .map((k) => k.toUpperCase()),
      },
    },
    { key: 1 },
  ).lean();

  const permissionMap = new Map(permissions.map((p) => [p.key, p._id]));

  const ops = rolesData.map((role) => {
    const resolvedIds = role.permissionKeys
      .map((key) => permissionMap.get(key.toUpperCase()))
      .filter((id): id is NonNullable<typeof id> => id !== undefined);

    return {
      updateOne: {
        filter: { name: role.name },
        update: {
          $set: {
            name: role.name,
            description: role.description,
            permissions: resolvedIds,
          },
        },
        upsert: true,
      },
    };
  });

  const result = await RoleModel.bulkWrite(ops, { ordered: false });

  console.log(
    `  ✔ Roles — upserted: ${result.upsertedCount}, modified: ${result.modifiedCount}, matched: ${result.matchedCount}`,
  );

  const missingByRole: Record<string, string[]> = {};
  for (const role of rolesData) {
    const missing = role.permissionKeys.filter(
      (k) => !permissionMap.has(k.toUpperCase()),
    );
    if (missing.length > 0) {
      missingByRole[role.name] = missing;
      console.warn(
        `  ⚠ Role "${role.name}" — missing permission keys: ${missing.join(", ")}`,
      );
    }
  }

  await logActivity({
    action: "SEED_ROLES",
    resource: "Role",
    description: `Seeded ${rolesData.length} roles`,
    actorName: "SYSTEM",
    actorRole: "SYSTEM",
    metadata: {
      roles: rolesData.map((r) => r.name),
      upserted: result.upsertedCount,
      modified: result.modifiedCount,
      matched: result.matchedCount,
      ...(Object.keys(missingByRole).length > 0 && {
        missingPermissions: missingByRole,
      }),
    },
  });
}
