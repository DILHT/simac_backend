import { webcrypto } from "crypto";
if (!globalThis.crypto) (globalThis as unknown as Record<string, unknown>).crypto = webcrypto;

import mongoose from "mongoose";
import { env } from "@/config/env";
import { clearStore, seedStore } from "./seeders/store.seeder";

const CLEAR = process.argv.includes("--clear");

async function run(): Promise<void> {
  console.log("🌱 Starting store seed...\n");

  await mongoose.connect(env.MONGODB_URI);
  console.log("✔ Connected to MongoDB\n");

  try {
    if (CLEAR) {
      console.log("🗑  Clearing existing store data...");
      await clearStore();
      console.log();
    }

    console.log("Seeding store categories & products...");
    await seedStore();

    console.log("\n✅ Store seed completed successfully.");
  } catch (error) {
    console.error("\n❌ Store seed failed:", error);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
  }
}

run();
