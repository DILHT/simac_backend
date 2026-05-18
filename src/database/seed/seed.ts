import mongoose from "mongoose";
import { env } from "@/config/env";
import { seedPermissions } from "./seeders/permission.seeder";
import { seedRoles } from "./seeders/role.seeder";

async function run(): Promise<void> {
  console.log("🌱 Starting database seed...\n");

  await mongoose.connect(env.MONGODB_URI);
  console.log("✔ Connected to MongoDB\n");

  try {
    console.log("Seeding permissions...");
    await seedPermissions();

    console.log("Seeding roles...");
    await seedRoles();

    console.log("\n✅ Seed completed successfully.");
  } catch (error) {
    console.error("\n❌ Seed failed:", error);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
  }
}

run();
