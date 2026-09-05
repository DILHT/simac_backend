import "dotenv/config";
import mongoose from "mongoose";
import { env } from "@/config/env";
import { UserModel } from "@/server/models/user";
import { hashPassword } from "@/server/utils/password";

const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL;       // a REAL address
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD; // never hardcoded

(async () => {
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
    console.error("Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD in .env first.");
    process.exit(1);
  }
  await mongoose.connect(env.MONGODB_URI);

  if (await UserModel.findOne({ email: ADMIN_EMAIL })) {
    console.log("Admin already exists.");
    process.exit(0);
  }

  await UserModel.create({
    firstName: "Super",
    lastName: "Admin",
    email: ADMIN_EMAIL,
    password: await hashPassword(ADMIN_PASSWORD),
    role: "admin",
    status: "active",
    isActive: true,
    emailVerified: true,
    authProvider: "local",
  });
  console.log(`Admin created: ${ADMIN_EMAIL}`);
  process.exit(0);
})();