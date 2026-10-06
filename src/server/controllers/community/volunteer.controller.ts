import { Types } from "mongoose";
import type { Request, Response } from "express";
import { VolunteerModel } from "@/server/models/community";
import { asyncHandler } from "@/server/utils/asyncHandler";
import { ApiError } from "@/server/utils/ApiError";
import { containsMatcher } from "@/server/utils/escapeRegex";
import { sendResponse } from "@/server/utils/ApiResponse";
import { getPagination, getPaginationMeta } from "@/server/utils/pagination";
import { logActivity } from "@/server/controllers/user/activity-log.controller";
import { getRequiredActorId } from "@/server/utils/request.utils";
import { normalizeOptionalString } from "@/server/utils/string.utils";
import { notify } from "@/server/controllers/notification/notification.controller";
import type {
  CreateVolunteerDTO,
  VolunteerListQueryDTO,
  ApproveVolunteerDTO,
  RejectVolunteerDTO,
  ActivateVolunteerDTO,
  UpdateVolunteerNotesDTO,
} from "@/server/validations/community";

type VolunteerNextStatus =
  | "under_review"
  | "approved"
  | "rejected"
  | "active"
  | "inactive";

async function updateVolunteerState(
  req: Request,
  res: Response,
  nextStatus: VolunteerNextStatus,
  fields?: { notes?: string | null; assignedArea?: string | null },
) {
  const volunteer = await VolunteerModel.findById(req.params.id);

  if (!volunteer) {
    throw new ApiError(404, "Volunteer not found");
  }

  if (nextStatus === "under_review" && volunteer.status !== "pending") {
    throw new ApiError(409, "Only pending volunteers can be moved to review");
  }

  if (
    nextStatus === "approved" &&
    !["pending", "under_review"].includes(volunteer.status)
  ) {
    throw new ApiError(
      409,
      "Volunteer must be pending or under review to approve",
    );
  }

  if (nextStatus === "rejected" && volunteer.status === "rejected") {
    throw new ApiError(409, "Volunteer has already been rejected");
  }

  if (nextStatus === "active" && volunteer.status !== "approved") {
    throw new ApiError(409, "Volunteer must be approved before activation");
  }

  if (nextStatus === "inactive" && volunteer.status !== "active") {
    throw new ApiError(409, "Only active volunteers can be deactivated");
  }

  volunteer.status = nextStatus;

  if (fields?.notes !== undefined) {
    volunteer.notes =
      fields.notes === null
        ? null
        : (normalizeOptionalString(fields.notes) ?? volunteer.notes);
  }

  if (fields?.assignedArea !== undefined) {
    volunteer.assignedArea =
      fields.assignedArea === null
        ? null
        : (normalizeOptionalString(fields.assignedArea) ??
          volunteer.assignedArea);
  }

  volunteer.reviewedBy = new Types.ObjectId(getRequiredActorId(req));
  volunteer.reviewedAt = new Date();

  await volunteer.save();

  await logActivity({
    action: `UPDATE_VOLUNTEER_${nextStatus.toUpperCase()}`,
    resource: "Volunteer",
    resourceId: volunteer._id.toString(),
    description: `Volunteer ${volunteer.fullName} status updated to ${nextStatus}`,
    metadata: {
      status: nextStatus,
      notes: volunteer.notes,
      assignedArea: volunteer.assignedArea,
    },
    req,
  });

  sendResponse(res, {
    statusCode: 200,
    message: "Volunteer updated successfully",
    data: volunteer,
  });
}

export const createVolunteer = asyncHandler(
  async (req: Request, res: Response) => {
    const body = req.body as CreateVolunteerDTO;

    const existing = await VolunteerModel.findOne({
      email: body.email,
      status: { $in: ["pending", "under_review", "approved", "active"] },
    });

    if (existing) {
      throw new ApiError(
        409,
        "An active volunteer application already exists for this email",
      );
    }

    const volunteer = await VolunteerModel.create(body);

    await notify({
      type: "VOLUNTEER",
      title: "New volunteer application",
      message: `${volunteer.fullName} offered to help (${volunteer.areaOfExpertise}).`,
      link: "/admin/volunteers",
      permission: "VOLUNTEER_READ",
      resource: "Volunteer",
      resourceId: volunteer._id.toString(),
    });

    await logActivity({
      action: "CREATE_VOLUNTEER",
      resource: "Volunteer",
      resourceId: volunteer._id.toString(),
      description: `Volunteer application from ${volunteer.fullName} created`,
      metadata: {
        email: volunteer.email,
        areaOfExpertise: volunteer.areaOfExpertise,
        status: volunteer.status,
      },
      req,
    });

    sendResponse(res, {
      statusCode: 201,
      message: "Volunteer application submitted successfully",
      data: volunteer,
    });
  },
);

export const getVolunteers = asyncHandler(
  async (
    req: Request<unknown, unknown, unknown, VolunteerListQueryDTO>,
    res: Response,
  ) => {
    const { page, limit, skip } = getPagination(req.query);
    const { status, search } = req.query;

    const filter: Record<string, unknown> = {};

    if (status) {
      filter.status = status;
    }

    if (search) {
      const regex = containsMatcher(search);
      filter.$or = [
        { fullName: regex },
        { email: regex },
        { phone: regex },
        { areaOfExpertise: regex },
      ];
    }

    const [volunteers, total] = await Promise.all([
      VolunteerModel.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      VolunteerModel.countDocuments(filter),
    ]);

    sendResponse(res, {
      statusCode: 200,
      message: "Volunteers fetched successfully",
      data: volunteers,
      meta: getPaginationMeta(total, page, limit),
    });
  },
);

export const getVolunteerById = asyncHandler(
  async (req: Request, res: Response) => {
    const volunteer = await VolunteerModel.findById(req.params.id);

    if (!volunteer) {
      throw new ApiError(404, "Volunteer not found");
    }

    sendResponse(res, {
      statusCode: 200,
      message: "Volunteer fetched successfully",
      data: volunteer,
    });
  },
);

export const startVolunteerReview = asyncHandler(
  async (req: Request, res: Response) => {
    await updateVolunteerState(req, res, "under_review");
  },
);

export const approveVolunteer = asyncHandler(
  async (req: Request, res: Response) => {
    const body = req.body as ApproveVolunteerDTO;
    await updateVolunteerState(req, res, "approved", { notes: body.notes });
  },
);

export const rejectVolunteer = asyncHandler(
  async (req: Request, res: Response) => {
    const body = req.body as RejectVolunteerDTO;
    await updateVolunteerState(req, res, "rejected", { notes: body.notes });
  },
);

export const activateVolunteer = asyncHandler(
  async (req: Request, res: Response) => {
    const body = req.body as ActivateVolunteerDTO;
    await updateVolunteerState(req, res, "active", {
      assignedArea: body.assignedArea,
      notes: body.notes,
    });
  },
);

export const deactivateVolunteer = asyncHandler(
  async (req: Request, res: Response) => {
    await updateVolunteerState(req, res, "inactive");
  },
);

export const updateVolunteerNotes = asyncHandler(
  async (req: Request, res: Response) => {
    const body = req.body as UpdateVolunteerNotesDTO;

    const volunteer = await VolunteerModel.findById(req.params.id);

    if (!volunteer) {
      throw new ApiError(404, "Volunteer not found");
    }

    if (body.notes !== undefined) {
      volunteer.notes =
        body.notes === null
          ? null
          : (normalizeOptionalString(body.notes) ?? volunteer.notes);
    }

    if (body.assignedArea !== undefined) {
      volunteer.assignedArea =
        body.assignedArea === null
          ? null
          : (normalizeOptionalString(body.assignedArea) ??
            volunteer.assignedArea);
    }

    await volunteer.save();

    await logActivity({
      action: "UPDATE_VOLUNTEER",
      resource: "Volunteer",
      resourceId: volunteer._id.toString(),
      description: `Volunteer ${volunteer.fullName} notes updated`,
      metadata: {
        notes: volunteer.notes,
        assignedArea: volunteer.assignedArea,
      },
      req,
    });

    sendResponse(res, {
      statusCode: 200,
      message: "Volunteer updated successfully",
      data: volunteer,
    });
  },
);
