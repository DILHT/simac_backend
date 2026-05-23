import type { Request, Response } from "express";
import { VolunteerModel } from "@/server/models/community";
import { asyncHandler } from "@/server/utils/asyncHandler";
import { ApiError } from "@/server/utils/ApiError";
import { sendResponse } from "@/server/utils/ApiResponse";
import { getPagination, getPaginationMeta } from "@/server/utils/pagination";
import { logActivity } from "@/server/controllers/user/activity-log.controller";
import type {
  CreateVolunteerDTO,
  UpdateVolunteerDTO,
} from "@/server/validations/community";

export const createVolunteer = asyncHandler(
  async (req: Request, res: Response) => {
    const body = req.body as CreateVolunteerDTO;

    const existing = await VolunteerModel.findOne({
      email: body.email,
      status: { $in: ["pending", "under_review", "approved", "active"] },
    });

    if (existing) {
      throw new ApiError(409, "An active volunteer application already exists for this email");
    }

    const volunteer = await VolunteerModel.create(body);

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
  async (req: Request, res: Response) => {
    const { page, limit, skip } = getPagination(req.query);

    const [volunteers, total] = await Promise.all([
      VolunteerModel.find().sort({ createdAt: -1 }).skip(skip).limit(limit),
      VolunteerModel.countDocuments(),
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

export const updateVolunteer = asyncHandler(
  async (req: Request, res: Response) => {
    const body = req.body as UpdateVolunteerDTO;

    const volunteer = await VolunteerModel.findByIdAndUpdate(
      req.params.id,
      body,
      { new: true, runValidators: true },
    );

    if (!volunteer) {
      throw new ApiError(404, "Volunteer not found");
    }

    await logActivity({
      action: "UPDATE_VOLUNTEER",
      resource: "Volunteer",
      resourceId: volunteer._id.toString(),
      description: `Volunteer ${volunteer.fullName} updated`,
      metadata: body,
      req,
    });

    sendResponse(res, {
      statusCode: 200,
      message: "Volunteer updated successfully",
      data: volunteer,
    });
  },
);
