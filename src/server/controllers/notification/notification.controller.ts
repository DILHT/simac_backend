import type { Request, Response } from "express";
import { Types } from "mongoose";
import {
  NotificationModel,
  type NOTIFICATION_SEVERITIES,
  type NOTIFICATION_TYPES,
} from "@/server/models/notification";
import { asyncHandler } from "@/server/utils/asyncHandler";
import { ApiError } from "@/server/utils/ApiError";
import { sendResponse } from "@/server/utils/ApiResponse";
import { getPagination, getPaginationMeta } from "@/server/utils/pagination";
import { param } from "@/server/utils/params";
import { permissionsFor } from "@/types/permissions";

type NotifyInput = {
  type: (typeof NOTIFICATION_TYPES)[number];
  title: string;
  message?: string;
  link?: string;
  severity?: (typeof NOTIFICATION_SEVERITIES)[number];
  /** Only staff holding this permission are shown it. */
  permission?: string;
  resource?: string;
  resourceId?: string;
};

/**
 * Record a notification. Fire-and-forget, like logActivity.
 *
 * Never throws: a notification is a side effect of the thing the user actually
 * asked for, so a failure here must not fail their order or their application.
 */
export const notify = async (input: NotifyInput): Promise<void> => {
  try {
    await NotificationModel.create({
      type: input.type,
      title: input.title,
      message: input.message ?? "",
      link: input.link ?? null,
      severity: input.severity ?? "info",
      permission: input.permission ?? null,
      resource: input.resource ?? null,
      resourceId: input.resourceId ?? null,
      readBy: [],
    });
  } catch {
    // Swallowed deliberately — see the doc comment.
  }
};

/** What this caller may be shown: unscoped rows, plus those they can act on. */
const visibilityFilter = (req: Request): Record<string, unknown> => {
  const role = req.user?.role;
  const granted = role ? [...permissionsFor(role)] : [];
  return { $or: [{ permission: null }, { permission: { $in: granted } }] };
};

/** GET /notifications — newest first, carrying this caller's read state. */
export const listNotifications = asyncHandler(
  async (req: Request, res: Response) => {
    const { page, limit, skip } = getPagination(req.query);
    const userId = req.user?.id;
    const filter = visibilityFilter(req);

    const [items, total] = await Promise.all([
      NotificationModel.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      NotificationModel.countDocuments(filter),
    ]);

    // readBy is an implementation detail and grows with the staff count.
    // Collapse it to the one thing the client needs, and do not ship the rest.
    const data = items.map(({ readBy, ...rest }) => ({
      ...rest,
      read: !!userId && (readBy ?? []).some((id) => String(id) === userId),
    }));

    return sendResponse(res, {
      statusCode: 200,
      message: "Notifications fetched successfully",
      data,
      meta: getPaginationMeta(total, page, limit),
    });
  },
);

/** GET /notifications/unread-count — drives the badge on the bell. */
export const getUnreadCount = asyncHandler(
  async (req: Request, res: Response) => {
    const userId = req.user?.id;
    if (!userId) throw new ApiError(401, "Authentication required");

    const count = await NotificationModel.countDocuments({
      ...visibilityFilter(req),
      readBy: { $ne: new Types.ObjectId(userId) },
    });

    return sendResponse(res, {
      statusCode: 200,
      message: "Unread count fetched successfully",
      data: { count },
    });
  },
);

/** PATCH /notifications/:id/read — marks it read for this caller alone. */
export const markNotificationRead = asyncHandler(
  async (req: Request, res: Response) => {
    const userId = req.user?.id;
    if (!userId) throw new ApiError(401, "Authentication required");
    // Express types params as string | string[]; normalise before validating.
    const id = param(req.params.id);
    if (!Types.ObjectId.isValid(id)) {
      throw new ApiError(400, "Invalid notification id");
    }

    // $addToSet, not $push: marking read twice must not grow the array.
    const updated = await NotificationModel.findByIdAndUpdate(
      id,
      { $addToSet: { readBy: new Types.ObjectId(userId) } },
      { new: true },
    );
    if (!updated) throw new ApiError(404, "Notification not found");

    return sendResponse(res, {
      statusCode: 200,
      message: "Notification marked as read",
      data: { id: updated._id },
    });
  },
);

/** PATCH /notifications/read-all — clears the badge for this caller. */
export const markAllNotificationsRead = asyncHandler(
  async (req: Request, res: Response) => {
    const userId = req.user?.id;
    if (!userId) throw new ApiError(401, "Authentication required");

    const result = await NotificationModel.updateMany(visibilityFilter(req), {
      $addToSet: { readBy: new Types.ObjectId(userId) },
    });

    return sendResponse(res, {
      statusCode: 200,
      message: "All notifications marked as read",
      data: { modified: result.modifiedCount },
    });
  },
);
