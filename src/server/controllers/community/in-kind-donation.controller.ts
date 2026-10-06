import { Types } from "mongoose";
import type { Request, Response } from "express";
import { InKindDonationModel } from "@/server/models/community";
import { asyncHandler } from "@/server/utils/asyncHandler";
import { ApiError } from "@/server/utils/ApiError";
import { containsMatcher } from "@/server/utils/escapeRegex";
import { sendResponse } from "@/server/utils/ApiResponse";
import { getPagination, getPaginationMeta } from "@/server/utils/pagination";
import { logActivity } from "@/server/controllers/user/activity-log.controller";
import { getRequiredActorId } from "@/server/utils/request.utils";
import { normalizeOptionalString } from "@/server/utils/string.utils";
import { generateInKindReference } from "@/server/utils/community.utils";
import type { InKindDonationStatus } from "@/types/enums";
import { notify } from "@/server/controllers/notification/notification.controller";
import type {
  CreateInKindDonationDTO,
  InKindDonationListQueryDTO,
  UpdateInKindDonationNotesDTO,
  UpdateInKindDonationStatusDTO,
} from "@/server/validations/community";

/**
 * Which statuses an offer may move to next.
 *
 * `received`, `declined` and `cancelled` are terminal — an offer that has been
 * handed over or turned down does not go back into the queue. The frontend
 * mirrors this map so the status menu only ever offers reachable transitions;
 * this copy is the one that is enforced.
 */
const IN_KIND_TRANSITIONS: Record<
  InKindDonationStatus,
  InKindDonationStatus[]
> = {
  pending: ["acknowledged", "declined", "cancelled"],
  acknowledged: ["scheduled", "received", "declined", "cancelled"],
  scheduled: ["received", "cancelled"],
  received: [],
  declined: [],
  cancelled: [],
};

export const createInKindDonation = asyncHandler(
  async (req: Request, res: Response) => {
    const body = req.body as CreateInKindDonationDTO;

    const offer = await InKindDonationModel.create({
      ...body,
      reference: generateInKindReference(),
      status: "pending",
    });

    await notify({
      type: "IN_KIND",
      title: "New goods donation offer",
      message: `${offer.fullName} offered goods (${offer.reference}).`,
      link: "/admin/donations/in-kind",
      permission: "IN_KIND_READ",
      resource: "InKindDonation",
      resourceId: offer._id.toString(),
    });

    await logActivity({
      action: "CREATE_IN_KIND_DONATION",
      resource: "InKindDonation",
      resourceId: offer._id.toString(),
      description: `In-kind donation offer from ${offer.fullName} received`,
      metadata: {
        reference: offer.reference,
        email: offer.email,
        categories: offer.categories,
        quantity: offer.quantity,
        condition: offer.condition,
        handover: offer.handover,
      },
      req,
    });

    sendResponse(res, {
      statusCode: 201,
      message: "Donation offer submitted successfully",
      data: offer,
    });
  },
);

export const getInKindDonations = asyncHandler(
  async (
    req: Request<unknown, unknown, unknown, InKindDonationListQueryDTO>,
    res: Response,
  ) => {
    const { page, limit, skip } = getPagination(req.query);
    const { status, category, condition, search } = req.query;

    const filter: Record<string, unknown> = {};

    if (status) filter.status = status;
    if (category) filter.categories = category;
    if (condition) filter.condition = condition;

    if (search) {
      const regex = containsMatcher(search);
      filter.$or = [
        { fullName: regex },
        { email: regex },
        { phone: regex },
        { reference: regex },
        { description: regex },
      ];
    }

    const [offers, total] = await Promise.all([
      InKindDonationModel.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      InKindDonationModel.countDocuments(filter),
    ]);

    sendResponse(res, {
      statusCode: 200,
      message: "In-kind donations fetched successfully",
      data: offers,
      meta: getPaginationMeta(total, page, limit),
    });
  },
);

export const getInKindDonationById = asyncHandler(
  async (req: Request, res: Response) => {
    const offer = await InKindDonationModel.findById(req.params.id);

    if (!offer) {
      throw new ApiError(404, "In-kind donation not found");
    }

    sendResponse(res, {
      statusCode: 200,
      message: "In-kind donation fetched successfully",
      data: offer,
    });
  },
);

export const updateInKindDonationStatus = asyncHandler(
  async (req: Request, res: Response) => {
    const body = req.body as UpdateInKindDonationStatusDTO;

    const offer = await InKindDonationModel.findById(req.params.id);

    if (!offer) {
      throw new ApiError(404, "In-kind donation not found");
    }

    const current = offer.status as InKindDonationStatus;

    if (body.status === current) {
      throw new ApiError(409, `This offer is already ${current}`);
    }

    if (!IN_KIND_TRANSITIONS[current].includes(body.status)) {
      throw new ApiError(
        409,
        `Cannot move an offer from ${current} to ${body.status}`,
      );
    }

    offer.status = body.status;

    if (body.notes !== undefined) {
      offer.notes =
        body.notes === null
          ? null
          : (normalizeOptionalString(body.notes) ?? offer.notes);
    }

    if (body.scheduledFor !== undefined) {
      offer.scheduledFor = body.scheduledFor;
    }

    if (body.status === "received" && !offer.receivedAt) {
      offer.receivedAt = new Date();
    }

    offer.reviewedBy = new Types.ObjectId(getRequiredActorId(req));
    offer.reviewedAt = new Date();

    await offer.save();

    await logActivity({
      action: `UPDATE_IN_KIND_DONATION_${body.status.toUpperCase()}`,
      resource: "InKindDonation",
      resourceId: offer._id.toString(),
      description: `In-kind donation ${offer.reference} moved to ${body.status}`,
      metadata: {
        reference: offer.reference,
        from: current,
        to: body.status,
        scheduledFor: offer.scheduledFor,
      },
      req,
    });

    sendResponse(res, {
      statusCode: 200,
      message: "In-kind donation updated successfully",
      data: offer,
    });
  },
);

export const updateInKindDonationNotes = asyncHandler(
  async (req: Request, res: Response) => {
    const body = req.body as UpdateInKindDonationNotesDTO;

    const offer = await InKindDonationModel.findById(req.params.id);

    if (!offer) {
      throw new ApiError(404, "In-kind donation not found");
    }

    if (body.notes !== undefined) {
      offer.notes =
        body.notes === null
          ? null
          : (normalizeOptionalString(body.notes) ?? offer.notes);
    }

    if (body.scheduledFor !== undefined) {
      offer.scheduledFor = body.scheduledFor;
    }

    await offer.save();

    await logActivity({
      action: "UPDATE_IN_KIND_DONATION",
      resource: "InKindDonation",
      resourceId: offer._id.toString(),
      description: `In-kind donation ${offer.reference} notes updated`,
      metadata: {
        reference: offer.reference,
        notes: offer.notes,
        scheduledFor: offer.scheduledFor,
      },
      req,
    });

    sendResponse(res, {
      statusCode: 200,
      message: "In-kind donation updated successfully",
      data: offer,
    });
  },
);
