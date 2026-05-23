export interface PermissionSeedData {
  key: string;
  label: string;
  resource: string;
  description: string;
}

export const permissionsData: PermissionSeedData[] = [
  // Users
  { key: "USER_CREATE", label: "Create User", resource: "User", description: "Create new users" },
  { key: "USER_READ", label: "View Users", resource: "User", description: "View user profiles and lists" },
  { key: "USER_UPDATE", label: "Update User", resource: "User", description: "Edit user details" },
  { key: "USER_DELETE", label: "Delete User", resource: "User", description: "Delete users from the system" },

  // Roles
  { key: "ROLE_CREATE", label: "Create Role", resource: "Role", description: "Create new roles" },
  { key: "ROLE_READ", label: "View Roles", resource: "Role", description: "View roles and their permissions" },
  { key: "ROLE_UPDATE", label: "Update Role", resource: "Role", description: "Edit role details and permissions" },
  { key: "ROLE_DELETE", label: "Delete Role", resource: "Role", description: "Remove roles from the system" },

  // Permissions
  { key: "PERMISSION_READ", label: "View Permissions", resource: "Permission", description: "View available permissions" },
  { key: "PERMISSION_MANAGE", label: "Manage Permissions", resource: "Permission", description: "Create and update permissions" },

  // Products
  { key: "PRODUCT_CREATE", label: "Create Product", resource: "Product", description: "Add new products to the store" },
  { key: "PRODUCT_READ", label: "View Products", resource: "Product", description: "View product listings and details" },
  { key: "PRODUCT_UPDATE", label: "Update Product", resource: "Product", description: "Edit product details and pricing" },
  { key: "PRODUCT_DELETE", label: "Delete Product", resource: "Product", description: "Remove products from the store" },

  // Categories
  { key: "CATEGORY_CREATE", label: "Create Category", resource: "Category", description: "Add new product categories" },
  { key: "CATEGORY_READ", label: "View Categories", resource: "Category", description: "View product categories" },
  { key: "CATEGORY_UPDATE", label: "Update Category", resource: "Category", description: "Edit category details" },
  { key: "CATEGORY_DELETE", label: "Delete Category", resource: "Category", description: "Remove product categories" },

  // Inventory
  { key: "INVENTORY_READ", label: "View Inventory", resource: "Inventory", description: "View inventory levels" },
  { key: "INVENTORY_UPDATE", label: "Update Inventory", resource: "Inventory", description: "Adjust inventory quantities" },

  // Promotions
  { key: "PROMOTION_CREATE", label: "Create Promotion", resource: "Promotion", description: "Create discount codes and promotions" },
  { key: "PROMOTION_READ", label: "View Promotions", resource: "Promotion", description: "View active and past promotions" },
  { key: "PROMOTION_UPDATE", label: "Update Promotion", resource: "Promotion", description: "Edit promotion details" },
  { key: "PROMOTION_DELETE", label: "Delete Promotion", resource: "Promotion", description: "Remove promotions" },

  // Orders
  { key: "ORDER_READ", label: "View Orders", resource: "Order", description: "View customer orders" },
  { key: "ORDER_UPDATE", label: "Update Order", resource: "Order", description: "Update order status and details" },

  // Reviews
  { key: "REVIEW_READ", label: "View Reviews", resource: "Review", description: "View product reviews" },
  { key: "REVIEW_DELETE", label: "Remove Review", resource: "Review", description: "Remove inappropriate reviews" },

  // Donations
  { key: "DONATION_READ", label: "View Donations", resource: "Donation", description: "View donation records" },
  { key: "DONATION_MANAGE", label: "Manage Donations", resource: "Donation", description: "Process and manage donations" },

  // Affiliates
  { key: "AFFILIATE_CREATE", label: "Create Affiliate", resource: "Affiliate", description: "Register new affiliates" },
  { key: "AFFILIATE_READ", label: "View Affiliates", resource: "Affiliate", description: "View affiliate profiles" },
  { key: "AFFILIATE_UPDATE", label: "Update Affiliate", resource: "Affiliate", description: "Edit affiliate details" },
  { key: "AFFILIATE_DELETE", label: "Delete Affiliate", resource: "Affiliate", description: "Remove affiliates" },

  // Volunteers
  { key: "VOLUNTEER_READ", label: "View Volunteers", resource: "Volunteer", description: "View volunteer applications" },
  { key: "VOLUNTEER_UPDATE", label: "Update Volunteer", resource: "Volunteer", description: "Update volunteer status" },
  { key: "VOLUNTEER_MANAGE", label: "Manage Volunteers", resource: "Volunteer", description: "Manage the volunteer program" },

  // Activity Logs
  { key: "ACTIVITY_LOG_READ", label: "View Activity Logs", resource: "ActivityLog", description: "View system activity logs" },
];
