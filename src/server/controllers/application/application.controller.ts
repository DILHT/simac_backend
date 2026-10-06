import { Types } from "mongoose";
import type { Request, Response } from "express";

import { ApplicationModel } from "@/server/models/application";
import { asyncHandler } from "@/server/utils/asyncHandler";
import { ApiError } from "@/server/utils/ApiError";
import { containsMatcher } from "@/server/utils/escapeRegex";
import { sendResponse } from "@/server/utils/ApiResponse";
import { getPagination, getPaginationMeta } from "@/server/utils/pagination";
import { logActivity } from "@/server/controllers/user/activity-log.controller";
import { getRequiredActorId } from "@/server/utils/request.utils";
import { normalizeOptionalString } from "@/server/utils/string.utils";
import { createStudentAccount } from "@/server/utils/application.utils";

import type {
  ApplicationListQueryDTO,
  ApproveApplicationDTO,
  CreateArtsCultureApplicationDTO,
  CreateMusicApplicationDTO,
  ReviewApplicationDTO,
  UpdateApplicationStatusDTO,
} from "@/server/validations/application";
import type { ApplicationProgramType } from "@/types/application.types";
import { notify } from "@/server/controllers/notification/notification.controller";

function buildApplicationFilter(
  query: ApplicationListQueryDTO,
  fixedProgramType?: ApplicationProgramType,
) {
  const filter: Record<string, unknown> = {};

  const programType = fixedProgramType ?? query.programType;
  if (programType) {
    filter.programType = programType;
  }

  if (query.status) {
    filter.status = query.status;
  }

  if (query.search) {
    const regex = containsMatcher(query.search);

    filter.$or = [
      { firstName: regex },
      { lastName: regex },
      { email: regex },
      { phone: regex },
      { city: regex },
      { primaryInstrument: regex },
      { coursePreference: regex },
    ];
  }

  return filter;
}

async function listApplications(
  req: Request<unknown, unknown, unknown, ApplicationListQueryDTO>,
  res: Response,
  fixedProgramType?: ApplicationProgramType,
) {
  const { page, limit, skip } = getPagination(req.query);

  const filter = buildApplicationFilter(req.query, fixedProgramType);

  const [applications, total] = await Promise.all([
    ApplicationModel.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    ApplicationModel.countDocuments(filter),
  ]);

  sendResponse(res, {
    statusCode: 200,
    message: "Applications fetched successfully",
    data: applications,
    meta: getPaginationMeta(total, page, limit),
  });
}

async function updateApplicationState(
  req: Request,
  res: Response,
  nextStatus: "under_review" | "on_hold" | "rejected" | "approved",
  reviewNotes?: string | null,
) {
  const application = await ApplicationModel.findById(req.params.id);

  if (!application) {
    throw new ApiError(404, "Application not found");
  }

  if (["approved", "rejected"].includes(application.status)) {
    throw new ApiError(409, "Application has already been finalized");
  }

  application.status = nextStatus;
  application.reviewNotes =
    reviewNotes === null
      ? null
      : (normalizeOptionalString(reviewNotes) ?? application.reviewNotes);
  application.reviewedBy = new Types.ObjectId(getRequiredActorId(req));
  application.reviewedAt = new Date();

  await application.save();

  await logActivity({
    action: `UPDATE_APPLICATION_${nextStatus.toUpperCase()}`,
    resource: "Application",
    resourceId: application._id.toString(),
    description: `Application ${application.firstName} ${application.lastName} marked as ${nextStatus}`,
    metadata: {
      programType: application.programType,
      status: nextStatus,
      reviewNotes: application.reviewNotes,
    },
    req,
  });

  sendResponse(res, {
    statusCode: 200,
    message: "Application updated successfully",
    data: application,
  });
}

export const createMusicApplication = asyncHandler(
  async (req: Request, res: Response) => {
    const body = req.body as CreateMusicApplicationDTO;

    if (!body.agreeToTerms) {
      throw new ApiError(400, "You must agree to the terms and conditions");
    }

    const duplicate = await ApplicationModel.findOne({
      email: body.email,
      programType: "music",
      status: { $in: ["pending", "under_review", "on_hold"] },
    });
    if (duplicate) {
      throw new ApiError(409, "An active music application for this email already exists");
    }

    const application = await ApplicationModel.create({
      programType: "music",
      status: "pending",
      firstName: body.firstName,
      lastName: body.lastName,
      email: body.email,
      phone: body.phone,
      dateOfBirth: body.dateOfBirth,
      gender: body.gender,
      city: normalizeOptionalString(body.city) ?? null,
      primaryInstrument: body.primaryInstrument,
      skillLevel: body.skillLevel,
      ownInstrument: body.ownInstrument,
      preferredTrack: body.preferredTrack,
      motivation: body.motivation,
    });

    await notify({
      type: "APPLICATION",
      title: "New programme application",
      message: `${application.firstName} ${application.lastName} applied (${application.programType}).`,
      link: "/admin/applications",
      permission: "APPLICATION_READ",
      resource: "Application",
      resourceId: application._id.toString(),
    });

    await logActivity({
      action: "CREATE_APPLICATION",
      resource: "Application",
      resourceId: application._id.toString(),
      description: `Music application from ${application.firstName} ${application.lastName} created`,
      metadata: {
        programType: application.programType,
        email: application.email,
        phone: application.phone,
        primaryInstrument: application.primaryInstrument,
      },
      req,
    });

    sendResponse(res, {
      statusCode: 201,
      message: "Music application submitted successfully",
      data: application,
    });
  },
);

export const createArtsCultureApplication = asyncHandler(
  async (req: Request, res: Response) => {
    const body = req.body as CreateArtsCultureApplicationDTO;

    if (!body.agreeToTerms) {
      throw new ApiError(400, "You must agree to the terms and conditions");
    }

    const duplicate = await ApplicationModel.findOne({
      email: body.email,
      programType: "arts_culture",
      status: { $in: ["pending", "under_review", "on_hold"] },
    });
    if (duplicate) {
      throw new ApiError(409, "An active arts & culture application for this email already exists");
    }

    const application = await ApplicationModel.create({
      programType: "arts_culture",
      status: "pending",
      firstName: body.firstName,
      lastName: body.lastName,
      email: body.email,
      phone: body.phone,
      dateOfBirth: body.dateOfBirth,
      gender: body.gender,
      city: body.city,
      coursePreference: body.coursePreference,
      primaryInterest: body.primaryInterest,
      experience: normalizeOptionalString(body.experience) ?? null,
    });

    await notify({
      type: "APPLICATION",
      title: "New programme application",
      message: `${application.firstName} ${application.lastName} applied (${application.programType}).`,
      link: "/admin/applications",
      permission: "APPLICATION_READ",
      resource: "Application",
      resourceId: application._id.toString(),
    });

    await logActivity({
      action: "CREATE_APPLICATION",
      resource: "Application",
      resourceId: application._id.toString(),
      description: `Arts & culture application from ${application.firstName} ${application.lastName} created`,
      metadata: {
        programType: application.programType,
        email: application.email,
        phone: application.phone,
        coursePreference: application.coursePreference,
      },
      req,
    });

    sendResponse(res, {
      statusCode: 201,
      message: "Arts & culture application submitted successfully",
      data: application,
    });
  },
);

export const getApplications = asyncHandler(
  async (
    req: Request<unknown, unknown, unknown, ApplicationListQueryDTO>,
    res: Response,
  ) => {
    await listApplications(req, res);
  },
);

export const getMusicApplications = asyncHandler(
  async (
    req: Request<unknown, unknown, unknown, ApplicationListQueryDTO>,
    res: Response,
  ) => {
    await listApplications(req, res, "music");
  },
);

export const getArtsCultureApplications = asyncHandler(
  async (
    req: Request<unknown, unknown, unknown, ApplicationListQueryDTO>,
    res: Response,
  ) => {
    await listApplications(req, res, "arts_culture");
  },
);

export const getApplicationById = asyncHandler(
  async (req: Request, res: Response) => {
    const application = await ApplicationModel.findById(req.params.id);

    if (!application) {
      throw new ApiError(404, "Application not found");
    }

    sendResponse(res, {
      statusCode: 200,
      message: "Application fetched successfully",
      data: application,
    });
  },
);

export const updateApplicationStatus = asyncHandler(
  async (req: Request, res: Response) => {
    const body = req.body as UpdateApplicationStatusDTO;
    await updateApplicationState(req, res, body.status, body.reviewNotes);
  },
);

export const approveApplication = asyncHandler(
  async (req: Request, res: Response) => {
    const body = req.body as ApproveApplicationDTO;

    const application = await ApplicationModel.findById(req.params.id);

    if (!application) {
      throw new ApiError(404, "Application not found");
    }

    if (["approved", "rejected"].includes(application.status)) {
      throw new ApiError(409, "Application has already been finalized");
    }

    let createdUser = null;

    if (body.createStudentAccount) {
      createdUser = await createStudentAccount({
        firstName: application.firstName,
        lastName: application.lastName,
        email: application.email,
        phone: application.phone as string,
      });
    }

    application.status = "approved";
    application.reviewNotes =
      body.reviewNotes === null
        ? null
        : (normalizeOptionalString(body.reviewNotes) ??
          application.reviewNotes);
    application.reviewedBy = new Types.ObjectId(getRequiredActorId(req));
    application.reviewedAt = new Date();

    if (createdUser) {
      application.studentUserId = createdUser._id;
      application.accountCreatedAt = new Date();
    }

    await application.save();

    await logActivity({
      action: "APPROVE_APPLICATION",
      resource: "Application",
      resourceId: application._id.toString(),
      description: `Application ${application.firstName} ${application.lastName} approved`,
      metadata: {
        programType: application.programType,
        createStudentAccount: Boolean(body.createStudentAccount),
        studentUserId: application.studentUserId?.toString() ?? null,
      },
      req,
    });

    sendResponse(res, {
      statusCode: 200,
      message: "Application approved successfully",
      data: {
        application,
        createdUser,
      },
    });
  },
);

export const rejectApplication = asyncHandler(
  async (req: Request, res: Response) => {
    const body = req.body as ReviewApplicationDTO;
    await updateApplicationState(req, res, "rejected", body.reviewNotes);
  },
);

export const holdApplication = asyncHandler(
  async (req: Request, res: Response) => {
    const body = req.body as ReviewApplicationDTO;
    await updateApplicationState(req, res, "on_hold", body.reviewNotes);
  },
);
