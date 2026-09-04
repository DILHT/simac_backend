import type { Request, Response } from "express";
import { asyncHandler } from "@/server/utils/asyncHandler";
import { sendResponse } from "@/server/utils/ApiResponse";
import {
  OrderModel,
  InventoryModel,
  ProductModel,
} from "@/server/models/store";
import {
  DonationModel,
  InKindDonationModel,
  VolunteerModel,
  AffiliateModel,
} from "@/server/models/community";
import { DONATION_CURRENCIES, type DonationCurrency } from "@/types/enums";
import { ApplicationModel } from "@/server/models/application";
import { UserModel } from "@/server/models/user";

function getPeriodStart(period = "30d"): Date {
  const now = new Date();
  switch (period) {
    case "7d":
      return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    case "90d":
      return new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
    case "1y":
      return new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());
    default:
      return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  }
}

// GET /analytics/overview
export const getOverviewStats = asyncHandler(
  async (_req: Request, res: Response) => {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const [
      totalUsers,
      activeUsers,
      newUsersThisMonth,
      orderStats,
      revenueThisMonth,
      inventoryAlerts,
      totalProducts,
      activeProducts,
      donationStats,
      donationsByCurrency,
      inKindStats,
      applicationStats,
      volunteerStats,
      affiliateStats,
    ] = await Promise.all([
      UserModel.countDocuments(),
      UserModel.countDocuments({ isActive: true }),
      UserModel.countDocuments({ createdAt: { $gte: startOfMonth } }),

      OrderModel.aggregate([
        {
          $group: {
            _id: "$orderStatus",
            count: { $sum: 1 },
            revenue: { $sum: "$totalAmount" },
          },
        },
      ]),

      OrderModel.aggregate([
        {
          $match: { createdAt: { $gte: startOfMonth }, paymentStatus: "paid" },
        },
        { $group: { _id: null, total: { $sum: "$totalAmount" } } },
      ]),

      InventoryModel.aggregate([
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),

      ProductModel.countDocuments(),
      ProductModel.countDocuments({ status: "active" }),

      // Counts only. Amounts are deliberately NOT summed here: donations are
      // multi-currency, so one figure across MWK and USD is not a number that
      // means anything. Money totals come from the per-currency facet below.
      DonationModel.aggregate([
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),

      DonationModel.aggregate([
        { $match: { status: "confirmed" } },
        {
          $group: {
            _id: "$currency",
            count: { $sum: 1 },
            confirmedAmount: { $sum: "$amount" },
            confirmedAmountThisMonth: {
              $sum: {
                $cond: [
                  { $gte: ["$createdAt", startOfMonth] },
                  "$amount",
                  0,
                ],
              },
            },
          },
        },
      ]),

      InKindDonationModel.aggregate([
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),

      ApplicationModel.aggregate([
        {
          $facet: {
            byStatus: [{ $group: { _id: "$status", count: { $sum: 1 } } }],
            byProgram: [
              { $group: { _id: "$programType", count: { $sum: 1 } } },
            ],
          },
        },
      ]),

      VolunteerModel.aggregate([
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),

      AffiliateModel.aggregate([
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),
    ]);

    // Order stats
    const ordersByStatus = {
      pending: 0,
      processing: 0,
      completed: 0,
      cancelled: 0,
    };
    let totalRevenue = 0;
    for (const row of orderStats) {
      const s = row._id as keyof typeof ordersByStatus;
      if (s in ordersByStatus) ordersByStatus[s] = row.count;
      if (row._id !== "cancelled") totalRevenue += row.revenue;
    }
    const totalOrders = Object.values(ordersByStatus).reduce(
      (a, b) => a + b,
      0,
    );

    // Inventory stats
    const inventoryByStatus = {
      in_stock: 0,
      low_stock: 0,
      out_of_stock: 0,
    };
    for (const row of inventoryAlerts) {
      const s = row._id as keyof typeof inventoryByStatus;
      if (s in inventoryByStatus) inventoryByStatus[s] = row.count;
    }

    // Money donation stats
    const donationsByStatus = {
      pending: 0,
      confirmed: 0,
      failed: 0,
      rejected: 0,
      refunded: 0,
    };
    for (const row of donationStats) {
      const s = row._id as keyof typeof donationsByStatus;
      if (s in donationsByStatus) donationsByStatus[s] = row.count;
    }
    const totalDonations = Object.values(donationsByStatus).reduce(
      (a, b) => a + b,
      0,
    );

    // One entry per supported currency, always present so the dashboard never
    // has to decide what a missing currency means.
    const byCurrency = DONATION_CURRENCIES.map((currency) => {
      const row = donationsByCurrency.find((r) => r._id === currency);
      return {
        currency,
        count: row?.count ?? 0,
        confirmedAmount: row?.confirmedAmount ?? 0,
        confirmedAmountThisMonth: row?.confirmedAmountThisMonth ?? 0,
      };
    });

    // In-kind (goods) donation stats
    const inKindByStatus = {
      pending: 0,
      acknowledged: 0,
      scheduled: 0,
      received: 0,
      declined: 0,
      cancelled: 0,
    };
    for (const row of inKindStats) {
      const s = row._id as keyof typeof inKindByStatus;
      if (s in inKindByStatus) inKindByStatus[s] = row.count;
    }
    const totalInKind = Object.values(inKindByStatus).reduce((a, b) => a + b, 0);

    // Application stats
    const facet = applicationStats[0] ?? { byStatus: [], byProgram: [] };
    const appsByStatus = {
      pending: 0,
      under_review: 0,
      on_hold: 0,
      approved: 0,
      rejected: 0,
    };
    for (const row of facet.byStatus) {
      const s = row._id as keyof typeof appsByStatus;
      if (s in appsByStatus) appsByStatus[s] = row.count;
    }
    const appsByProgram = { music: 0, arts_culture: 0 };
    for (const row of facet.byProgram) {
      const p = row._id as keyof typeof appsByProgram;
      if (p in appsByProgram) appsByProgram[p] = row.count;
    }
    const totalApplications = Object.values(appsByStatus).reduce(
      (a, b) => a + b,
      0,
    );

    // Volunteer stats
    const volunteersByStatus = {
      pending: 0,
      under_review: 0,
      approved: 0,
      active: 0,
      rejected: 0,
      inactive: 0,
    };
    for (const row of volunteerStats) {
      const s = row._id as keyof typeof volunteersByStatus;
      if (s in volunteersByStatus) volunteersByStatus[s] = row.count;
    }
    const totalVolunteers = Object.values(volunteersByStatus).reduce(
      (a, b) => a + b,
      0,
    );

    // Affiliate stats
    const affiliatesByStatus = {
      active: 0,
      on_hold: 0,
      stopped: 0,
      archived: 0,
    };
    for (const row of affiliateStats) {
      const s = row._id as keyof typeof affiliatesByStatus;
      if (s in affiliatesByStatus) affiliatesByStatus[s] = row.count;
    }
    const totalAffiliates = Object.values(affiliatesByStatus).reduce(
      (a, b) => a + b,
      0,
    );

    sendResponse(res, {
      statusCode: 200,
      message: "Overview stats fetched successfully",
      data: {
        users: {
          total: totalUsers,
          active: activeUsers,
          newThisMonth: newUsersThisMonth,
        },
        store: {
          totalOrders,
          ordersByStatus,
          totalRevenue,
          revenueThisMonth: revenueThisMonth[0]?.total ?? 0,
          totalProducts,
          activeProducts,
          inventory: inventoryByStatus,
        },
        donations: {
          total: totalDonations,
          byStatus: donationsByStatus,
          // Amounts are per-currency by construction — there is no single
          // "total confirmed amount" to report across MWK and USD.
          byCurrency,
        },
        inKindDonations: {
          total: totalInKind,
          byStatus: inKindByStatus,
        },
        applications: {
          total: totalApplications,
          byStatus: appsByStatus,
          byProgram: appsByProgram,
        },
        volunteers: {
          total: totalVolunteers,
          byStatus: volunteersByStatus,
        },
        affiliates: {
          total: totalAffiliates,
          byStatus: affiliatesByStatus,
        },
      },
    });
  },
);

// GET /analytics/store?period=7d|30d|90d|1y
export const getStoreAnalytics = asyncHandler(
  async (req: Request, res: Response) => {
    const period = (req.query.period as string) ?? "30d";
    const since = getPeriodStart(period);
    const yearStart = new Date(new Date().getFullYear(), 0, 1);

    const [revenueByDay, ordersByStatus, topProducts, revenueByMonth] =
      await Promise.all([
        OrderModel.aggregate([
          { $match: { createdAt: { $gte: since }, paymentStatus: "paid" } },
          {
            $group: {
              _id: {
                $dateToString: { format: "%Y-%m-%d", date: "$createdAt" },
              },
              revenue: { $sum: "$totalAmount" },
              orders: { $sum: 1 },
            },
          },
          { $sort: { _id: 1 } },
          { $project: { _id: 0, date: "$_id", revenue: 1, orders: 1 } },
        ]),

        OrderModel.aggregate([
          { $group: { _id: "$orderStatus", count: { $sum: 1 } } },
        ]),

        // Top 10 products by qty sold (non-cancelled orders)
        OrderModel.aggregate([
          {
            $match: {
              orderStatus: { $in: ["processing", "completed"] },
            },
          },
          { $unwind: "$items" },
          {
            $group: {
              _id: "$items.product",
              productName: { $first: "$items.productName" },
              sku: { $first: "$items.sku" },
              totalSold: { $sum: "$items.quantity" },
              revenue: { $sum: "$items.subtotal" },
            },
          },
          { $sort: { totalSold: -1 } },
          { $limit: 10 },
          {
            $project: {
              _id: 0,
              productId: "$_id",
              productName: 1,
              sku: 1,
              totalSold: 1,
              revenue: 1,
            },
          },
        ]),

        // Revenue by month for the current year
        OrderModel.aggregate([
          {
            $match: {
              paymentStatus: "paid",
              createdAt: { $gte: yearStart },
            },
          },
          {
            $group: {
              _id: {
                $dateToString: { format: "%Y-%m", date: "$createdAt" },
              },
              revenue: { $sum: "$totalAmount" },
              orders: { $sum: 1 },
            },
          },
          { $sort: { _id: 1 } },
          { $project: { _id: 0, month: "$_id", revenue: 1, orders: 1 } },
        ]),
      ]);

    const orderStatusMap: Record<string, number> = {};
    let totalOrders = 0;
    for (const row of ordersByStatus) {
      orderStatusMap[row._id] = row.count;
      totalOrders += row.count;
    }

    const periodRevenue = revenueByDay.reduce(
      (sum: number, d: { revenue: number }) => sum + d.revenue,
      0,
    );
    const periodOrderCount = revenueByDay.reduce(
      (sum: number, d: { orders: number }) => sum + d.orders,
      0,
    );
    const averageOrderValue =
      periodOrderCount > 0 ? Math.round(periodRevenue / periodOrderCount) : 0;

    sendResponse(res, {
      statusCode: 200,
      message: "Store analytics fetched successfully",
      data: {
        period,
        revenueByDay,
        ordersByStatus: orderStatusMap,
        totalOrders,
        topProducts,
        revenueByMonth,
        periodRevenue,
        averageOrderValue,
      },
    });
  },
);

// GET /analytics/donations?period=7d|30d|90d|1y&currency=MWK|USD
export const getDonationsAnalytics = asyncHandler(
  async (req: Request, res: Response) => {
    const period = (req.query.period as string) ?? "30d";
    const since = getPeriodStart(period);

    // Every amount in this response is denominated in ONE currency. Charting a
    // sum over mixed currencies would draw a line that means nothing, so the
    // caller picks the currency and the money aggregates are scoped to it.
    // Counts (byStatus, byCurrency) stay across all currencies.
    const requested = (req.query.currency as string | undefined)?.toUpperCase();
    const currency: DonationCurrency = DONATION_CURRENCIES.includes(
      requested as DonationCurrency,
    )
      ? (requested as DonationCurrency)
      : "MWK";

    const [
      byStatus,
      byCurrency,
      byPaymentMethod,
      trendByDay,
      topDonors,
      inKindByStatus,
      inKindByCategory,
    ] = await Promise.all([
        // Counts only — see the note above on mixed-currency sums.
        DonationModel.aggregate([
          { $group: { _id: "$status", count: { $sum: 1 } } },
        ]),

        DonationModel.aggregate([
          {
            $group: {
              _id: "$currency",
              count: { $sum: 1 },
              confirmedAmount: {
                $sum: {
                  $cond: [{ $eq: ["$status", "confirmed"] }, "$amount", 0],
                },
              },
              confirmedCount: {
                $sum: {
                  $cond: [{ $eq: ["$status", "confirmed"] }, 1, 0],
                },
              },
            },
          },
          { $sort: { confirmedAmount: -1 } },
        ]),

        DonationModel.aggregate([
          { $match: { status: "confirmed", currency } },
          {
            $group: {
              _id: "$paymentMethod",
              count: { $sum: 1 },
              total: { $sum: "$amount" },
            },
          },
        ]),

        DonationModel.aggregate([
          { $match: { createdAt: { $gte: since }, currency } },
          {
            $group: {
              _id: {
                $dateToString: { format: "%Y-%m-%d", date: "$createdAt" },
              },
              count: { $sum: 1 },
              confirmedAmount: {
                $sum: {
                  $cond: [{ $eq: ["$status", "confirmed"] }, "$amount", 0],
                },
              },
            },
          },
          { $sort: { _id: 1 } },
          {
            $project: {
              _id: 0,
              date: "$_id",
              count: 1,
              confirmedAmount: 1,
            },
          },
        ]),

        // Top 10 donors by confirmed total in the selected currency.
        // Donors who asked to stay anonymous are excluded outright — this list
        // is a named leaderboard, and honouring the checkbox is the whole point
        // of collecting it.
        DonationModel.aggregate([
          { $match: { status: "confirmed", currency, isAnonymous: { $ne: true } } },
          {
            $group: {
              _id: "$email",
              fullName: { $first: "$fullName" },
              totalAmount: { $sum: "$amount" },
              donations: { $sum: 1 },
            },
          },
          { $sort: { totalAmount: -1 } },
          { $limit: 10 },
          {
            $project: {
              _id: 0,
              email: "$_id",
              fullName: 1,
              totalAmount: 1,
              donations: 1,
            },
          },
        ]),

        InKindDonationModel.aggregate([
          { $group: { _id: "$status", count: { $sum: 1 } } },
        ]),

        // One offer can name several categories, so $unwind first — the counts
        // sum to more than the number of offers, by design.
        InKindDonationModel.aggregate([
          { $unwind: "$categories" },
          { $group: { _id: "$categories", count: { $sum: 1 } } },
          { $sort: { count: -1 } },
        ]),
      ]);

    sendResponse(res, {
      statusCode: 200,
      message: "Donations analytics fetched successfully",
      data: {
        period,
        // The currency every amount in this payload is denominated in.
        currency,
        byStatus,
        byCurrency,
        byPaymentMethod,
        trendByDay,
        topDonors,
        inKind: {
          byStatus: inKindByStatus,
          byCategory: inKindByCategory,
        },
      },
    });
  },
);

// GET /analytics/applications?period=7d|30d|90d|1y
export const getApplicationsAnalytics = asyncHandler(
  async (req: Request, res: Response) => {
    const period = (req.query.period as string) ?? "30d";
    const since = getPeriodStart(period);

    const [summary, trendByDay] = await Promise.all([
      ApplicationModel.aggregate([
        {
          $facet: {
            byStatus: [{ $group: { _id: "$status", count: { $sum: 1 } } }],
            byProgram: [
              { $group: { _id: "$programType", count: { $sum: 1 } } },
            ],
            musicBySkillLevel: [
              { $match: { programType: "music", skillLevel: { $ne: null } } },
              { $group: { _id: "$skillLevel", count: { $sum: 1 } } },
            ],
            musicByPreferredTrack: [
              {
                $match: { programType: "music", preferredTrack: { $ne: null } },
              },
              { $group: { _id: "$preferredTrack", count: { $sum: 1 } } },
            ],
            artsByCoursePreference: [
              {
                $match: {
                  programType: "arts_culture",
                  coursePreference: { $ne: null },
                },
              },
              { $group: { _id: "$coursePreference", count: { $sum: 1 } } },
            ],
          },
        },
      ]),

      ApplicationModel.aggregate([
        { $match: { createdAt: { $gte: since } } },
        {
          $group: {
            _id: {
              $dateToString: { format: "%Y-%m-%d", date: "$createdAt" },
            },
            count: { $sum: 1 },
            music: {
              $sum: { $cond: [{ $eq: ["$programType", "music"] }, 1, 0] },
            },
            artsCulture: {
              $sum: {
                $cond: [{ $eq: ["$programType", "arts_culture"] }, 1, 0],
              },
            },
          },
        },
        { $sort: { _id: 1 } },
        {
          $project: {
            _id: 0,
            date: "$_id",
            count: 1,
            music: 1,
            artsCulture: 1,
          },
        },
      ]),
    ]);

    const facet = summary[0] ?? {
      byStatus: [],
      byProgram: [],
      musicBySkillLevel: [],
      musicByPreferredTrack: [],
      artsByCoursePreference: [],
    };

    sendResponse(res, {
      statusCode: 200,
      message: "Applications analytics fetched successfully",
      data: {
        period,
        byStatus: facet.byStatus,
        byProgram: facet.byProgram,
        musicBySkillLevel: facet.musicBySkillLevel,
        musicByPreferredTrack: facet.musicByPreferredTrack,
        artsByCoursePreference: facet.artsByCoursePreference,
        trendByDay,
      },
    });
  },
);

// GET /analytics/community
export const getCommunityAnalytics = asyncHandler(
  async (_req: Request, res: Response) => {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const [volunteersByStatus, affiliatesByStatus, newVolunteersThisMonth] =
      await Promise.all([
        VolunteerModel.aggregate([
          { $group: { _id: "$status", count: { $sum: 1 } } },
        ]),
        AffiliateModel.aggregate([
          { $group: { _id: "$status", count: { $sum: 1 } } },
        ]),
        VolunteerModel.countDocuments({ createdAt: { $gte: startOfMonth } }),
      ]);

    sendResponse(res, {
      statusCode: 200,
      message: "Community analytics fetched successfully",
      data: {
        volunteers: {
          byStatus: volunteersByStatus,
          newThisMonth: newVolunteersThisMonth,
        },
        affiliates: {
          byStatus: affiliatesByStatus,
        },
      },
    });
  },
);

// GET /analytics/recent-activity?limit=5
export const getRecentActivity = asyncHandler(
  async (req: Request, res: Response) => {
    const limit = Math.min(parseInt(req.query.limit as string) || 5, 20);

    const [
      recentOrders,
      recentDonations,
      recentInKindDonations,
      recentApplications,
      recentVolunteers,
    ] = await Promise.all([
      OrderModel.find()
        .select(
          "orderNumber customerName customerEmail totalAmount currency orderStatus paymentStatus createdAt",
        )
        .sort({ createdAt: -1 })
        .limit(limit),

      DonationModel.find()
        .select(
          "fullName email amount currency isAnonymous status paymentMethod createdAt",
        )
        .sort({ createdAt: -1 })
        .limit(limit),

      InKindDonationModel.find()
        .select(
          "reference fullName email categories quantity condition status createdAt",
        )
        .sort({ createdAt: -1 })
        .limit(limit),

      ApplicationModel.find()
        .select("firstName lastName email programType status createdAt")
        .sort({ createdAt: -1 })
        .limit(limit),

      VolunteerModel.find()
        .select("fullName email areaOfExpertise status createdAt")
        .sort({ createdAt: -1 })
        .limit(limit),
    ]);

    sendResponse(res, {
      statusCode: 200,
      message: "Recent activity fetched successfully",
      data: {
        recentOrders,
        recentDonations,
        recentInKindDonations,
        recentApplications,
        recentVolunteers,
      },
    });
  },
);
