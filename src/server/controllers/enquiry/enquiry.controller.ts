import type { Request, Response } from "express";
import { Types } from "mongoose";
import { EnquiryModel } from "@/server/models/enquiry";
import { UserModel } from "@/server/models/user";
import { asyncHandler } from "@/server/utils/asyncHandler";
import { ApiError } from "@/server/utils/ApiError";
import { MANAGEMENT_ROLES } from "@/types/roles";
import { sendResponse } from "@/server/utils/ApiResponse";
import { containsMatcher } from "@/server/utils/escapeRegex";
import { getPagination, getPaginationMeta } from "@/server/utils/pagination";
import { param } from "@/server/utils/params";
import { sendEmail } from "@/config/email";
import { notify } from "@/server/controllers/notification/notification.controller";
import type {
  CreateEnquiryDTO,
  UpdateEnquiryDTO,
  ListEnquiriesQueryDTO,
} from "@/server/validations/enquiry";

const findEnquiryOrFail = async (rawId: string | string[]) => {
  const id = param(rawId);
  if (!Types.ObjectId.isValid(id)) {
    throw new ApiError(400, "Invalid enquiry id");
  }
  const enquiry = await EnquiryModel.findById(id);
  if (!enquiry) throw new ApiError(404, "Enquiry not found");
  return enquiry;
};

// ═════ PUBLIC ═══════════════════════════════════════════════════
/**
 * POST /api/v1/enquiries
 * Public contact-form submission.
 * Pattern: save first, respond immediately, email admin in background.
 */
export const createEnquiry = asyncHandler(
  async (req: Request, res: Response) => {
    const body = req.body as CreateEnquiryDTO;

    const enquiry = await EnquiryModel.create({
      name: body.name,
      email: body.email,
      phone: body.phone ?? null,
      subject: body.subject,
      message: body.message,
      status: "new",
      ipAddress: req.ip ?? null,
    });

    // Fire-and-forget admin notification — never blocks the response.
    // Notify all admins (or you could notify a fixed support inbox).
    void notifyAdminsOfEnquiry(enquiry.subject, enquiry.name, enquiry.email);

    // In-app alongside the email: the inbox is not where this gets worked from.
    await notify({
      type: "ENQUIRY",
      title: "New enquiry",
      message: `${enquiry.name}: ${enquiry.subject}`,
      link: "/admin/support/enquiries",
      permission: "ENQUIRY_READ",
      resource: "Enquiry",
      resourceId: enquiry._id.toString(),
    });

    return sendResponse(res, {
      statusCode: 201,
      message: "Thank you for your enquiry. We'll be in touch soon.",
      data: { id: enquiry._id.toString() },
    });
  },
);

/**
 * Background helper: email admins that a new enquiry arrived.
 * Best-effort — logs on failure, never throws.
 */
const notifyAdminsOfEnquiry = async (
  subject: string,
  fromName: string,
  fromEmail: string,
): Promise<void> => {
  try {
    const admins = await UserModel.find({
      role: { $in: MANAGEMENT_ROLES },
      status: "active",
    })
      .select("email")
      .lean();

    if (admins.length === 0) return;

    const html = `
      <div style="font-family: sans-serif;">
        <h2 style="color:#5C1B23;">New enquiry received</h2>
        <p><strong>From:</strong> ${fromName} (${fromEmail})</p>
        <p><strong>Subject:</strong> ${subject}</p>
        <p>Log in to the admin dashboard to view and respond.</p>
      </div>
    `;

    await Promise.all(
      admins.map((a) =>
        sendEmail({
          to: a.email,
          subject: `New SIMAC enquiry: ${subject}`,
          html,
          text: `New enquiry from ${fromName} (${fromEmail}): ${subject}`,
        }),
      ),
    );
  } catch (err) {
    console.error("Failed to notify admins of enquiry:", err);
  }
};

// ═════ ADMIN ════════════════════════════════════════════════════
export const listEnquiries = asyncHandler(
  async (req: Request, res: Response) => {
    const query = req.query as unknown as ListEnquiriesQueryDTO;
    const { page, limit, skip } = getPagination(req.query);

    const filter: Record<string, unknown> = {};
    if (query.status) filter.status = query.status;
    if (query.search) {
      const rx = containsMatcher(query.search);
      filter.$or = [{ name: rx }, { email: rx }, { subject: rx }];
    }

    const [items, total] = await Promise.all([
      EnquiryModel.find(filter)
        .populate("respondedBy", "firstName lastName")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      EnquiryModel.countDocuments(filter),
    ]);

    return sendResponse(res, {
      statusCode: 200,
      message: "Enquiries fetched successfully",
      data: items,
      meta: getPaginationMeta(total, page, limit),
    });
  },
);

/**
 * GET /api/v1/enquiries/:id
 * Reading an enquiry auto-marks it "read" if it was "new".
 */
export const getEnquiryById = asyncHandler(
  async (req: Request, res: Response) => {
    const enquiry = await findEnquiryOrFail(req.params.id);

    if (enquiry.status === "new") {
      enquiry.status = "read";
      await enquiry.save();
    }

    await enquiry.populate("respondedBy", "firstName lastName");

    return sendResponse(res, {
      statusCode: 200,
      message: "Enquiry fetched successfully",
      data: enquiry,
    });
  },
);

/**
 * PATCH /api/v1/enquiries/:id
 * Update status and/or admin notes.
 * Setting status to "responded" stamps respondedBy + respondedAt.
 */
export const updateEnquiry = asyncHandler(
  async (req: Request, res: Response) => {
    if (!req.user) throw new ApiError(401, "Authentication required");
    const enquiry = await findEnquiryOrFail(req.params.id);
    const body = req.body as UpdateEnquiryDTO;

    if (body.adminNotes !== undefined) enquiry.adminNotes = body.adminNotes;

    if (body.status !== undefined && body.status !== enquiry.status) {
      enquiry.status = body.status;
      if (body.status === "responded") {
        enquiry.respondedBy = req.user._id;
        enquiry.respondedAt = new Date();
      }
    }

    await enquiry.save();
    await enquiry.populate("respondedBy", "firstName lastName");

    return sendResponse(res, {
      statusCode: 200,
      message: "Enquiry updated successfully",
      data: enquiry,
    });
  },
);

export const deleteEnquiry = asyncHandler(
  async (req: Request, res: Response) => {
    const enquiry = await findEnquiryOrFail(req.params.id);
    await enquiry.deleteOne();
    return sendResponse(res, {
      statusCode: 200,
      message: "Enquiry deleted successfully",
      data: { id: enquiry._id.toString() },
    });
  },
);

/** GET /api/v1/enquiries/stats — counts by status (for dashboard badges). */
export const enquiryStats = asyncHandler(
  async (_req: Request, res: Response) => {
    const counts = await EnquiryModel.aggregate<{
      _id: string;
      count: number;
    }>([{ $group: { _id: "$status", count: { $sum: 1 } } }]);

    const stats = { new: 0, read: 0, responded: 0, closed: 0, total: 0 };
    for (const c of counts) {
      if (c._id in stats) stats[c._id as keyof typeof stats] = c.count;
      stats.total += c.count;
    }

    return sendResponse(res, {
      statusCode: 200,
      message: "Enquiry stats fetched successfully",
      data: stats,
    });
  },
);