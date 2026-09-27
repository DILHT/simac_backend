import { webcrypto } from "crypto";
if (!globalThis.crypto)
  (globalThis as unknown as Record<string, unknown>).crypto = webcrypto;

import mongoose from "mongoose";
import { env } from "@/config/env";

// Importing the barrels registers every schema on the mongoose connection, so
// syncIndexes() below can see them. Without this, mongoose.models is empty.
import "@/server/models/user";
import "@/server/models/event";
import "@/server/models/registration";
import "@/server/models/blog";
import "@/server/models/news";
import "@/server/models/gallery";
import "@/server/models/enquiry";
import "@/server/models/settings";
import "@/server/models/store";
import "@/server/models/community";
import "@/server/models/application";

/**
 * Drop every collection in the target database.
 *
 * This is irreversible and there is no backup step, so it refuses to run unless
 * it is clearly pointed at a throwaway database:
 *
 *   --yes     required always. Without it nothing is deleted.
 *   --force   required as well when NODE_ENV=production, or when the connection
 *             string is not obviously local. Type it out deliberately.
 *
 * The target database name and the row counts are printed before anything is
 * touched, because "which database am I actually connected to" is the question
 * people get wrong right before they lose data.
 */

const argv = process.argv.slice(2);
const CONFIRMED = argv.includes("--yes");
const FORCED = argv.includes("--force");

const LOCAL_HOST = /@?(localhost|127\.0\.0\.1|0\.0\.0\.0|host\.docker\.internal|mongo)[:/]/i;

const isLocalUri = (uri: string): boolean => LOCAL_HOST.test(uri);

/** Never print credentials — the URI usually carries a password. */
const describeTarget = (uri: string): string => {
  try {
    const u = new URL(uri);
    const db = u.pathname.replace(/^\//, "") || "(default)";
    return `${u.protocol}//${u.hostname}${u.port ? ":" + u.port : ""}/${db}`;
  } catch {
    return "(unparseable connection string)";
  }
};

export async function resetDatabase(): Promise<number> {
  const collections = await mongoose.connection.db!.collections();
  let dropped = 0;

  for (const collection of collections) {
    const count = await collection.countDocuments();
    // deleteMany rather than drop() so indexes defined by the schemas survive;
    // dropping would silently lose the partial unique index on registrations
    // until the next process start rebuilt it.
    await collection.deleteMany({});
    console.log(`  ✔ ${collection.collectionName} — ${count} document(s) removed`);
    dropped += count;
  }
  // Index definitions change over time (e.g. unique+sparse → partial). Mongo
  // refuses to redefine an index whose name already exists with different
  // options, so drop them first — syncIndexes alone would fail on the conflict.
  for (const collection of collections) {
    await collection.dropIndexes().catch(() => {}); // _id_ cannot be dropped
  }
  for (const model of Object.values(mongoose.models)) {
    await model.syncIndexes();
  }
  console.log(`  ✔ indexes rebuilt from schemas (${Object.keys(mongoose.models).length} models)`);

  return dropped;
}

async function run(): Promise<void> {
  const target = describeTarget(env.MONGODB_URI);
  const local = isLocalUri(env.MONGODB_URI);

  console.log("🗑  Database reset");
  console.log(`   target      : ${target}`);
  console.log(`   NODE_ENV    : ${env.NODE_ENV}`);
  console.log(`   looks local : ${local ? "yes" : "NO — remote database"}\n`);

  if (!CONFIRMED) {
    console.error("Refusing to run without --yes.");
    console.error("  npm run db:reset -- --yes");
    process.exit(1);
  }

  if ((env.NODE_ENV === "production" || !local) && !FORCED) {
    console.error(
      env.NODE_ENV === "production"
        ? "Refusing: NODE_ENV is production."
        : "Refusing: the connection string is not a local database.",
    );
    console.error("If you genuinely mean it, add --force as well.");
    process.exit(1);
  }

  await mongoose.connect(env.MONGODB_URI);
  console.log("✔ Connected\n");

  try {
    const total = await resetDatabase();
    console.log(`\n✅ Reset complete — ${total} document(s) removed.`);
  } catch (error) {
    console.error("\n❌ Reset failed:", error);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
  }
}

// Only self-execute when run directly, so seed.demo.ts can import resetDatabase.
if (process.argv[1]?.includes("reset")) {
  run();
}
