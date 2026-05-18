export interface RoleSeedData {
  name: string;
  description: string;
  permissionKeys: string[];
}

const ALL_PERMISSION_KEYS = [
  "USER_CREATE", "USER_READ", "USER_UPDATE", "USER_DELETE",
  "ROLE_CREATE", "ROLE_READ", "ROLE_UPDATE", "ROLE_DELETE",
  "PERMISSION_READ", "PERMISSION_MANAGE",
  "PRODUCT_CREATE", "PRODUCT_READ", "PRODUCT_UPDATE", "PRODUCT_DELETE",
  "CATEGORY_CREATE", "CATEGORY_READ", "CATEGORY_UPDATE", "CATEGORY_DELETE",
  "INVENTORY_READ", "INVENTORY_UPDATE",
  "PROMOTION_CREATE", "PROMOTION_READ", "PROMOTION_UPDATE", "PROMOTION_DELETE",
  "ORDER_READ", "ORDER_UPDATE",
  "REVIEW_READ", "REVIEW_DELETE",
  "DONATION_READ", "DONATION_MANAGE",
  "AFFILIATE_CREATE", "AFFILIATE_READ", "AFFILIATE_UPDATE", "AFFILIATE_DELETE",
  "VOLUNTEER_READ", "VOLUNTEER_UPDATE", "VOLUNTEER_MANAGE",
  "ACTIVITY_LOG_READ",
];

export const rolesData: RoleSeedData[] = [
  {
    name: "admin",
    description: "Full system access with all permissions",
    permissionKeys: ALL_PERMISSION_KEYS,
  },
  {
    name: "editor",
    description: "Content management access for store and community sections",
    permissionKeys: [
      "PRODUCT_CREATE", "PRODUCT_READ", "PRODUCT_UPDATE",
      "CATEGORY_CREATE", "CATEGORY_READ", "CATEGORY_UPDATE",
      "INVENTORY_READ", "INVENTORY_UPDATE",
      "PROMOTION_CREATE", "PROMOTION_READ", "PROMOTION_UPDATE",
      "ORDER_READ",
      "REVIEW_READ", "REVIEW_DELETE",
      "DONATION_READ",
      "AFFILIATE_READ",
      "VOLUNTEER_READ",
    ],
  },
];
