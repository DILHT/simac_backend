import { Schema, model, type InferSchemaType, type Types } from "mongoose";

const UserSchema = new Schema(
  {
    firstName: {
      type: String,
      required: [true, "First name is required"],
      trim: true,
    },
    lastName: {
      type: String,
      required: [true, "Last name is required"],
      trim: true,
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      trim: true,
      lowercase: true,
      index: true,
    },
    password: {
      type: String,
      default: null,
      select: false,
    },
    role: {
      type: String,
      required: [true, "Role is required"],
      enum: {
        values: ["admin", "manager", "staff", "customer", "student"],
        message: "Role must be admin, manager, staff, or customer",
      },
      index: true,
    },
    phone: {
      type: String,
      trim: true,
      default: null,
    },
    avatar: {
      type: String,
      trim: true,
      default: null,
    },
    status: {
      type: String,
      enum: {
        values: ["pending", "active", "suspended"],
        message: "Status must be pending, active, or suspended",
      },
      default: "pending",
      index: true,
    },
    isActive: {
      type: Boolean,
      default: false,
    },
    passwordChangedAt: {
      type: Date,
      default: null,
      select: false,
    },

    //Email Verification
    emailVerified:{
      type: Boolean,
      default: false,
      index: true,
    },
    twoFactorEnabled: {
      type: Boolean,
      default: false,
    },

    //OTP Used for Email Verification and Password Reset
    otpHash:{type:String, default:null, select:false},
    otpExpiresAt:{type:Date, default:null, select:false},
    otpAttempts:{type:Number, default:0, select:false}, //failed attempts tracking
    otpLastSentAt:{type:Date, default:null, select:false}, //cool down  trackin

    //Pasword Reset
    resetTokenHash:{type:String, default:null, select:false},
    resetTokenExpiresAt:{type:Date, default:null, select:false},

    //Refresh Token Management -- arrays supports multiple devices/sessions
    refreshTokens:{
      type: [
        new Schema(
          {
            tokenHash: { type: String, required: true },
            device: { type: String, default: null },
            ip: { type: String, default: null },
            createdAt: { type: Date, default: Date.now },
            expiresAt: { type: Date, required: true },
          },
          { _id: false },
        ),
      ],
      default: [],
      select: false,
    },

    //Google OAuth
    googleId: { type: String, default: null, sparse:true,index: true },
    authProvider: {
      type: String,
      enum: ["local", "google"],
      default: "local",
    },

    //Brute Force Protection
    failedLoginAttempts: { type: Number, default: 0, select: false },
    lockedUntil: { type: Date, default: null, select: false },

    //Audit
    lastLoginAt: { type: Date, default: null },
    lastLoginIp: { type: String, default: null },


  },
  { timestamps: true, versionKey: false },
);

UserSchema.index({ role: 1, status: 1 });


/**
 * Returns a "safe" view of the user — no internals.
 * Use this whenever you send a user object in an API response.
 *
 * Why a method, not a separate util? Because every call site that returns
 * a user should funnel through this. If we add a new sensitive field later
 * (e.g., MFA secret), we just exclude it here, once.
 */
UserSchema.methods.toSafeObject = function () {
  const obj = this.toObject();
  delete obj.password;
  delete obj.otpHash;
  delete obj.otpExpiresAt;
  delete obj.otpAttempts;
  delete obj.otpLastSentAt;
  delete obj.resetTokenHash;
  delete obj.resetTokenExpiresAt;
  delete obj.refreshTokens;
  delete obj.failedLoginAttempts;
  delete obj.lockedUntil;
  delete obj.lastLoginIp;
  delete obj.passwordChangedAt;
  return obj;
};

type UserMethods = {
  toSafeObject: () => Record<string, unknown>;
};
export type User = InferSchemaType<typeof UserSchema> & UserMethods & {
  _id: Types.ObjectId;
 
};

export const UserModel = model<User>("User", UserSchema);
