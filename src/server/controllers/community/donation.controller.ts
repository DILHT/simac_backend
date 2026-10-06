import crypto from "crypto";
import type { Request, Response } from "express";
import { Types } from "mongoose";
import { DonationModel } from "@/server/models/community/donation.model";
import { asyncHandler } from "@/server/utils/asyncHandler";
import { ApiError } from "@/server/utils/ApiError";
import { containsMatcher } from "@/server/utils/escapeRegex";
import { sendResponse } from "@/server/utils/ApiResponse";
import { getPagination, getPaginationMeta } from "@/server/utils/pagination";
import { logActivity } from "@/server/controllers/user/activity-log.controller";
import { env } from "@/config/env";
import type {
  CreateDonationDTO,
  DonationListQueryDTO,
  UpdateDonationDTO,
} from "@/server/validations/community/donation.validation";
import { generateTxRef, splitFullName } from "@/server/utils/community.utils";
import { sanitizeMetadata } from "@/server/utils/string.utils";
import { notify } from "@/server/controllers/notification/notification.controller";
import type {
  IPayChanguCheckoutResponse,
  IPayChanguVerificationResponse,
  IPayChanguWebhookPayload,
} from "@/types/community.types";

async function createPayChanguCheckout(params: {
  amount: number;
  currency: string;
  email: string;
  fullName: string;
  txRef: string;
  callbackUrl: string;
  returnUrl: string;
  purpose?: string | null;
  isAnonymous?: boolean;
}) {
  const { firstName, lastName } = splitFullName(params.fullName);

  const response = await fetch("https://api.paychangu.com/payment", {
    method: "POST",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${env.PAYCHANGU_SECRET_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: params.amount,
      currency: params.currency,
      tx_ref: params.txRef,
      first_name: firstName,
      last_name: lastName,
      callback_url: params.callbackUrl,
      return_url: params.returnUrl,
      email: params.email,
      meta: {
        purpose: params.purpose ?? "general",
        is_anonymous: params.isAnonymous ?? false,
      },
      customization: {
        title: "SIMAC Donation",
        description: params.purpose ?? "Donation to SIMAC",
      },
    }),
  });

  const json = (await response.json()) as IPayChanguCheckoutResponse;

  if (!response.ok || json.status !== "success") {
    throw new ApiError(
      502,
      json.message ?? "Failed to initiate PayChangu checkout",
    );
  }

  const checkoutUrl = json.data?.checkout_url ?? null;

  if (!checkoutUrl) {
    throw new ApiError(502, "PayChangu did not return a checkout URL");
  }

  return {
    checkoutUrl,
    raw: json,
  };
}

async function verifyPayChanguTransaction(txRef: string) {
  const response = await fetch(
    `https://api.paychangu.com/verify-payment/${txRef}`,
    {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${env.PAYCHANGU_SECRET_KEY}`,
      },
    },
  );

  const json = (await response.json()) as IPayChanguVerificationResponse;

  if (
    !response.ok ||
    !["success", "successful"].includes(json.status?.toLowerCase() ?? "")
  ) {
    throw new ApiError(
      502,
      json.message ?? "Failed to verify PayChangu transaction",
    );
  }

  return json.data ?? null;
}

type PayChanguAuth = NonNullable<
  NonNullable<IPayChanguVerificationResponse["data"]>["authorization"]
>;

function mapPaychanguChannel(
  auth?: PayChanguAuth,
): "mobile_money" | "bank_transfer" | "card" | null {
  if (!auth) return null;

  if (auth.card_number || auth.brand) return "card";

  const p = auth.provider?.toLowerCase() ?? "";
  if (
    auth.mobile_number ||
    p.includes("airtel") ||
    p.includes("tnm") ||
    p.includes("mpamba")
  ) {
    return "mobile_money";
  }

  const ch = auth.channel?.toLowerCase() ?? "";
  if (ch === "card") return "card";
  if (ch.includes("bank")) return "bank_transfer";
  if (ch.includes("mobile") || ch.includes("mobile_money"))
    return "mobile_money";
  if (ch === "test") return null;

  return null;
}

function mapPaychanguProvider(
  auth?: PayChanguAuth,
): "airtel_money" | "mpamba" | "bank" | "visa" | "mastercard" | "other" | null {
  // For card payments use brand; for mobile/bank use provider
  const raw = (auth?.provider ?? auth?.brand ?? "").toLowerCase();
  if (!raw) return null;

  if (raw.includes("airtel")) return "airtel_money";
  if (raw.includes("tnm") || raw.includes("mpamba")) return "mpamba";
  if (raw === "visa") return "visa";
  if (raw.includes("master")) return "mastercard";
  if (raw.includes("bank")) return "bank";
  return "other";
}

function getWebhookSignature(payload: string) {
  return crypto
    .createHmac("sha256", env.PAYCHANGU_WEBHOOK_SECRET)
    .update(payload)
    .digest("hex");
}

async function reconcileDonationByTxRef(
  txRef: string,
  req: Request,
  source: "callback" | "webhook" | "manual",
) {
  const donation = await DonationModel.findOne({ txRef });

  if (!donation) {
    throw new ApiError(404, "Donation not found");
  }

  if (donation.status === "confirmed") {
    return donation;
  }

  const verification = await verifyPayChanguTransaction(txRef);

  // Trust PayChangu for amount/payment validation — only verify tx_ref and currency match
  if (
    !verification ||
    verification.tx_ref !== donation.txRef ||
    (verification.currency ?? "").toUpperCase() !== donation.currency.toUpperCase()
  ) {
    // Atomic: only mark failed if not already confirmed by a concurrent request
    const failed = await DonationModel.findOneAndUpdate(
      { _id: donation._id, status: { $nin: ["confirmed", "refunded"] } },
      { $set: { status: "failed" } },
      { new: true },
    );

    if (failed) {
      await logActivity({
        action: `DONATION_${source.toUpperCase()}_FAILED`,
        resource: "Donation",
        resourceId: donation._id.toString(),
        description: `Donation ${donation.fullName} failed verification`,
        metadata: { txRef, source, verification },
        req,
      });
    }

    return failed ?? donation;
  }

  // Accept both "success" and "successful" (PayChangu uses both depending on payment type)
  const paymentSucceeded = ["success", "successful"].includes(
    verification.status?.toLowerCase() ?? "",
  );
  const newStatus = paymentSucceeded ? "confirmed" : "failed";

  const auth = verification.authorization;

  // Atomic: only update if not already in a terminal state (prevents concurrent reconciliation)
  const updated = await DonationModel.findOneAndUpdate(
    { _id: donation._id, status: { $nin: ["confirmed", "refunded"] } },
    {
      $set: {
        status: newStatus,
        paychanguReference: verification.reference ?? donation.paychanguReference,
        verifiedAt: new Date(),
        paymentMethod: mapPaychanguChannel(auth) ?? donation.paymentMethod,
        provider: mapPaychanguProvider(auth) ?? donation.provider,
        ...(auth?.mobile_number && !donation.phone
          ? { phone: auth.mobile_number }
          : {}),
        ...(auth?.card_number
          ? { cardNumber: auth.card_number, cardExpiry: auth.expiry ?? null }
          : {}),
        ...(auth?.payer_bank
          ? {
              payerBank: auth.payer_bank,
              payerAccountNumber: auth.payer_account_number ?? null,
              payerAccountName: auth.payer_account_name ?? null,
            }
          : {}),
      },
    },
    { new: true },
  );

  if (!updated) {
    return (await DonationModel.findById(donation._id)) ?? donation;
  }

  // Only on a confirmed payment. An initiated-then-abandoned checkout is not
  // news, and alerting on every attempt would make the bell meaningless.
  if (newStatus === "confirmed") {
    await notify({
      type: "DONATION",
      title: "Donation received",
      message: `${updated.fullName} donated ${updated.amount} ${updated.currency}.`,
      link: "/admin/donations",
      severity: "success",
      permission: "DONATION_READ",
      resource: "Donation",
      resourceId: updated._id.toString(),
    });
  }

  await logActivity({
    action: `DONATION_${source.toUpperCase()}_${newStatus.toUpperCase()}`,
    resource: "Donation",
    resourceId: updated._id.toString(),
    description:
      newStatus === "confirmed"
        ? `Donation ${updated.fullName} confirmed`
        : `Donation ${updated.fullName} marked as failed`,
    metadata: { txRef, source, status: newStatus, verification },
    req,
  });

  return updated;
}

export const createDonation = asyncHandler(
  async (req: Request, res: Response) => {
    const body = req.body as CreateDonationDTO;
    const txRef = generateTxRef();

    const donation = await new DonationModel({
      fullName: body.fullName,
      email: body.email,
      phone: body.phone,
      currency: body.currency,
      amount: body.amount,
      isAnonymous: body.isAnonymous ?? false,
      purpose: body.purpose ?? undefined,
      notes: body.notes ?? undefined,
      txRef,
      status: "pending",
      paymentGateway: "paychangu",
    }).save();

    try {
      const donationReturnUrl = `${env.FRONTEND_URL}/donations/return`;

      const { checkoutUrl } = await createPayChanguCheckout({
        amount: donation.amount,
        currency: donation.currency,
        email: donation.email,
        fullName: donation.fullName,
        txRef,
        callbackUrl: donationReturnUrl,
        returnUrl: donationReturnUrl,
        purpose: donation.purpose,
        isAnonymous: donation.isAnonymous,
      });

      donation.checkoutUrl = checkoutUrl;
      await donation.save();

      await logActivity({
        action: "CREATE_DONATION",
        resource: "Donation",
        resourceId: donation._id.toString(),
        description: `Donation from ${donation.fullName} initiated`,
        metadata: {
          email: donation.email,
          amount: donation.amount,
          currency: donation.currency,
          isAnonymous: donation.isAnonymous,
          txRef: donation.txRef,
        },
        req,
      });

      sendResponse(res, {
        statusCode: 201,
        message: "Donation initiated successfully",
        data: {
          donation,
          checkoutUrl: donation.checkoutUrl,
        },
      });
    } catch (error) {
      donation.status = "failed";
      await donation.save().catch(() => undefined);

      throw error;
    }
  },
);

export const getDonations = asyncHandler(
  async (
    req: Request<unknown, unknown, unknown, DonationListQueryDTO>,
    res: Response,
  ) => {
    const { page, limit, skip } = getPagination(req.query);
    const { status, currency, search } = req.query;

    const filter: Record<string, unknown> = {};

    if (status) filter.status = status;
    if (currency) filter.currency = currency;

    if (search) {
      const regex = containsMatcher(search);
      filter.$or = [
        { fullName: regex },
        { email: regex },
        { phone: regex },
        { txRef: regex },
        { paychanguReference: regex },
      ];
    }

    const [donations, total] = await Promise.all([
      DonationModel.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit),
      DonationModel.countDocuments(filter),
    ]);

    sendResponse(res, {
      statusCode: 200,
      message: "Donations fetched successfully",
      data: donations,
      meta: getPaginationMeta(total, page, limit),
    });
  },
);

export const getDonationById = asyncHandler(
  async (req: Request, res: Response) => {
    const donation = await DonationModel.findById(req.params.id);

    if (!donation) {
      throw new ApiError(404, "Donation not found");
    }

    sendResponse(res, {
      statusCode: 200,
      message: "Donation fetched successfully",
      data: donation,
    });
  },
);

export const updateDonation = asyncHandler(
  async (req: Request, res: Response) => {
    const body = req.body as UpdateDonationDTO;

    const donation = await DonationModel.findById(req.params.id);

    if (!donation) {
      throw new ApiError(404, "Donation not found");
    }

    const terminalStatuses = ["confirmed", "refunded"];
    if (
      terminalStatuses.includes(donation.status) &&
      body.status &&
      body.status !== donation.status
    ) {
      throw new ApiError(
        400,
        `Cannot change status of a ${donation.status} donation`,
      );
    }

    if (body.status !== undefined) {
      donation.status = body.status;
      if (body.status === "confirmed" && !donation.verifiedAt) {
        donation.verifiedAt = new Date();
      }
    }

    if (body.notes !== undefined) {
      donation.notes = body.notes;
    }

    if (req.user?.id) {
      donation.processedBy = new Types.ObjectId(req.user.id);
    }

    await donation.save();

    await logActivity({
      action: "UPDATE_DONATION",
      resource: "Donation",
      resourceId: donation._id.toString(),
      description: `Donation from ${donation.fullName} updated`,
      metadata: sanitizeMetadata(body as Record<string, unknown>),
      req,
    });

    sendResponse(res, {
      statusCode: 200,
      message: "Donation updated successfully",
      data: donation,
    });
  },
);

export const verifyDonationPayment = asyncHandler(
  async (req: Request, res: Response) => {
    const donation = await reconcileDonationByTxRef(
      req.params.txRef as string,
      req,
      "manual",
    );

    sendResponse(res, {
      statusCode: 200,
      message: "Donation verified successfully",
      data: donation,
    });
  },
);

export const handlePayChanguCallback = asyncHandler(
  async (req: Request, res: Response) => {
    const txRef =
      (req.body?.tx_ref as string | undefined) ??
      (req.query?.tx_ref as string | undefined);

    if (!txRef) {
      throw new ApiError(400, "Transaction reference is required");
    }

    await reconcileDonationByTxRef(txRef, req, "callback");

    sendResponse(res, {
      statusCode: 200,
      message: "Callback processed successfully",
    });
  },
);

export const paychanguWebhook = asyncHandler(
  async (req: Request, res: Response) => {
    const signature = req.header("Signature");

    if (!signature) {
      throw new ApiError(401, "Webhook signature is required");
    }

    const payload = req.rawBody
      ? req.rawBody.toString("utf8")
      : JSON.stringify(req.body ?? {});
    const computedSignature = getWebhookSignature(payload);

    const isValid =
      signature.length === computedSignature.length &&
      crypto.timingSafeEqual(
        Buffer.from(signature),
        Buffer.from(computedSignature),
      );

    if (!isValid) {
      throw new ApiError(401, "Invalid webhook signature");
    }

    const txRef =
      (req.body?.tx_ref as string | undefined) ??
      (req.body?.data?.tx_ref as string | undefined);

    if (!txRef) {
      throw new ApiError(400, "Transaction reference is required");
    }

    const donation = await reconcileDonationByTxRef(txRef, req, "webhook");

    const webhookBody = req.body as IPayChanguWebhookPayload;
    const bankDetails = webhookBody.authorization?.bank_payment_details;
    if (bankDetails && donation && !donation.payerBank) {
      donation.payerBank = bankDetails.payer_bank ?? null;
      donation.payerAccountNumber = bankDetails.payer_account_number ?? null;
      donation.payerAccountName = bankDetails.payer_account_name ?? null;
      await donation.save();
    }

    sendResponse(res, {
      statusCode: 200,
      message: "Webhook processed successfully",
    });
  },
);
