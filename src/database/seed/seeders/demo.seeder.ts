import { faker } from "@faker-js/faker";
import type { HydratedDocument, Types } from "mongoose";

import { UserModel } from "@/server/models/user";
import { EventModel, type Event } from "@/server/models/event";
import { RegistrationModel } from "@/server/models/registration";
import { BlogModel } from "@/server/models/blog";
import { NewsModel } from "@/server/models/news";
import { GalleryModel } from "@/server/models/gallery";
import { EnquiryModel } from "@/server/models/enquiry";
import { SettingsModel } from "@/server/models/settings";
import {
  AffiliateModel,
  VolunteerModel,
  DonationModel,
  InKindDonationModel,
} from "@/server/models/community";
import { ApplicationModel } from "@/server/models/application";
import { hashPassword } from "@/server/utils/password";
import { ROLES } from "@/types/roles";
// Import the enum constants rather than retyping their values, so seed data
// cannot drift from the schemas it has to satisfy.
import {
  IN_KIND_CATEGORIES,
  IN_KIND_CONDITIONS,
  IN_KIND_HANDOVERS,
} from "@/types/enums";

/**
 * Demo data for development. Never run against a real database — every account
 * below shares one well-known password.
 *
 * Deterministic by default: faker is seeded, so repeated runs produce identical
 * data and a failing case can be reproduced. Pass a different seed to vary it.
 */

export const DEMO_PASSWORD = "Password123!";

/** Placeholder images — real Cloudinary publicIds do not exist for demo rows. */
const demoImage = (seed: string) => ({
  url: `https://picsum.photos/seed/${seed}/1200/630`,
  publicId: `demo/${seed}`,
});

const pastDate = () => faker.date.past({ years: 1 });
const futureDate = () => faker.date.future({ years: 1 });

const paragraphs = (n: number) =>
  Array.from({ length: n }, () => `<p>${faker.lorem.paragraph()}</p>`).join("\n");

const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 80);

/**
 * Pre-load the slugs already stored so an additive re-run extends the set
 * rather than colliding with data from the previous run.
 */
const loadExistingSlugs = async (
  model: { distinct: (f: string) => { exec: () => Promise<unknown[]> } },
): Promise<Set<string>> => {
  const slugs = (await model.distinct("slug").exec()) as string[];
  return new Set(slugs);
};

/** Slugs must be unique; faker can repeat a sentence across a run. */
const uniqueSlug = (title: string, used: Set<string>) => {
  const base = slugify(title);
  let slug = base;
  let n = 2;
  while (used.has(slug)) slug = `${base}-${n++}`;
  used.add(slug);
  return slug;
};

export interface SeededUsers {
  admin: Types.ObjectId;
  manager: Types.ObjectId;
  staff: Types.ObjectId;
  customers: Types.ObjectId[];
}

// ─── Users ────────────────────────────────────────────────────────────────────
export async function seedUsers(customerCount = 8): Promise<SeededUsers> {
  const password = await hashPassword(DEMO_PASSWORD);

  const make = async (role: string, email: string, first: string, last: string) => {
    const doc = await UserModel.findOneAndUpdate(
      { email },
      {
        $set: {
          firstName: first,
          lastName: last,
          email,
          password,
          role,
          status: "active",
          isActive: true,
          emailVerified: true,
          authProvider: "local",
        },
      },
      { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
    );
    return doc!._id;
  };

  const admin = await make(ROLES.ADMIN, "admin@simac.test", "Ada", "Admin");
  const manager = await make(ROLES.MANAGER, "manager@simac.test", "Mary", "Manager");
  const staff = await make(ROLES.STAFF, "staff@simac.test", "Sam", "Staff");

  const customers: Types.ObjectId[] = [];
  for (let i = 0; i < customerCount; i++) {
    const first = faker.person.firstName();
    const last = faker.person.lastName();
    customers.push(
      await make(ROLES.CUSTOMER, `customer${i + 1}@simac.test`, first, last),
    );
  }

  console.log(
    `  ✔ users — 3 staff accounts + ${customers.length} customers (password: ${DEMO_PASSWORD})`,
  );
  return { admin, manager, staff, customers };
}

// ─── Events + registrations ───────────────────────────────────────────────────
export async function seedEvents(users: SeededUsers, count = 8): Promise<void> {
  const used = await loadExistingSlugs(EventModel);
  const categories = ["Workshop", "Summit", "Concert", "Community", "Masterclass"];
  const events = [];

  for (let i = 0; i < count; i++) {
    const title = faker.helpers.arrayElement([
      `${faker.word.adjective()} ${faker.helpers.arrayElement(categories)}`,
      `${faker.company.buzzNoun()} ${faker.helpers.arrayElement(["Festival", "Session", "Showcase"])}`,
    ]);
    const upcoming = i < Math.ceil(count * 0.6);
    const paid = i % 3 === 0;
    const start = upcoming ? futureDate() : pastDate();

    events.push({
      title,
      slug: uniqueSlug(title, used),
      description: paragraphs(3),
      coverImage: { ...demoImage(`event-${i}`), alt: title },
      video: i % 4 === 0 ? "https://www.youtube.com/watch?v=dQw4w9WgXcQ" : null,
      category: faker.helpers.arrayElement(categories),
      startDate: start,
      endDate: new Date(start.getTime() + 3 * 60 * 60 * 1000),
      location: `${faker.location.city()}, Malawi`,
      pricingType: (paid ? "paid" : "free") as "paid" | "free",
      // Integer MINOR units — 2500 is MWK 25.00. Never a float.
      price: paid ? faker.number.int({ min: 10, max: 500 }) * 100 : 0,
      currency: "MWK" as const,
      capacity: i % 4 === 0 ? faker.number.int({ min: 20, max: 200 }) : null,
      status: (upcoming
        ? "published"
        : faker.helpers.arrayElement(["published", "archived"] as const)) as
        | "published"
        | "archived",
      featured: i === 0,
      author: users.admin,
      views: faker.number.int({ min: 0, max: 900 }),
    });
  }

  // create() one at a time rather than insertMany, so the pricing pre-validate
  // hook runs on every document (insertMany skips it).
  const created: HydratedDocument<Event>[] = [];
  for (const e of events) created.push(await EventModel.create(e));
  console.log(`  ✔ events — ${created.length} created (1 featured)`);

  let registrations = 0;
  for (const event of created) {
    if (event.status !== "published") continue;
    const n = faker.number.int({ min: 0, max: 6 });
    const emails = new Set<string>();
    for (let i = 0; i < n; i++) {
      const email = faker.internet.email().toLowerCase();
      if (emails.has(email)) continue; // one active registration per email per event
      emails.add(email);
      const free = event.pricingType === "free";
      await RegistrationModel.create({
        event: event._id,
        name: faker.person.fullName(),
        email,
        phone: faker.phone.number(),
        amount: free ? 0 : event.price,
        currency: event.currency,
        status: faker.helpers.arrayElement(["pending", "confirmed", "confirmed"]),
        paymentStatus: free ? "n_a" : faker.helpers.arrayElement(["unpaid", "paid"]),
      });
      registrations++;
    }
  }
  console.log(`  ✔ registrations — ${registrations} created`);
}

// ─── Blogs / news / gallery ───────────────────────────────────────────────────
export async function seedContent(users: SeededUsers): Promise<void> {
  const blogSlugs = await loadExistingSlugs(BlogModel);
  const blogs = Array.from({ length: 10 }, (_, i) => {
    const title = faker.lorem.sentence({ min: 3, max: 7 }).replace(/\.$/, "");
    const published = i < 7;
    return {
      title,
      slug: uniqueSlug(title, blogSlugs),
      excerpt: faker.lorem.sentences(2),
      content: paragraphs(5),
      coverImage: { ...demoImage(`blog-${i}`), alt: title },
      tags: faker.helpers.arrayElements(
        ["arts", "music", "community", "training", "events"],
        { min: 1, max: 3 },
      ),
      status: published ? "published" : "draft",
      publishedAt: published ? pastDate() : null,
      author: users.manager,
      views: faker.number.int({ min: 0, max: 500 }),
    };
  });
  await BlogModel.insertMany(blogs);
  console.log(`  ✔ blogs — ${blogs.length} created (7 published)`);

  const newsSlugs = await loadExistingSlugs(NewsModel);
  const news = Array.from({ length: 8 }, (_, i) => {
    const title = faker.lorem.sentence({ min: 3, max: 7 }).replace(/\.$/, "");
    const published = i < 6;
    return {
      title,
      slug: uniqueSlug(title, newsSlugs),
      excerpt: faker.lorem.sentences(2),
      content: paragraphs(4),
      coverImage: { ...demoImage(`news-${i}`), alt: title },
      category: faker.helpers.arrayElement(["announcement", "event", "press", "general"]),
      status: published ? "published" : "draft",
      publishedAt: published ? pastDate() : null,
      author: users.staff,
      views: faker.number.int({ min: 0, max: 400 }),
    };
  });
  await NewsModel.insertMany(news);
  console.log(`  ✔ news — ${news.length} created (6 published)`);

  const gallery = Array.from({ length: 14 }, (_, i) => ({
    title: faker.lorem.words({ min: 2, max: 4 }),
    caption: faker.lorem.sentence(),
    album: faker.helpers.arrayElement(["Opening Night", "Workshops 2026", "Community Day"]),
    category: faker.helpers.arrayElement([
      "event",
      "program",
      "community",
      "facility",
      "general",
    ]),
    order: i,
    isPublished: true,
    uploadedBy: users.staff,
    image: { ...demoImage(`gallery-${i}`), width: 1200, height: 800 },
  }));
  await GalleryModel.insertMany(gallery);
  console.log(`  ✔ gallery — ${gallery.length} images created`);
}

// ─── Enquiries ────────────────────────────────────────────────────────────────
export async function seedEnquiries(count = 12): Promise<void> {
  const rows = Array.from({ length: count }, () => ({
    name: faker.person.fullName(),
    email: faker.internet.email().toLowerCase(),
    phone: faker.phone.number(),
    subject: faker.lorem.sentence({ min: 3, max: 6 }),
    message: faker.lorem.paragraphs(2),
    status: faker.helpers.arrayElement(["new", "new", "read", "responded", "closed"]),
  }));
  await EnquiryModel.insertMany(rows);
  console.log(`  ✔ enquiries — ${rows.length} created`);
}

// ─── Community ────────────────────────────────────────────────────────────────
export async function seedCommunity(): Promise<void> {
  const affiliates = Array.from({ length: 6 }, (_, i) => ({
    name: faker.company.name(),
    type: faker.helpers.arrayElement(["partner", "sponsor", "collaborator"]),
    description: faker.lorem.paragraph(),
    collaboration: faker.lorem.sentences(2),
    status: faker.helpers.arrayElement(["active", "active", "on_hold"]),
    logo: demoImage(`affiliate-${i}`).url,
  }));
  await AffiliateModel.insertMany(affiliates);
  console.log(`  ✔ affiliates — ${affiliates.length} created`);

  const volunteers = Array.from({ length: 10 }, () => ({
    fullName: faker.person.fullName(),
    email: faker.internet.email().toLowerCase(),
    phone: faker.phone.number(),
    areaOfExpertise: faker.helpers.arrayElement([
      "Event management",
      "Teaching",
      "Photography",
      "Sound engineering",
    ]),
    reason: faker.lorem.paragraph(),
    status: faker.helpers.arrayElement([
      "pending",
      "under_review",
      "approved",
      "active",
      "rejected",
    ]),
  }));
  await VolunteerModel.insertMany(volunteers);
  console.log(`  ✔ volunteers — ${volunteers.length} created`);

  const donations = Array.from({ length: 12 }, () => ({
    fullName: faker.person.fullName(),
    email: faker.internet.email().toLowerCase(),
    phone: faker.phone.number(),
    amount: faker.number.int({ min: 5, max: 500 }) * 1000,
    currency: "MWK",
    paymentMethod: faker.helpers.arrayElement(["mobile_money", "bank_transfer", "cash"]),
    provider: faker.helpers.arrayElement(["airtel_money", "mpamba", "bank"]),
    status: faker.helpers.arrayElement(["confirmed", "confirmed", "pending", "failed"]),
    txRef: `DEMO-${faker.string.alphanumeric(10).toUpperCase()}`,
  }));
  await DonationModel.insertMany(donations);
  console.log(`  ✔ donations — ${donations.length} created`);

  const inKind = Array.from({ length: 6 }, (_, i) => ({
    reference: `IK-DEMO-${String(i + 1).padStart(4, "0")}`,
    fullName: faker.person.fullName(),
    email: faker.internet.email().toLowerCase(),
    phone: faker.phone.number(),
    categories: faker.helpers.arrayElements(IN_KIND_CATEGORIES, { min: 1, max: 2 }),
    description: faker.lorem.sentences(2),
    quantity: faker.number.int({ min: 1, max: 25 }),
    condition: faker.helpers.arrayElement(IN_KIND_CONDITIONS),
    handover: faker.helpers.arrayElement(IN_KIND_HANDOVERS),
  }));
  await InKindDonationModel.insertMany(inKind);
  console.log(`  ✔ in-kind donations — ${inKind.length} created`);
}

// ─── Applications ─────────────────────────────────────────────────────────────
export async function seedApplications(count = 10): Promise<void> {
  const rows = Array.from({ length: count }, (_, i) => {
    const music = i % 2 === 0;
    return {
      programType: music ? "music" : "arts_culture",
      status: faker.helpers.arrayElement([
        "pending",
        "pending",
        "under_review",
        "approved",
        "rejected",
      ]),
      firstName: faker.person.firstName(),
      lastName: faker.person.lastName(),
      email: faker.internet.email().toLowerCase(),
      phone: faker.phone.number(),
      dateOfBirth: faker.date.birthdate({ min: 16, max: 40, mode: "age" }),
      gender: faker.helpers.arrayElement(["male", "female"]),
      ...(music
        ? {
            skillLevel: faker.helpers.arrayElement([
              "beginner",
              "intermediate",
              "advanced",
            ]),
            ownInstrument: faker.helpers.arrayElement(["yes", "no"]),
            preferredTrack: faker.helpers.arrayElement([
              "performance",
              "production",
              "theory",
              "composition",
            ]),
          }
        : {
            coursePreference: faker.helpers.arrayElement([
              "dance",
              "visual_arts",
              "textile",
            ]),
            primaryInterest: faker.helpers.arrayElement([
              "performing",
              "teaching",
              "exhibiting",
            ]),
          }),
    };
  });
  await ApplicationModel.insertMany(rows);
  console.log(`  ✔ applications — ${rows.length} created`);
}

// ─── Settings singleton ───────────────────────────────────────────────────────
export async function seedSettings(): Promise<void> {
  await SettingsModel.findOneAndUpdate(
    {},
    {
      $set: {
        siteName: "SIMAC",
        tagline: "School of Innovation, Music, Arts and Culture",
        contactEmail: "hello@simac.test",
        contactPhone: "+265 000 000 000",
        address: "Blantyre, Malawi",
        aboutShort: faker.lorem.paragraph(),
        maintenanceMode: false,
        socialLinks: {
          facebook: "https://facebook.com/simac",
          instagram: "https://instagram.com/simac",
          youtube: "https://youtube.com/@simac",
          twitter: "",
          linkedin: "",
          tiktok: "",
        },
      },
    },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
  );
  console.log("  ✔ settings — singleton upserted");
}
