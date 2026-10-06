import type { Request, Response } from "express";
import { Types } from "mongoose";
import { EventModel } from "@/server/models/event";
import { RegistrationModel } from "@/server/models/registration";
import { ACTIVE_REGISTRATION_STATUSES } from "@/types/registration.types";
import { asyncHandler } from "@/server/utils/asyncHandler";
import { ApiError } from "@/server/utils/ApiError";
import { sendResponse } from "@/server/utils/ApiResponse";
import { getPagination, getPaginationMeta } from "@/server/utils/pagination";
import { applySearch } from "@/server/utils/searchFilter";
import { generateUniqueSlug } from "@/server/utils/slugify";
import { sanitizeHtml } from "@/server/utils/sanitizeHtml";
import { param } from "@/server/utils/params";
import { normalizeYouTube } from "@/server/utils/youtube";
import {
  uploadBufferToCloudinary,
  deleteFromCloudinary,
} from "@/server/middleware/upload";
import { CLOUDINARY_FOLDERS } from "@/config/cloudinary";
import type {
  CreateEventDTO,
  UpdateEventDTO,
  ListEventsQueryDTO,
} from "@/server/validations/event";

const findEventOrFail = async (rawId: string | string[]) => {
  const id = param(rawId);
  if (!Types.ObjectId.isValid(id)) {
    throw new ApiError(400, "Invalid event id");
  }
  const event = await EventModel.findById(id);
  if (!event) throw new ApiError(404, "Event not found");
  return event;
};

/**
 * Shared query to filter translation.
 *
 * validateRequest applies zod's parsed output to req.query, so schema defaults
 * (timeframe, sortBy, sortOrder) are guaranteed present by the time a handler
 * runs. `featured` stays a string deliberately — see listEventsQuerySchema.
 */
const applyCommonFilters = (
  filter: Record<string, unknown>,
  query: ListEventsQueryDTO,
): void => {
  if (query.category) filter.category = query.category;
  applySearch(filter, query.search, ["title", "description", "location", "category"]);

  // Query strings are text: compare explicitly, never coerce truthiness.
  if (query.featured === "true") filter.featured = true;
  else if (query.featured === "false") filter.featured = false;

  if (query.timeframe === "upcoming") filter.startDate = { $gte: new Date() };
  else if (query.timeframe === "past") filter.startDate = { $lt: new Date() };
};

// ═════ PUBLIC ═══════════════════════════════════════════════════
export const listPublicEvents = asyncHandler(
  async (req: Request, res: Response) => {
    const query = req.query as unknown as ListEventsQueryDTO;
    const { page, limit, skip } = getPagination(req.query);

    const filter: Record<string, unknown> = { status: "published" };
    applyCommonFilters(filter, query);

    const sortBy = query.sortBy ?? "startDate";
    // Ascending by default: soonest-first is the useful order for a listing.
    const sortOrder = query.sortOrder === "desc" ? -1 : 1;

    const [items, total] = await Promise.all([
      EventModel.find(filter)
        // Exclusion projection, so coverImage/video/new fields survive.
        .select("-description")
        .populate("author", "firstName lastName avatar")
        .sort({ [sortBy]: sortOrder })
        .skip(skip)
        .limit(limit)
        .lean(),
      EventModel.countDocuments(filter),
    ]);

    return sendResponse(res, {
      statusCode: 200,
      message: "Events fetched successfully",
      data: items,
      meta: getPaginationMeta(total, page, limit),
    });
  },
);

/**
 * GET /api/v1/events/featured
 * The soonest upcoming featured event, or null. Always 200 - "no featured
 * event" is a normal state for a homepage slot, not a 404.
 */
export const getFeaturedEvent = asyncHandler(
  async (_req: Request, res: Response) => {
    const event = await EventModel.findOne({
      status: "published",
      featured: true,
      startDate: { $gte: new Date() },
    })
      .sort({ startDate: 1 })
      .populate("author", "firstName lastName avatar")
      .lean();

    return sendResponse(res, {
      statusCode: 200,
      message: event
        ? "Featured event fetched successfully"
        : "No featured event",
      data: event ?? null,
    });
  },
);

export const getPublicEventBySlug = asyncHandler(
  async (req: Request, res: Response) => {
    const slug = param(req.params.slug);

    // Deliberately a plain read - no view increment, so a read stays a read.
    const event = await EventModel.findOne({
      slug,
      status: "published",
    }).populate("author", "firstName lastName avatar");

    if (!event) throw new ApiError(404, "Event not found");

    return sendResponse(res, {
      statusCode: 200,
      message: "Event fetched successfully",
      data: event,
    });
  },
);

// ═════ ADMIN ════════════════════════════════════════════════════
export const listAdminEvents = asyncHandler(
  async (req: Request, res: Response) => {
    const query = req.query as unknown as ListEventsQueryDTO;
    const { page, limit, skip } = getPagination(req.query);

    const filter: Record<string, unknown> = {};
    if (query.status) filter.status = query.status;
    applyCommonFilters(filter, query);

    // Newest-created first: an admin opening this list wants what they just
    // added at the top, not the oldest event on record.
    const sortBy = query.sortBy ?? "createdAt";
    const sortOrder = query.sortOrder === "asc" ? 1 : -1;

    const [items, total] = await Promise.all([
      EventModel.find(filter)
        .select("-description")
        .populate("author", "firstName lastName avatar email")
        .sort({ [sortBy]: sortOrder })
        .skip(skip)
        .limit(limit)
        .lean(),
      EventModel.countDocuments(filter),
    ]);

    // How many people are signed up, so the list answers it without opening
    // every row. Counted only for the ids on this page, so the extra query
    // stays bounded by `limit` rather than by the size of the collection.
    // Cancelled registrations are excluded, matching the count that guards
    // deleteEvent — the two must not disagree about what "registered" means.
    const counts = await RegistrationModel.aggregate<{
      _id: Types.ObjectId;
      count: number;
    }>([
      {
        $match: {
          event: { $in: items.map((event) => event._id) },
          status: { $in: [...ACTIVE_REGISTRATION_STATUSES] },
        },
      },
      { $group: { _id: "$event", count: { $sum: 1 } } },
    ]);
    const countByEvent = new Map(
      counts.map((row) => [String(row._id), row.count]),
    );
    const itemsWithCounts = items.map((event) => ({
      ...event,
      registrationCount: countByEvent.get(String(event._id)) ?? 0,
    }));

    return sendResponse(res, {
      statusCode: 200,
      message: "Events fetched successfully",
      data: itemsWithCounts,
      meta: getPaginationMeta(total, page, limit),
    });
  },
);

export const getAdminEventById = asyncHandler(
  async (req: Request, res: Response) => {
    const id = param(req.params.id);
    const event = await EventModel.findById(id)
      .populate("author", "firstName lastName avatar email")
      .lean();
    if (!event) throw new ApiError(404, "Event not found");

    return sendResponse(res, {
      statusCode: 200,
      message: "Event fetched successfully",
      data: event,
    });
  },
);

export const createEvent = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new ApiError(401, "Authentication required");
  const body = req.body as CreateEventDTO;

  const slug = await generateUniqueSlug(body.title, async (candidate) => {
    const exists = await EventModel.exists({ slug: candidate });
    return !!exists;
  });

  const pricingType = body.pricingType ?? "free";
  // Belt-and-braces: the model hook zeroes this too, but never let a stale
  // price ride along on a free event even for the length of one request.
  const price = pricingType === "paid" ? (body.price ?? 0) : 0;

  const event = await EventModel.create({
    title: body.title,
    slug,
    description: sanitizeHtml(body.description),
    video: normalizeYouTube(body.video),
    category: body.category,
    startDate: new Date(body.startDate),
    endDate: body.endDate ? new Date(body.endDate) : null,
    location: body.location,
    pricingType,
    price,
    currency: body.currency ?? "MWK",
    capacity: body.capacity ?? null,
    status: body.status ?? "draft",
    featured: body.featured ?? false,
    author: req.user._id,
    views: 0,
  });

  await event.populate("author", "firstName lastName avatar");

  return sendResponse(res, {
    statusCode: 201,
    message: "Event created successfully",
    data: event,
  });
});

export const updateEvent = asyncHandler(async (req: Request, res: Response) => {
  const event = await findEventOrFail(req.params.id);
  const body = req.body as UpdateEventDTO;

  if (body.title !== undefined) event.title = body.title;
  if (body.description !== undefined) {
    event.description = sanitizeHtml(body.description);
  }
  if (body.video !== undefined) event.video = normalizeYouTube(body.video);
  if (body.category !== undefined) event.category = body.category;
  if (body.startDate !== undefined) event.startDate = new Date(body.startDate);
  if (body.endDate !== undefined) {
    event.endDate = body.endDate ? new Date(body.endDate) : null;
  }
  if (body.location !== undefined) event.location = body.location;
  if (body.pricingType !== undefined) event.pricingType = body.pricingType;
  if (body.price !== undefined) event.price = body.price;
  if (body.currency !== undefined) event.currency = body.currency;
  if (body.capacity !== undefined) event.capacity = body.capacity ?? null;
  if (body.featured !== undefined) event.featured = body.featured;
  if (body.status !== undefined) event.status = body.status;

  // save() (not findOneAndUpdate) so the pricing invariant hook always runs.
  await event.save();
  await event.populate("author", "firstName lastName avatar");

  return sendResponse(res, {
    statusCode: 200,
    message: "Event updated successfully",
    data: event,
  });
});

export const deleteEvent = asyncHandler(async (req: Request, res: Response) => {
  const event = await findEventOrFail(req.params.id);

  // Refuse to delete an event people have signed up for. Deleting it would
  // orphan those rows — they keep an `amount` owed against an event that no
  // longer exists, and every `populate("event")` on them resolves to null.
  // Cancelling the event is the non-destructive path and keeps the audit trail.
  const activeRegistrations = await RegistrationModel.countDocuments({
    event: event._id,
    status: { $in: [...ACTIVE_REGISTRATION_STATUSES] },
  });
  if (activeRegistrations > 0) {
    throw new ApiError(
      409,
      `This event has ${activeRegistrations} active registration(s). Cancel the event instead of deleting it, or remove the registrations first.`,
    );
  }

  // Only cancelled registrations remain; drop them with the event so nothing
  // is left pointing at a missing document.
  await RegistrationModel.deleteMany({ event: event._id });

  const oldPublicId = event.coverImage?.publicId;
  await event.deleteOne();

  // Actually remove the asset - no orphaned Cloudinary billing.
  if (oldPublicId) await deleteFromCloudinary(oldPublicId);

  return sendResponse(res, {
    statusCode: 200,
    message: "Event deleted successfully",
    data: { id: event._id.toString() },
  });
});

export const publishEvent = asyncHandler(
  async (req: Request, res: Response) => {
    const event = await findEventOrFail(req.params.id);
    if (event.status === "published") {
      throw new ApiError(400, "Event is already published");
    }
    event.status = "published";
    await event.save();
    await event.populate("author", "firstName lastName avatar");
    return sendResponse(res, {
      statusCode: 200,
      message: "Event published successfully",
      data: event,
    });
  },
);

export const unpublishEvent = asyncHandler(
  async (req: Request, res: Response) => {
    const event = await findEventOrFail(req.params.id);
    if (event.status === "draft") {
      throw new ApiError(400, "Event is already a draft");
    }
    event.status = "draft";
    await event.save();
    return sendResponse(res, {
      statusCode: 200,
      message: "Event unpublished",
      data: event,
    });
  },
);

export const uploadEventCover = asyncHandler(
  async (req: Request, res: Response) => {
    if (!req.file) throw new ApiError(400, "No image file provided");

    const event = await findEventOrFail(req.params.id);
    const oldPublicId = event.coverImage?.publicId;

    const uploaded = await uploadBufferToCloudinary(
      req.file.buffer,
      CLOUDINARY_FOLDERS.EVENT_COVERS,
    );

    event.coverImage = {
      url: uploaded.url,
      publicId: uploaded.publicId,
      alt: event.title,
    };
    await event.save();

    // Upload first, then drop the old one - a failed upload leaves the
    // existing cover intact.
    if (oldPublicId) await deleteFromCloudinary(oldPublicId);

    await event.populate("author", "firstName lastName avatar");

    return sendResponse(res, {
      statusCode: 200,
      message: "Cover image uploaded successfully",
      data: event,
    });
  },
);
