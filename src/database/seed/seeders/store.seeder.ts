import {
  CategoryModel,
  InventoryModel,
  ProductModel,
} from "@/server/models/store";
import { getInventoryStatus } from "@/server/utils/store.utils";
import { logActivity } from "@/server/controllers/user/activity-log.controller";
import { categoriesData, productsData } from "../data/store.data";

const toSlug = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .trim();

export async function seedStore(): Promise<void> {
  // ── 1. Top-level categories (no parent) ─────────────────────────────────────
  const topLevel = categoriesData.filter((c) => c.parentName === null);
  await CategoryModel.bulkWrite(
    topLevel.map((c) => ({
      updateOne: {
        filter: { slug: toSlug(c.name) },
        update: {
          $set: {
            name: c.name,
            slug: toSlug(c.name),
            description: c.description,
            isActive: c.isActive,
            isSystem: c.isSystem ?? false,
            parent: null,
          },
        },
        upsert: true,
      },
    })),
    { ordered: false },
  );
  console.log(`  ✔ Top-level categories — ${topLevel.length} upserted`);

  // Build name → _id map (all categories so far)
  const allSeededNames = categoriesData.map((c) => c.name);
  let existing = await CategoryModel.find(
    { name: { $in: allSeededNames } },
    { name: 1 },
  ).lean();
  const catMap = new Map(existing.map((c) => [c.name, c._id]));

  // ── 2. Sub-categories (with parent reference) ────────────────────────────────
  const subLevel = categoriesData.filter((c) => c.parentName !== null);
  await CategoryModel.bulkWrite(
    subLevel.map((c) => {
      const parentId = catMap.get(c.parentName!) ?? null;
      return {
        updateOne: {
          filter: { slug: toSlug(c.name) },
          update: {
            $set: {
              name: c.name,
              slug: toSlug(c.name),
              description: c.description,
              isActive: c.isActive,
              parent: parentId,
            },
          },
          upsert: true,
        },
      };
    }),
    { ordered: false },
  );
  console.log(`  ✔ Sub-categories — ${subLevel.length} upserted`);

  // Refresh map to include sub-categories
  existing = await CategoryModel.find(
    { name: { $in: allSeededNames } },
    { name: 1 },
  ).lean();
  existing.forEach((c) => catMap.set(c.name, c._id));

  // ── 3. Products + Inventory ────────────────────────────────────────────────
  let productsUpserted = 0;
  let inventoryUpserted = 0;
  const skipped: string[] = [];

  for (const p of productsData) {
    const resolvedCategories = p.categoryNames
      .map((name) => catMap.get(name))
      .filter((id): id is NonNullable<typeof id> => id !== undefined);

    if (resolvedCategories.length === 0) {
      skipped.push(
        `${p.name} (no matching categories: ${p.categoryNames.join(", ")})`,
      );
      continue;
    }

    const slug = toSlug(p.name);

    const productDoc = await ProductModel.findOneAndUpdate(
      { sku: p.sku.toUpperCase() },
      {
        $set: {
          name: p.name,
          slug,
          sku: p.sku.toUpperCase(),
          description: p.description,
          images: p.images,
          categories: resolvedCategories,
          tags: p.tags,
          price: p.price,
          costPrice: p.costPrice,
          currency: p.currency,
          stockQty: p.stockQty,
          lowStockThreshold: p.lowStockThreshold,
          trackStock: p.trackStock,
          isFeatured: p.isFeatured,
          status: p.status,
        },
      },
      { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
    );

    productsUpserted++;

    await InventoryModel.findOneAndUpdate(
      { product: productDoc._id },
      {
        $set: {
          product: productDoc._id,
          quantity: p.stockQty,
          lowStockThreshold: p.lowStockThreshold,
          status: getInventoryStatus(p.stockQty, p.lowStockThreshold),
        },
      },
      { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
    );

    inventoryUpserted++;
  }

  console.log(`  ✔ Products  — ${productsUpserted} upserted`);
  console.log(`  ✔ Inventory — ${inventoryUpserted} upserted`);

  if (skipped.length > 0) {
    console.warn(`  ⚠ Skipped ${skipped.length} product(s):`);
    skipped.forEach((s) => console.warn(`    — ${s}`));
  }

  const tree = categoriesData
    .filter((c) => c.parentName === null)
    .map((top) => {
      const children = categoriesData.filter((c) => c.parentName === top.name);
      const childStr = children.length
        ? `\n      ${children.map((c) => `└─ ${c.name}`).join("\n      ")}`
        : "";
      return `  ${top.name}${childStr}`;
    })
    .join("\n");
  console.log(`\n  Category tree:\n${tree}`);

  await logActivity({
    action: "SEED_STORE",
    resource: "Store",
    description: "Seeded store category hierarchy and products",
    actorName: "SYSTEM",
    actorRole: "SYSTEM",
    metadata: {
      topLevel: topLevel.length,
      subCategories: subLevel.length,
      products: productsUpserted,
      skipped: skipped.length,
    },
  });
}

export async function clearStore(): Promise<void> {
  const [cats, prods, inv] = await Promise.all([
    CategoryModel.deleteMany({}),
    ProductModel.deleteMany({}),
    InventoryModel.deleteMany({}),
  ]);
  console.log(
    `  🗑  Cleared — categories: ${cats.deletedCount}, products: ${prods.deletedCount}, inventory: ${inv.deletedCount}`,
  );
}
