// scripts/fix-admin.ts  →  run once: npx tsx scripts/fix-admin.ts
import "dotenv/config";
import mongoose from "mongoose";
import { env } from "@/config/env";
import { UserModel } from "@/server/models/user";

const OLD = "admin@simac.org";
const NEW = process.env.ADMIN_EMAIL ?? "danielkasambala51@gmail.com"; // your real address

(async () => {
  await mongoose.connect(env.MONGODB_URI);
  const r = await UserModel.updateOne(
    { email: OLD },
    { $set: { email: NEW, twoFactorEnabled: true } },
  );
  console.log(r.matchedCount ? `Updated ${OLD} -> ${NEW}, 2FA on` : "No admin found");
  process.exit(0);
})();