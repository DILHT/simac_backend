export interface IActivityLog {
  _id: string;
  actor?: string | null;
  actorName?: string | null;
  actorRole?: string | null;
  action: string;
  resource: string;
  resourceId?: string | null;
  description: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
  userAgent?: string | null;
  success: boolean;
  statusCode?: number | null;
  errorMessage?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

// IPermission / IRole removed with the DB-backed collections.
// Roles and their permissions are now defined in @/types/roles and
// @/types/permissions.