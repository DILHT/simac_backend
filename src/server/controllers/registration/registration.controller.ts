import type { Request, Response } from "express";
import { Types } from "mongoose";
import { RegistrationModel } from "@/server/models/registration";
import { EventModel } from "@/server/models/event";
import { UserModel } from "@/server/models/user";
import { asyncHandler } from "@/server/utils/asyncHandler";
import { ApiError } from "@/server/utils/ApiError";
import { sendResponse } from "@/server/utils/ApiResponse";
import { getPagination, getPaginationMeta } from "@/server/utils/pagination";
import { param } from "@/server/utils/params";
import { escapeHtml } from "@/server/utils/escapeHtml";
import { containsMatcher } from "@/server/utils/escapeRegex";
import { sendEmail } from "@/config/email";
import {
  assertEventOpenForRegistration,
  assertCapacityAvailable,
  resolvePaymentSnapshot,
  isDuplicateKeyError,
} from "@/server/utils/registration.utils";
import { ACTIVE_REGISTRATION_STATUSES } from "@/types/registration.types";
import { MANAGEMENT_ROLES } from "@/types/roles";
import { notify } from "@/server/controllers/notification/notification.controller";
import type {
  CreateRegistrationDTO,
  UpdateRegistrationDTO,
  ListRegistrationsQueryDTO,
} from "@/server/validations/registration";

const findRegistrationOrFail = async (rawId: string | string[]) => {
  const id = param(rawId);
  if (!Types.ObjectId.isValid(id)) {
    throw new ApiError(400, "Invalid registration id");
  }
  const registration = await RegistrationModel.findById(id);
  if (!registration) throw new ApiError(404, "Registration not found");
  return registration;
};

/** Money for humans: 25000 minor units -> "MWK 250.00". */
const formatAmount = (amount: number, currency: string): string =>
  `${currency} ${(amount / 100).toFixed(2)}`;

// ═════ PUBLIC ═══════════════════════════════════════════════════
/**
 * POST /api/v1/registrations
 * Public, capture-only. No payment is taken here — paymentRef stays null and
 * paymentStatus is either "unpaid" (paid event, awaiting the payment
 * integration) or "n_a" (free event).
 */
export const createRegistration = asyncHandler(
  async (req: Request, res: Response) => {
    const body = req.body as CreateRegistrationDTO;

    const event = await EventModel.findById(body.eventId);
    if (!event) throw new ApiError(404, "Event not found");

    // Event-state gate: cancelled / unpublished / already started.
    assertEventOpenForRegistration(event);

    // Capacity gate. Cancelled registrations free their seat.
    //
    // KNOWN LIMITATION: this is check-then-act, not an atomic reservation.
    // Two simultaneous requests can both read taken === capacity - 1 and both
    // insert, overselling by one. The unique index stops the same person
    // double-booking but cannot stop two different people racing. Fixing it
    // properly needs a transaction or an atomic seat counter on the event —
    // deliberately out of scope here, flagged for the payment work.
    if (event.capacity != null) {
      const taken = await RegistrationModel.countDocuments({
        event: event._id,
        // Same active set the partial unique index uses, so "occupies a seat"
        // means exactly one thing across the codebase.
        status: { $in: [...ACTIVE_REGISTRATION_STATUSES] },
      });
      assertCapacityAvailable(event.capacity, taken);
    }

    const snapshot = resolvePaymentSnapshot(event);

    let registrationId: string;
    try {
      const registration = await RegistrationModel.create({
        event: event._id,
        name: body.name,
        email: body.email,
        phone: body.phone ?? null,
        amount: snapshot.amount,
        currency: snapshot.currency,
        status: "pending",
        paymentStatus: snapshot.paymentStatus,
        paymentRef: null, // inert until the payment integration lands
        ipAddress: req.ip ?? null,
      });
      registrationId = registration._id.toString();
    } catch (err) {
      if (isDuplicateKeyError(err)) {
        throw new ApiError(409, "You're already registered for this event.");
      }
      throw err;
    }

    // Fire-and-forget — a mail hiccup must never fail a captured registration.
    void notifyOfRegistration({
      registrantName: body.name,
      registrantEmail: body.email,
      eventTitle: event.title,
      eventLocation: event.location,
      startDate: event.startDate,
      amount: snapshot.amount,
      currency: snapshot.currency,
      isFree: snapshot.paymentStatus === "n_a",
    });

    await notify({
      type: "REGISTRATION",
      title: `New registration for ${event.title}`,
      message: `${body.name} registered.`,
      link: `/admin/events/${String(event._id)}/registrations`,
      permission: "REGISTRATION_READ",
      resource: "Registration",
      resourceId: String(registrationId),
    });

    return sendResponse(res, {
      statusCode: 201,
      message: "Registration received. Check your email for confirmation.",
      data: { id: registrationId },
    });
  },
);

interface RegistrationNotice {
  registrantName: string;
  registrantEmail: string;
  eventTitle: string;
  eventLocation: string;
  startDate: Date;
  amount: number;
  currency: string;
  isFree: boolean;
}

/**
 * Confirm to the registrant and notify staff. Best-effort: logs on failure,
 * never throws.
 *
 * EVERY interpolated value is escaped. These strings are attacker-controlled
 * (a public endpoint), and an email body is raw HTML with no sanitiser
 * downstream.
 */
const notifyOfRegistration = async (
  notice: RegistrationNotice,
): Promise<void> => {
  try {
    const name = escapeHtml(notice.registrantName);
    const email = escapeHtml(notice.registrantEmail);
    const title = escapeHtml(notice.eventTitle);
    const location = escapeHtml(notice.eventLocation);
    const when = escapeHtml(notice.startDate.toUTCString());
    const cost = notice.isFree
      ? "Free"
      : escapeHtml(formatAmount(notice.amount, notice.currency));

    const details = `
        <p><strong>Event:</strong> ${title}</p>
        <p><strong>When:</strong> ${when}</p>
        <p><strong>Where:</strong> ${location}</p>
        <p><strong>Cost:</strong> ${cost}</p>
    `;

    const registrantHtml = `
      <div style="font-family: sans-serif;">
        <h2 style="color:#5C1B23;">You're registered</h2>
        <p>Hi ${name}, we've received your registration.</p>
        ${details}
        ${
          notice.isFree
            ? "<p>Nothing further to pay — see you there.</p>"
            : "<p>Payment details will follow separately.</p>"
        }
      </div>
    `;

    const adminHtml = `
      <div style="font-family: sans-serif;">
        <h2 style="color:#5C1B23;">New event registration</h2>
        <p><strong>From:</strong> ${name} (${email})</p>
        ${details}
        <p>Log in to the admin dashboard to view all registrations.</p>
      </div>
    `;

    const admins = await UserModel.find({
      role: { $in: [...MANAGEMENT_ROLES] },
      status: "active",
    })
      .select("email")
      .lean();

    // sendEmail resolves with { ok: false } rather than throwing, so the
    // surrounding try/catch would never see a delivery failure. Inspect the
    // results explicitly or a registrant silently never gets their confirmation.
    const results = await Promise.all([
      sendEmail({
        to: notice.registrantEmail,
        subject: `Registration confirmed: ${notice.eventTitle}`,
        html: registrantHtml,
        text: `Hi ${notice.registrantName}, your registration for ${notice.eventTitle} on ${notice.startDate.toUTCString()} is received.`,
      }),
      ...admins.map((a) =>
        sendEmail({
          to: a.email,
          subject: `New registration: ${notice.eventTitle}`,
          html: adminHtml,
          text: `${notice.registrantName} (${notice.registrantEmail}) registered for ${notice.eventTitle}.`,
        }),
      ),
    ]);

    const failed = results.filter((r) => !r.ok);
    if (failed.length > 0) {
      console.error(
        `[registration] ${failed.length}/${results.length} notification email(s) failed:`,
        failed.map((r) => r.error).join("; "),
      );
    }
  } catch (err) {
    console.error("Failed to send registration notifications:", err);
  }
};

// ═════ ADMIN ════════════════════════════════════════════════════
const buildListFilter = (
  query: ListRegistrationsQueryDTO,
): Record<string, unknown> => {
  const filter: Record<string, unknown> = {};
  if (query.eventId && Types.ObjectId.isValid(query.eventId)) {
    filter.event = new Types.ObjectId(query.eventId);
  }
  if (query.status) filter.status = query.status;
  if (query.search) {
    // Escaped: raw user input in a RegExp blocks the whole event loop on a
    // backtracking pattern. See escapeRegex.
    const rx = containsMatcher(query.search);
    filter.$or = [{ name: rx }, { email: rx }];
  }
  return filter;
};

export const listRegistrations = asyncHandler(
  async (req: Request, res: Response) => {
    const query = req.query as unknown as ListRegistrationsQueryDTO;
    const { page, limit, skip } = getPagination(req.query);

    const filter = buildListFilter(query);

    const [items, total] = await Promise.all([
      RegistrationModel.find(filter)
        // Phone is select:false on the model. These list routes are staff-only
        // behind REGISTRATION_READ, and the attendee list is useless for making
        // contact without it. ipAddress stays hidden.
        .select("+phone")
        .populate("event", "title slug startDate location")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      RegistrationModel.countDocuments(filter),
    ]);

    return sendResponse(res, {
      statusCode: 200,
      message: "Registrations fetched successfully",
      data: items,
      meta: getPaginationMeta(total, page, limit),
    });
  },
);

/** GET /api/v1/registrations/event/:eventId — everyone signed up for one event. */
export const listRegistrationsForEvent = asyncHandler(
  async (req: Request, res: Response) => {
    const eventId = param(req.params.eventId);
    if (!Types.ObjectId.isValid(eventId)) {
      throw new ApiError(400, "Invalid event id");
    }
    const { page, limit, skip } = getPagination(req.query);

    const filter = { event: new Types.ObjectId(eventId) };

    const [items, total] = await Promise.all([
      RegistrationModel.find(filter)
        // Same staff-only opt-in as listRegistrations — see the note there.
        .select("+phone")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      RegistrationModel.countDocuments(filter),
    ]);

    return sendResponse(res, {
      statusCode: 200,
      message: "Registrations fetched successfully",
      data: items,
      meta: getPaginationMeta(total, page, limit),
    });
  },
);

export const getRegistrationById = asyncHandler(
  async (req: Request, res: Response) => {
    const id = param(req.params.id);
    if (!Types.ObjectId.isValid(id)) {
      throw new ApiError(400, "Invalid registration id");
    }
    // Staff viewing one registration need the phone to make contact; ipAddress
    // stays hidden.
    const registration = await RegistrationModel.findById(id)
      .select("+phone")
      .populate("event", "title slug startDate location")
      .lean();
    if (!registration) throw new ApiError(404, "Registration not found");

    return sendResponse(res, {
      statusCode: 200,
      message: "Registration fetched successfully",
      data: registration,
    });
  },
);

export const updateRegistration = asyncHandler(
  async (req: Request, res: Response) => {
    const registration = await findRegistrationOrFail(req.params.id);
    const body = req.body as UpdateRegistrationDTO;

    if (body.status !== undefined) registration.status = body.status;

    // Reactivating a cancelled registration can now collide: the partial index
    // only covers active rows, so moving cancelled -> pending/confirmed when an
    // active row already exists for this event+email raises E11000. Without
    // this catch that surfaces as a 500.
    try {
      await registration.save();
    } catch (err) {
      if (isDuplicateKeyError(err)) {
        throw new ApiError(
          409,
          "This person already has an active registration for this event.",
        );
      }
      throw err;
    }

    await registration.populate("event", "title slug startDate location");

    return sendResponse(res, {
      statusCode: 200,
      message: "Registration updated successfully",
      data: registration,
    });
  },
);

export const deleteRegistration = asyncHandler(
  async (req: Request, res: Response) => {
    const registration = await findRegistrationOrFail(req.params.id);
    await registration.deleteOne();
    return sendResponse(res, {
      statusCode: 200,
      message: "Registration deleted successfully",
      data: { id: registration._id.toString() },
    });
  },
);
