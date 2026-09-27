import { webcrypto } from "crypto";
if (!globalThis.crypto)
  (globalThis as unknown as Record<string, unknown>).crypto = webcrypto;

import mongoose from "mongoose";
import { faker } from "@faker-js/faker";
import { env } from "@/config/env";
import { resetDatabase } from "./reset";
import { seedStore } from "./seeders/store.seeder";
import {
  seedUsers,
  seedEvents,
  seedContent,
  seedEnquiries,
  seedCommunity,
  seedApplications,
  seedSettings,
  DEMO_PASSWORD,
} from "./seeders/demo.seeder";

/**
 * Populate a development database with realistic demo data.
 *
 *   npm run seed                 add demo data alongside whatever is there
 *   npm run seed:fresh -- --yes  wipe first, then seed  (destructive)
 *   npm run seed -- --seed=123   vary the generated data
 *
 * Refuses to run against production. Every generated account shares one
 * well-known password, so this must never touch a real database.
 */

const argv = process.argv.slice(2);
const FRESH = argv.includes("--fresh");
const CONFIRMED = argv.includes("--yes");
const seedArg = argv.find((a) => a.startsWith("--seed="));
const FAKER_SEED = seedArg ? Number(seedArg.split("=")[1]) : 20260927;

async function run(): Promise<void> {
  if (env.NODE_ENV === "production") {
    console.error("Refusing to seed demo data: NODE_ENV is production.");
    console.error("Every seeded account shares a public password.");
    process.exit(1);
  }

  if (FRESH && !CONFIRMED) {
    console.error("--fresh deletes every document first. Re-run with --yes.");
    console.error("  npm run seed:fresh -- --yes");
    process.exit(1);
  }

  // Deterministic by default so a run can be reproduced exactly.
  faker.seed(FAKER_SEED);

  console.log("🌱 Demo seed");
  console.log(`   faker seed : ${FAKER_SEED}`);
  console.log(`   mode       : ${FRESH ? "fresh (wipe first)" : "additive"}\n`);

  await mongoose.connect(env.MONGODB_URI);
  console.log("✔ Connected\n");

  try {
    if (FRESH) {
      console.log("🗑  Clearing existing data...");
      await resetDatabase();
      console.log();
    }

    const users = await seedUsers();
    await seedSettings();
    await seedEvents(users);
    await seedContent(users);
    await seedEnquiries();
    await seedCommunity();
    await seedApplications();

    console.log("\nSeeding store catalogue...");
    await seedStore();

    console.log("\n✅ Demo seed complete.\n");
    console.log("   Sign in with any of:");
    console.log(`     admin@simac.test    / ${DEMO_PASSWORD}`);
    console.log(`     manager@simac.test  / ${DEMO_PASSWORD}`);
    console.log(`     staff@simac.test    / ${DEMO_PASSWORD}`);
    console.log(`     customer1@simac.test/ ${DEMO_PASSWORD}`);
  } catch (error) {
    console.error("\n❌ Demo seed failed:", error);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
  }
}

run();
