// src/server/validations/event/event.validation.test.ts
//
// Runner-agnostic: works under Jest or Vitest. Under Jest the globals already
// exist; the vitest import below is harmless there only if you strip it, so
// keep it while the project runs vitest.
//
// Covers the money invariant (paid events must cost something), the date
// format contract with the frontend picker, capacity bounds, and the fact
// that a non-YouTube link survives validation but is nulled by the
// controller's normaliser.

import { describe, it, expect } from "vitest";
import {
  createEventSchema,
  updateEventSchema,
  listEventsQuerySchema,
} from "./event.validation";
import { normalizeYouTube } from "@/server/utils/youtube";
import { EventModel } from "@/server/models/event";

const START = "2026-10-01T09:00:00.000Z";

/** A minimal valid create body; spread and override per test. */
const baseBody = {
  title: "Malawi Arts Summit",
  description: "<p>A gathering of artists.</p>",
  category: "Summit",
  startDate: START,
  location: "Lilongwe",
};

const parseCreate = (body: Record<string, unknown>) =>
  createEventSchema.safeParse({ body: { ...baseBody, ...body } });

describe("createEventSchema — pricing", () => {
  it("rejects a paid event priced at 0", () => {
    const result = parseCreate({ pricingType: "paid", price: 0 });
    expect(result.success).toBe(false);
    if (!result.success) {
      const issue = result.error.issues.find((i) => i.path.includes("price"));
      expect(issue?.message).toMatch(/greater than 0/i);
    }
  });

  it("rejects a paid event with a negative price", () => {
    expect(parseCreate({ pricingType: "paid", price: -500 }).success).toBe(
      false,
    );
  });

  it("accepts a paid event with a positive price", () => {
    const result = parseCreate({ pricingType: "paid", price: 25000 });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.body.price).toBe(25000);
  });

  it("rejects a fractional price (minor units are integers)", () => {
    const result = parseCreate({ pricingType: "paid", price: 25.5 });
    expect(result.success).toBe(false);
  });

  it("coerces a numeric string price to an integer", () => {
    const result = parseCreate({ pricingType: "paid", price: "25000" });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.body.price).toBe(25000);
  });

  it("accepts a free event with no price at all", () => {
    const result = parseCreate({ pricingType: "free" });
    expect(result.success).toBe(true);
  });

  it("accepts a free event that still carries a price (model zeroes it)", () => {
    const result = parseCreate({ pricingType: "free", price: 9999 });
    expect(result.success).toBe(true);
  });

  it("defaults are absent from validation output — controller supplies them", () => {
    const result = parseCreate({});
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.body.pricingType).toBeUndefined();
      expect(result.data.body.currency).toBeUndefined();
    }
  });
});

describe("createEventSchema — dates", () => {
  it("rejects a non-ISO startDate", () => {
    const result = parseCreate({ startDate: "next tuesday" });
    expect(result.success).toBe(false);
  });

  it("rejects a date-only startDate", () => {
    expect(parseCreate({ startDate: "2026-10-01" }).success).toBe(false);
  });

  it("accepts a UTC ISO startDate", () => {
    expect(parseCreate({ startDate: START }).success).toBe(true);
  });

  it("accepts an ISO startDate with a UTC offset", () => {
    expect(
      parseCreate({ startDate: "2026-10-01T09:00:00+02:00" }).success,
    ).toBe(true);
  });

  it("rejects an endDate before startDate", () => {
    const result = parseCreate({ endDate: "2026-09-30T09:00:00.000Z" });
    expect(result.success).toBe(false);
  });

  it("accepts an endDate after startDate", () => {
    expect(parseCreate({ endDate: "2026-10-02T17:00:00.000Z" }).success).toBe(
      true,
    );
  });

  it("accepts a null endDate", () => {
    expect(parseCreate({ endDate: null }).success).toBe(true);
  });
});

describe("createEventSchema — capacity", () => {
  it("rejects capacity 0", () => {
    const result = parseCreate({ capacity: 0 });
    expect(result.success).toBe(false);
  });

  it("rejects a fractional capacity", () => {
    expect(parseCreate({ capacity: 10.5 }).success).toBe(false);
  });

  it("accepts null capacity (unlimited)", () => {
    const result = parseCreate({ capacity: null });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.body.capacity).toBeNull();
  });

  it("accepts a positive integer capacity", () => {
    expect(parseCreate({ capacity: 150 }).success).toBe(true);
  });
});

describe("createEventSchema — category is free text", () => {
  it("accepts a category outside the suggestion list", () => {
    expect(parseCreate({ category: "Poetry Slam" }).success).toBe(true);
  });

  it("rejects an empty category", () => {
    expect(parseCreate({ category: "   " }).success).toBe(false);
  });

  it("rejects a category over 60 chars", () => {
    expect(parseCreate({ category: "x".repeat(61) }).success).toBe(false);
  });
});

describe("video field — validation vs normalisation", () => {
  it("a non-YouTube URL PASSES validation (it is a valid URL)", () => {
    const result = parseCreate({ video: "https://evil.com/x" });
    expect(result.success).toBe(true);
  });

  it("...but the controller's normaliser turns it into null", () => {
    expect(normalizeYouTube("https://evil.com/x")).toBeNull();
  });

  it("rejects a non-URL string outright", () => {
    expect(parseCreate({ video: "not a url" }).success).toBe(false);
  });

  it("allows an empty string so an admin can clear the field", () => {
    expect(parseCreate({ video: "" }).success).toBe(true);
    expect(normalizeYouTube("")).toBeNull();
  });

  it("normalises every accepted YouTube form to the canonical watch URL", () => {
    const canonical = "https://www.youtube.com/watch?v=dQw4w9WgXcQ";
    expect(
      normalizeYouTube("https://www.youtube.com/watch?v=dQw4w9WgXcQ"),
    ).toBe(canonical);
    expect(normalizeYouTube("https://youtu.be/dQw4w9WgXcQ")).toBe(canonical);
    expect(normalizeYouTube("https://www.youtube.com/shorts/dQw4w9WgXcQ")).toBe(
      canonical,
    );
    expect(normalizeYouTube("https://m.youtube.com/watch?v=dQw4w9WgXcQ")).toBe(
      canonical,
    );
  });

  it("rejects a javascript: URL that merely mentions youtube", () => {
    expect(normalizeYouTube("javascript:alert('youtube.com')")).toBeNull();
  });

  it("rejects a lookalike host", () => {
    expect(
      normalizeYouTube("https://youtube.com.evil.com/watch?v=dQw4w9WgXcQ"),
    ).toBeNull();
  });
});

describe("updateEventSchema", () => {
  const params = { id: "507f1f77bcf86cd799439011" };

  it("rejects an empty update body", () => {
    const result = updateEventSchema.safeParse({ body: {}, params });
    expect(result.success).toBe(false);
  });

  it("accepts a single-field update", () => {
    const result = updateEventSchema.safeParse({
      body: { title: "Renamed" },
      params,
    });
    expect(result.success).toBe(true);
  });

  it("rejects paid + price 0 on update too", () => {
    const result = updateEventSchema.safeParse({
      body: { pricingType: "paid", price: 0 },
      params,
    });
    expect(result.success).toBe(false);
  });

  it("allows flipping to paid without resending price (model is the backstop)", () => {
    const result = updateEventSchema.safeParse({
      body: { pricingType: "paid" },
      params,
    });
    expect(result.success).toBe(true);
  });

  it("rejects a malformed id", () => {
    const result = updateEventSchema.safeParse({
      body: { title: "x" },
      params: { id: "nope" },
    });
    expect(result.success).toBe(false);
  });
});

describe("listEventsQuerySchema", () => {
  it("accepts the timeframe values", () => {
    for (const timeframe of ["upcoming", "past", "all"]) {
      expect(
        listEventsQuerySchema.safeParse({ query: { timeframe } }).success,
      ).toBe(true);
    }
  });

  it("rejects an unknown timeframe", () => {
    expect(
      listEventsQuerySchema.safeParse({ query: { timeframe: "soon" } }).success,
    ).toBe(false);
  });

  it("treats featured as a string enum, not a coerced boolean", () => {
    expect(
      listEventsQuerySchema.safeParse({ query: { featured: "false" } }).success,
    ).toBe(true);
    expect(
      listEventsQuerySchema.safeParse({ query: { featured: "maybe" } }).success,
    ).toBe(false);
  });

  it("rejects an unsupported sortBy", () => {
    expect(
      listEventsQuerySchema.safeParse({ query: { sortBy: "price" } }).success,
    ).toBe(false);
  });
});

// ─── Model-level pricing invariant ──────────────────────────────
// doc.validate() runs validators AND pre("validate") middleware without
// needing a live database connection.
describe("EventModel pricing invariant", () => {
  const baseDoc = {
    title: "Malawi Arts Summit",
    slug: "malawi-arts-summit",
    description: "<p>A gathering.</p>",
    category: "Summit",
    startDate: new Date(START),
    location: "Lilongwe",
    author: "507f1f77bcf86cd799439011",
  };

  it("forces price to 0 on a free event even if one was supplied", async () => {
    const doc = new EventModel({
      ...baseDoc,
      pricingType: "free",
      price: 9999,
    });
    await doc.validate();
    expect(doc.price).toBe(0);
  });

  it("rejects a paid event priced at 0", async () => {
    const doc = new EventModel({ ...baseDoc, pricingType: "paid", price: 0 });
    await expect(doc.validate()).rejects.toThrow(/greater than 0/i);
  });

  it("accepts a paid event with a positive integer price", async () => {
    const doc = new EventModel({
      ...baseDoc,
      pricingType: "paid",
      price: 25000,
    });
    await expect(doc.validate()).resolves.toBeUndefined();
    expect(doc.price).toBe(25000);
  });

  it("rejects a fractional price at the model layer", async () => {
    const doc = new EventModel({
      ...baseDoc,
      pricingType: "paid",
      price: 25.5,
    });
    await expect(doc.validate()).rejects.toThrow();
  });

  it("defaults to a free event at 0 with capacity unlimited", async () => {
    const doc = new EventModel(baseDoc);
    await doc.validate();
    expect(doc.pricingType).toBe("free");
    expect(doc.price).toBe(0);
    expect(doc.capacity).toBeNull();
    expect(doc.currency).toBe("MWK");
    expect(doc.status).toBe("draft");
    expect(doc.featured).toBe(false);
  });

  it("rejects capacity below 1 at the model layer", async () => {
    const doc = new EventModel({ ...baseDoc, capacity: 0 });
    await expect(doc.validate()).rejects.toThrow();
  });
});
