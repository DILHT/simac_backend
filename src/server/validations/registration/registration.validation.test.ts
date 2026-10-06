// src/server/validations/registration/registration.validation.test.ts
//
// Runner-agnostic (jest/vitest). Covers the registration request contract,
// the event-state + capacity gates, the payment snapshot, the duplicate-key
// path behind the 409, and the HTML escaping applied to notification emails.

import { describe, it, expect } from "vitest";
import {
  createRegistrationSchema,
  updateRegistrationSchema,
  listRegistrationsQuerySchema,
} from "./registration.validation";
import { RegistrationModel } from "@/server/models/registration";
import { escapeHtml } from "@/server/utils/escapeHtml";
import {
  assertEventOpenForRegistration,
  assertCapacityAvailable,
  resolvePaymentSnapshot,
  isDuplicateKeyError,
  type RegistrableEvent,
} from "@/server/utils/registration.utils";
import { ApiError } from "@/server/utils/ApiError";

const EVENT_ID = "507f1f77bcf86cd799439011";

const baseBody = {
  name: "Chikondi Banda",
  email: "chikondi@example.com",
  eventId: EVENT_ID,
};

const parseCreate = (body: Record<string, unknown>) =>
  createRegistrationSchema.safeParse({ body: { ...baseBody, ...body } });

/** Capture the ApiError thrown by fn, or undefined if it did not throw. */
const catchApiError = (fn: () => void): ApiError | undefined => {
  try {
    fn();
    return undefined;
  } catch (err) {
    return err instanceof ApiError ? err : undefined;
  }
};

const futureEvent = (
  over: Partial<RegistrableEvent> = {},
): RegistrableEvent => ({
  status: "published",
  startDate: new Date(Date.now() + 86_400_000), // tomorrow
  pricingType: "free",
  price: 0,
  currency: "MWK",
  capacity: null,
  ...over,
});

// ─── Request contract ───────────────────────────────────────────
describe("createRegistrationSchema", () => {
  it("accepts a minimal valid body", () => {
    expect(parseCreate({}).success).toBe(true);
  });

  it("lowercases and trims the email", () => {
    const result = parseCreate({ email: "  MiXeD@Example.COM  " });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.body.email).toBe("mixed@example.com");
    }
  });

  it("rejects an invalid email", () => {
    expect(parseCreate({ email: "not-an-email" }).success).toBe(false);
  });

  it("rejects a missing name", () => {
    expect(parseCreate({ name: "   " }).success).toBe(false);
  });

  it("rejects a name over 120 chars", () => {
    expect(parseCreate({ name: "x".repeat(121) }).success).toBe(false);
  });

  it("rejects a malformed eventId", () => {
    expect(parseCreate({ eventId: "not-an-objectid" }).success).toBe(false);
  });

  it("treats phone as optional", () => {
    expect(parseCreate({ phone: undefined }).success).toBe(true);
    expect(parseCreate({ phone: "+265991234567" }).success).toBe(true);
  });

  it("rejects an over-long phone", () => {
    expect(parseCreate({ phone: "1".repeat(31) }).success).toBe(false);
  });

  it("ignores a client-supplied status (not in the schema)", () => {
    const result = parseCreate({ status: "confirmed" });
    expect(result.success).toBe(true);
    if (result.success) {
      expect("status" in result.data.body).toBe(false);
    }
  });

  it("ignores a client-supplied paymentStatus or amount", () => {
    const result = parseCreate({ paymentStatus: "paid", amount: 999999 });
    expect(result.success).toBe(true);
    if (result.success) {
      expect("paymentStatus" in result.data.body).toBe(false);
      expect("amount" in result.data.body).toBe(false);
    }
  });
});

describe("updateRegistrationSchema", () => {
  const params = { id: EVENT_ID };

  it("rejects an empty body", () => {
    expect(
      updateRegistrationSchema.safeParse({ body: {}, params }).success,
    ).toBe(false);
  });

  it("accepts a status change", () => {
    expect(
      updateRegistrationSchema.safeParse({
        body: { status: "confirmed" },
        params,
      }).success,
    ).toBe(true);
  });

  it("rejects an unknown status", () => {
    expect(
      updateRegistrationSchema.safeParse({
        body: { status: "refunded" },
        params,
      }).success,
    ).toBe(false);
  });
});

describe("listRegistrationsQuerySchema", () => {
  it("accepts filters", () => {
    expect(
      listRegistrationsQuerySchema.safeParse({
        query: { eventId: EVENT_ID, status: "pending", search: "banda" },
      }).success,
    ).toBe(true);
  });

  it("rejects a malformed event filter", () => {
    expect(
      listRegistrationsQuerySchema.safeParse({ query: { eventId: "nope" } })
        .success,
    ).toBe(false);
  });
});

// ─── Event-state gate ───────────────────────────────────────────
describe("assertEventOpenForRegistration", () => {
  it("allows a published, future event", () => {
    expect(() => assertEventOpenForRegistration(futureEvent())).not.toThrow();
  });

  it("rejects a draft event with 400", () => {
    const err = catchApiError(() =>
      assertEventOpenForRegistration(futureEvent({ status: "draft" })),
    );
    expect(err?.statusCode).toBe(400);
    expect(err?.message).toMatch(/not open for registration/i);
  });

  it("rejects an archived event with 400", () => {
    expect(
      catchApiError(() =>
        assertEventOpenForRegistration(futureEvent({ status: "archived" })),
      )?.statusCode,
    ).toBe(400);
  });

  it("rejects a cancelled event with its own message", () => {
    const err = catchApiError(() =>
      assertEventOpenForRegistration(futureEvent({ status: "cancelled" })),
    );
    expect(err?.statusCode).toBe(400);
    expect(err?.message).toMatch(/has been cancelled/i);
  });

  it("rejects a past event with 400", () => {
    const err = catchApiError(() =>
      assertEventOpenForRegistration(
        futureEvent({ startDate: new Date(Date.now() - 86_400_000) }),
      ),
    );
    expect(err?.statusCode).toBe(400);
    expect(err?.message).toMatch(/has passed/i);
  });
});

// ─── Capacity gate ──────────────────────────────────────────────
describe("assertCapacityAvailable", () => {
  it("allows unlimited capacity (null)", () => {
    expect(() => assertCapacityAvailable(null, 10_000)).not.toThrow();
    expect(() => assertCapacityAvailable(undefined, 10_000)).not.toThrow();
  });

  it("allows a seat when under capacity", () => {
    expect(() => assertCapacityAvailable(100, 99)).not.toThrow();
  });

  it("rejects with 409 when exactly full", () => {
    const err = catchApiError(() => assertCapacityAvailable(100, 100));
    expect(err?.statusCode).toBe(409);
    expect(err?.message).toMatch(/full/i);
  });

  it("rejects with 409 when oversold", () => {
    expect(
      catchApiError(() => assertCapacityAvailable(100, 101))?.statusCode,
    ).toBe(409);
  });
});

// ─── Payment snapshot ───────────────────────────────────────────
describe("resolvePaymentSnapshot", () => {
  it("marks a FREE event as n_a with amount 0", () => {
    const snap = resolvePaymentSnapshot(
      futureEvent({ pricingType: "free", price: 0 }),
    );
    expect(snap.paymentStatus).toBe("n_a");
    expect(snap.amount).toBe(0);
  });

  it("zeroes the amount for a free event even if a price lingers", () => {
    const snap = resolvePaymentSnapshot(
      futureEvent({ pricingType: "free", price: 9999 }),
    );
    expect(snap.paymentStatus).toBe("n_a");
    expect(snap.amount).toBe(0);
  });

  it("marks a PAID event unpaid and snapshots the price", () => {
    const snap = resolvePaymentSnapshot(
      futureEvent({ pricingType: "paid", price: 25000, currency: "MWK" }),
    );
    expect(snap.paymentStatus).toBe("unpaid");
    expect(snap.amount).toBe(25000);
    expect(snap.currency).toBe("MWK");
  });

  it("carries the event currency through", () => {
    const snap = resolvePaymentSnapshot(
      futureEvent({ pricingType: "paid", price: 5000, currency: "USD" }),
    );
    expect(snap.currency).toBe("USD");
  });
});

// ─── Duplicate registration (the 409 path) ──────────────────────
describe("duplicate registration", () => {
  it("declares a PARTIAL unique index on { event, email } excluding cancelled", () => {
    const indexes = RegistrationModel.schema.indexes() as Array<
      [
        Record<string, unknown>,
        (
          | {
              unique?: boolean;
              partialFilterExpression?: { status?: { $in?: string[] } };
            }
          | undefined
        ),
      ]
    >;
    const unique = indexes.find(
      ([fields, options]) =>
        fields.event === 1 && fields.email === 1 && options?.unique === true,
    );
    expect(unique).toBeDefined();

    // The constraint must cover only active rows, so cancelled ones are exempt.
    const covered = unique?.[1]?.partialFilterExpression?.status?.$in;
    expect(covered).toBeDefined();
    expect(covered).toContain("pending");
    expect(covered).toContain("confirmed");
    expect(covered).not.toContain("cancelled");
  });

  it("recognises a Mongo E11000 duplicate-key error", () => {
    expect(isDuplicateKeyError({ code: 11000 })).toBe(true);
  });

  it("does not mistake other errors for duplicates", () => {
    expect(isDuplicateKeyError({ code: 121 })).toBe(false);
    expect(isDuplicateKeyError(new Error("boom"))).toBe(false);
    expect(isDuplicateKeyError(null)).toBe(false);
    expect(isDuplicateKeyError(undefined)).toBe(false);
    expect(isDuplicateKeyError("11000")).toBe(false);
  });
});

// ─── Model defaults ─────────────────────────────────────────────
describe("RegistrationModel defaults", () => {
  it("defaults to pending / unpaid with an inert paymentRef", async () => {
    const doc = new RegistrationModel({
      event: EVENT_ID,
      name: "Chikondi Banda",
      email: "chikondi@example.com",
    });
    await doc.validate();
    expect(doc.status).toBe("pending");
    expect(doc.paymentStatus).toBe("unpaid");
    expect(doc.paymentRef).toBeNull();
    expect(doc.amount).toBe(0);
    expect(doc.currency).toBe("MWK");
  });

  it("rejects an unknown status", async () => {
    const doc = new RegistrationModel({
      event: EVENT_ID,
      name: "x",
      email: "x@example.com",
      status: "refunded",
    });
    await expect(doc.validate()).rejects.toThrow();
  });
});

// ─── Email HTML escaping ────────────────────────────────────────
describe("escapeHtml (email injection guard)", () => {
  it("escapes an img/onerror payload in a registrant name", () => {
    const out = escapeHtml('<img src=x onerror="steal()">');
    expect(out).toBe("&lt;img src=x onerror=&quot;steal()&quot;&gt;");
    expect(out).not.toContain("<img");
    expect(out).not.toMatch(/<[a-z]/i);
  });

  it("escapes a script tag", () => {
    const out = escapeHtml("<script>alert(1)</script>");
    expect(out).not.toMatch(/<script/i);
    expect(out).toContain("&lt;script&gt;");
  });

  it("escapes single and double quotes (attribute breakouts)", () => {
    expect(escapeHtml(`" onmouseover='x'`)).toBe(
      "&quot; onmouseover=&#39;x&#39;",
    );
  });

  it("escapes ampersands first, without double-escaping", () => {
    expect(escapeHtml("Tom & Jerry")).toBe("Tom &amp; Jerry");
    expect(escapeHtml("&lt;")).toBe("&amp;lt;");
  });

  it("leaves ordinary names untouched", () => {
    expect(escapeHtml("Chikondi Banda")).toBe("Chikondi Banda");
  });

  it("returns an empty string for null/undefined", () => {
    expect(escapeHtml(null)).toBe("");
    expect(escapeHtml(undefined)).toBe("");
  });
});
