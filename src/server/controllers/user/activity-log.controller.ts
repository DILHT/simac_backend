import type { Request } from "express";

import { ActivityLogModel } from "@/server/models/user";
import type {
  ActivityLogQueryDTO,
  CreateActivityLogDTO,
} from "@/server/validations/user/activity-log.validation";
import { ApiError } from "@/server/utils/ApiError";
import { sendResponse } from "@/server/utils/ApiResponse";
import { asyncHandler } from "@/server/utils/asyncHandler";
import { getPagination, getPaginationMeta } from "@/server/utils/pagination";
import {
  getActorId,
  getActorName,
  getActorRole,
} from "@/server/utils/request.utils";

type LogActivityInput = CreateActivityLogDTO & {
  req?: Pick<Request, "ip" | "headers" | "user">;
};

export const createActivityLog = asyncHandler(async (req, res) => {
  const body = req.body as CreateActivityLogDTO;
  const log = await ActivityLogModel.create(body);

  sendResponse(res, {
    statusCode: 201,
    message: "Activity log created successfully",
    data: log,
  });
});

export const logActivity = async (input: LogActivityInput) => {
  try {
    const {
      req,
      actor = null,
      actorName = null,
      actorRole = null,
      action,
      resource,
      resourceId = null,
      description,
      metadata = {},
      success = true,
      statusCode = null,
      errorMessage = null,
    } = input;
    await ActivityLogModel.create({
      actor: actor ?? (req ? getActorId(req) : null),
      actorName: actorName ?? (req ? getActorName(req) : null),
      actorRole: actorRole ?? (req ? getActorRole(req) : null),
      action,
      resource,
      resourceId,
      description,
      metadata,
      ipAddress: input.ipAddress ?? req?.ip ?? null,
      userAgent: input.userAgent ?? req?.headers["user-agent"] ?? null,
      success,
      statusCode,
      errorMessage,
    });
  } catch (error) {
    console.error("Failed to log activity:", error);
  }
};

export const getActivityLogs = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const { actor, action, resource, success, startDate, endDate } =
    req.query as ActivityLogQueryDTO;

  const filter: Record<string, unknown> = {};
  if (actor) filter.actor = actor;
  if (action) filter.action = action;
  if (resource) filter.resource = resource;
  if (success !== undefined) filter.success = success === "true";
  if (startDate || endDate) {
    const dateFilter: Record<string, Date> = {};
    if (startDate) {
      const d = new Date(startDate);
      if (isNaN(d.getTime())) throw new ApiError(400, "Invalid startDate");
      dateFilter.$gte = d;
    }
    if (endDate) {
      const d = new Date(endDate);
      if (isNaN(d.getTime())) throw new ApiError(400, "Invalid endDate");
      dateFilter.$lte = d;
    }
    filter.createdAt = dateFilter;
  }

  const [logs, total] = await Promise.all([
    ActivityLogModel.find(filter)
      .populate("actor", "firstName lastName email role")
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit),
    ActivityLogModel.countDocuments(filter),
  ]);

  sendResponse(res, {
    statusCode: 200,
    message: "Activity logs fetched successfully",
    data: logs,
    meta: getPaginationMeta(total, page, limit),
  });
});

export const getActivityLogById = asyncHandler(async (req, res) => {
  const log = await ActivityLogModel.findById(req.params.id).populate(
    "actor",
    "firstName lastName email role",
  );

  if (!log) throw new ApiError(404, "Activity log not found");

  sendResponse(res, {
    statusCode: 200,
    message: "Activity log fetched successfully",
    data: log,
  });
});

export const getActivityLogsByUser = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const { id } = req.params;

  const [logs, total] = await Promise.all([
    ActivityLogModel.find({ actor: id })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    ActivityLogModel.countDocuments({ actor: id }),
  ]);

  sendResponse(res, {
    statusCode: 200,
    message: "User activity logs fetched successfully",
    data: logs,
    meta: getPaginationMeta(total, page, limit),
  });
});
