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
