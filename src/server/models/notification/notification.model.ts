import { Schema, model, type InferSchemaType } from "mongoose";

export const NOTIFICATION_TYPES = [
  "ORDER",
  "APPLICATION",
  "ENQUIRY",
  "DONATION",
  "IN_KIND",
  "REGISTRATION",
  "VOLUNTEER",
  "STOCK",
  "SYSTEM",
] as const;

export const NOTIFICATION_SEVERITIES = [
  "info",
  "success",
  "warning",
  "critical",
] as const;

/**
 * A notification is one row per EVENT, not one per staff member.
 *
 * The things worth notifying about — an order came in, an application was
 * submitted — are facts about the organisation, not messages to an individual.
 * Fanning a copy out to every staff member would multiply writes and leave
 * stale copies behind whenever someone is added or removed. Instead each row
 * records who has read it in `readBy`, so "unread" is per-person while the
 * fact stays single.
 *
 * `permission` keeps it honest: a notification is only listed to staff who
 * hold the permission for the thing it concerns, so a storekeeper is not told
 * about applications they cannot open.
 */
const NotificationSchema = new Schema(
  {
    type: {
      type: String,
      enum: { values: NOTIFICATION_TYPES, message: "Unknown notification type" },
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, "Title is required"],
      trim: true,
      maxlength: [140, "Title cannot exceed 140 characters"],
    },
    message: {
      type: String,
      default: "",
      trim: true,
      maxlength: [400, "Message cannot exceed 400 characters"],
    },
    /** Where to go to act on it, e.g. "/admin/store/orders". */
    link: { type: String, default: null, trim: true },
    severity: {
      type: String,
      enum: NOTIFICATION_SEVERITIES,
      default: "info",
    },
    /** Permission required to be shown this. null = every staff member. */
    permission: { type: String, default: null },

    resource: { type: String, default: null },
    resourceId: { type: String, default: null },

    readBy: {
      type: [{ type: Schema.Types.ObjectId, ref: "User" }],
      default: [],
      index: true,
    },
  },
  { timestamps: true },
);

// The dropdown always asks for the newest first.
NotificationSchema.index({ createdAt: -1 });

export type Notification = InferSchemaType<typeof NotificationSchema>;
export const NotificationModel = model<Notification>(
  "Notification",
  NotificationSchema,
);
