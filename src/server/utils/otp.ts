import crypto from "node:crypto";
import bcrypt from "bcryptjs";

/**
 * OTP utilities.
 *
 * We use crypto.randomInt for unbiased uniform distribution (Math.random is biased).
 * 6 digits = 1,000,000 possibilities. With 5-attempt lockout, brute force is infeasible.
 */

export const OTP_LENGTH = 6;
export const OTP_EXPIRY_MINUTES = 10;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_RESEND_COOLDOWN_SECONDS = 60;

/**
 * Generate a 6-digit OTP as a string (preserves leading zeros).
 */
export const generateOtp = (): string => {
  const num = crypto.randomInt(0, 1_000_000);
  return num.toString().padStart(OTP_LENGTH, "0");
};

/**
 * Hash OTP with bcrypt (same as password — low entropy, slow hash).
 */
export const hashOtp = async (otp: string): Promise<string> => {
  return bcrypt.hash(otp, 10);
};

/**
 * Constant-time compare OTP.
 */
export const verifyOtp = async (
  plaintext: string,
  hash: string,
): Promise<boolean> => {
  if (!plaintext || !hash) return false;
  return bcrypt.compare(plaintext, hash);
};

export const otpExpiryDate = (): Date =>
  new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);