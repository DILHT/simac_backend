import { ROLES, type Role } from "@/types/roles";

/**
 * Permissions, and the role each one belongs to.
 *
 * Permissions attach to roles; roles attach to users; a user holds everything
 * their role holds. The mapping lives in code rather than the database so that
 * it ships atomically with the routes it guards and goes through review — the
 * trade-off is that changing it needs a deploy, not an admin toggle.
 */

export const PERMISSIONS = {
  // Users & audit
  USER_CREATE: "USER_CREATE",
  USER_READ: "USER_READ",
  USER_UPDATE: "USER_UPDATE",
  USER_DELETE: "USER_DELETE",
  USER_ROLE_UPDATE: "USER_ROLE_UPDATE",
  ACTIVITY_LOG_READ: "ACTIVITY_LOG_READ",
  ACTIVITY_LOG_CREATE: "ACTIVITY_LOG_CREATE",

  // Store
  PRODUCT_CREATE: "PRODUCT_CREATE",
  PRODUCT_READ: "PRODUCT_READ",
  PRODUCT_UPDATE: "PRODUCT_UPDATE",
  PRODUCT_DELETE: "PRODUCT_DELETE",
  CATEGORY_CREATE: "CATEGORY_CREATE",
  CATEGORY_READ: "CATEGORY_READ",
  CATEGORY_UPDATE: "CATEGORY_UPDATE",
  CATEGORY_DELETE: "CATEGORY_DELETE",
  INVENTORY_READ: "INVENTORY_READ",
  INVENTORY_UPDATE: "INVENTORY_UPDATE",
  PROMOTION_CREATE: "PROMOTION_CREATE",
  PROMOTION_READ: "PROMOTION_READ",
  PROMOTION_UPDATE: "PROMOTION_UPDATE",
  PROMOTION_DELETE: "PROMOTION_DELETE",
  ORDER_READ: "ORDER_READ",
  ORDER_UPDATE: "ORDER_UPDATE",
  REVIEW_MODERATE: "REVIEW_MODERATE",
  STORE_CONFIG_UPDATE: "STORE_CONFIG_UPDATE",

  // Community
  DONATION_READ: "DONATION_READ",
  DONATION_MANAGE: "DONATION_MANAGE",
  IN_KIND_READ: "IN_KIND_READ",
  IN_KIND_MANAGE: "IN_KIND_MANAGE",
  VOLUNTEER_READ: "VOLUNTEER_READ",
  VOLUNTEER_MANAGE: "VOLUNTEER_MANAGE",
  AFFILIATE_CREATE: "AFFILIATE_CREATE",
  AFFILIATE_UPDATE: "AFFILIATE_UPDATE",

  // Applications
  APPLICATION_READ: "APPLICATION_READ",
  APPLICATION_REVIEW: "APPLICATION_REVIEW",

  // Events & registrations
  EVENT_CREATE: "EVENT_CREATE",
  EVENT_READ: "EVENT_READ",
  EVENT_UPDATE: "EVENT_UPDATE",
  EVENT_DELETE: "EVENT_DELETE",
  EVENT_PUBLISH: "EVENT_PUBLISH",
  REGISTRATION_READ: "REGISTRATION_READ",
  REGISTRATION_UPDATE: "REGISTRATION_UPDATE",
  REGISTRATION_DELETE: "REGISTRATION_DELETE",

  // Content
  BLOG_CREATE: "BLOG_CREATE",
  BLOG_READ: "BLOG_READ",
  BLOG_UPDATE: "BLOG_UPDATE",
  BLOG_DELETE: "BLOG_DELETE",
  BLOG_PUBLISH: "BLOG_PUBLISH",
  NEWS_CREATE: "NEWS_CREATE",
  NEWS_READ: "NEWS_READ",
  NEWS_UPDATE: "NEWS_UPDATE",
  NEWS_DELETE: "NEWS_DELETE",
  NEWS_PUBLISH: "NEWS_PUBLISH",
  GALLERY_CREATE: "GALLERY_CREATE",
  GALLERY_READ: "GALLERY_READ",
  GALLERY_UPDATE: "GALLERY_UPDATE",
  GALLERY_DELETE: "GALLERY_DELETE",

  // Enquiries & settings
  ENQUIRY_READ: "ENQUIRY_READ",
  ENQUIRY_UPDATE: "ENQUIRY_UPDATE",
  ENQUIRY_DELETE: "ENQUIRY_DELETE",
  SETTINGS_READ: "SETTINGS_READ",
  SETTINGS_UPDATE: "SETTINGS_UPDATE",

  ANALYTICS_READ: "ANALYTICS_READ",
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

const P = PERMISSIONS;

/** Read-only access across the admin panel — the floor for any staff member. */
const STAFF_READ = [
  P.PRODUCT_READ,
  P.CATEGORY_READ,
  P.INVENTORY_READ,
  P.PROMOTION_READ,
  P.ORDER_READ,
  P.DONATION_READ,
  P.IN_KIND_READ,
  P.VOLUNTEER_READ,
  P.APPLICATION_READ,
  P.EVENT_READ,
  P.REGISTRATION_READ,
  P.BLOG_READ,
  P.NEWS_READ,
  P.GALLERY_READ,
  P.ENQUIRY_READ,
  P.SETTINGS_READ,
  P.ANALYTICS_READ,
  P.ACTIVITY_LOG_READ,
] as const;

/** Staff: create and edit day-to-day content and catalogue. No deletes. */
const STAFF_PERMISSIONS = [
  ...STAFF_READ,
  P.PRODUCT_CREATE,
  P.PRODUCT_UPDATE,
  P.CATEGORY_CREATE,
  P.CATEGORY_UPDATE,
  P.INVENTORY_UPDATE,
  P.PROMOTION_CREATE,
  P.PROMOTION_UPDATE,
  P.ORDER_UPDATE,
  P.BLOG_CREATE,
  P.BLOG_UPDATE,
  P.NEWS_CREATE,
  P.NEWS_UPDATE,
  P.GALLERY_CREATE,
  P.GALLERY_UPDATE,
  P.EVENT_CREATE,
  P.EVENT_UPDATE,
  P.REGISTRATION_UPDATE,
  P.ENQUIRY_UPDATE,
  P.ACTIVITY_LOG_CREATE,
] as const;

/**
 * Manager: everything staff can do, plus deletes, publishing, moderation,
 * approvals and settings. Stops short of user administration.
 */
const MANAGER_PERMISSIONS = [
  ...STAFF_PERMISSIONS,
  P.USER_READ,
  P.PRODUCT_DELETE,
  P.CATEGORY_DELETE,
  P.PROMOTION_DELETE,
  P.REVIEW_MODERATE,
  P.DONATION_MANAGE,
  P.IN_KIND_MANAGE,
  P.VOLUNTEER_MANAGE,
  P.AFFILIATE_CREATE,
  P.AFFILIATE_UPDATE,
  P.APPLICATION_REVIEW,
  P.BLOG_DELETE,
  P.BLOG_PUBLISH,
  P.NEWS_DELETE,
  P.NEWS_PUBLISH,
  P.GALLERY_DELETE,
  P.EVENT_DELETE,
  P.EVENT_PUBLISH,
  P.REGISTRATION_DELETE,
  P.ENQUIRY_DELETE,
  P.SETTINGS_UPDATE,
] as const;

/**
 * Effective permissions per role. A user holds exactly what their role holds.
 *
 * customer and student are deliberately empty: they authenticate (to place
 * orders and write reviews) but hold no admin-panel capability at all.
 */
export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  [ROLES.ADMIN]: Object.values(PERMISSIONS),
  [ROLES.MANAGER]: MANAGER_PERMISSIONS,
  [ROLES.STAFF]: STAFF_PERMISSIONS,
  [ROLES.CUSTOMER]: [],
  [ROLES.STUDENT]: [],
};

/**
 * Display grouping for the admin permission matrix. Keys only — the UI derives
 * a label from the key so there is no second list to drift out of sync.
 */
export const PERMISSION_GROUPS: {
  group: string;
  permissions: readonly Permission[];
}[] = [
  {
    group: "Users & audit",
    permissions: [
      P.USER_CREATE,
      P.USER_READ,
      P.USER_UPDATE,
      P.USER_DELETE,
      P.USER_ROLE_UPDATE,
      P.ACTIVITY_LOG_READ,
      P.ACTIVITY_LOG_CREATE,
    ],
  },
  {
    group: "Store",
    permissions: [
      P.PRODUCT_CREATE,
      P.PRODUCT_READ,
      P.PRODUCT_UPDATE,
      P.PRODUCT_DELETE,
      P.CATEGORY_CREATE,
      P.CATEGORY_READ,
      P.CATEGORY_UPDATE,
      P.CATEGORY_DELETE,
      P.INVENTORY_READ,
      P.INVENTORY_UPDATE,
      P.PROMOTION_CREATE,
      P.PROMOTION_READ,
      P.PROMOTION_UPDATE,
      P.PROMOTION_DELETE,
      P.ORDER_READ,
      P.ORDER_UPDATE,
      P.REVIEW_MODERATE,
      P.STORE_CONFIG_UPDATE,
    ],
  },
  {
    group: "Community",
    permissions: [
      P.DONATION_READ,
      P.DONATION_MANAGE,
      P.IN_KIND_READ,
      P.IN_KIND_MANAGE,
      P.VOLUNTEER_READ,
      P.VOLUNTEER_MANAGE,
      P.AFFILIATE_CREATE,
      P.AFFILIATE_UPDATE,
    ],
  },
  {
    group: "Applications",
    permissions: [P.APPLICATION_READ, P.APPLICATION_REVIEW],
  },
  {
    group: "Events & registrations",
    permissions: [
      P.EVENT_CREATE,
      P.EVENT_READ,
      P.EVENT_UPDATE,
      P.EVENT_DELETE,
      P.EVENT_PUBLISH,
      P.REGISTRATION_READ,
      P.REGISTRATION_UPDATE,
      P.REGISTRATION_DELETE,
    ],
  },
  {
    group: "Content",
    permissions: [
      P.BLOG_CREATE,
      P.BLOG_READ,
      P.BLOG_UPDATE,
      P.BLOG_DELETE,
      P.BLOG_PUBLISH,
      P.NEWS_CREATE,
      P.NEWS_READ,
      P.NEWS_UPDATE,
      P.NEWS_DELETE,
      P.NEWS_PUBLISH,
      P.GALLERY_CREATE,
      P.GALLERY_READ,
      P.GALLERY_UPDATE,
      P.GALLERY_DELETE,
    ],
  },
  {
    group: "Enquiries, settings & analytics",
    permissions: [
      P.ENQUIRY_READ,
      P.ENQUIRY_UPDATE,
      P.ENQUIRY_DELETE,
      P.SETTINGS_READ,
      P.SETTINGS_UPDATE,
      P.ANALYTICS_READ,
    ],
  },
];

/** Permissions held by a role. Unknown roles hold nothing — fail closed. */
export const permissionsFor = (role: string): readonly Permission[] =>
  ROLE_PERMISSIONS[role as Role] ?? [];

export const can = (role: string, permission: Permission): boolean =>
  permissionsFor(role).includes(permission);
